from __future__ import annotations

import hashlib
import re
from datetime import timedelta
from typing import Any

from django.db.models import Q
from django.utils import timezone

from attendance.models import AttendanceLog, QrCheckinToken
from sales.models import Invoice, Member, MemberPackage, MembershipFreezeEndRequest, MembershipFreezeRequest, Plan, PlanBenefit
from sales.services import calculate_member_debt

LEGACY_SAFE_MEMBER_FIELDS = (
    "id",
    "member_code",
    "full_name",
    "phone",
    "email",
    "gender",
    "birthday",
    "address",
    "note",
    "status",
    "current_package_name",
    "current_package_end_date",
    "debt_amount",
)

REJECT_REASON_LABELS = {
    "NOT_FOUND": "Không tìm thấy hội viên",
    "EXPIRED": "Gói đã hết hạn hoặc chưa có gói hợp lệ",
    "FROZEN": "Gói đang bảo lưu/đóng băng",
    "DEBT": "Hội viên còn công nợ",
    "QR_EXPIRED": "Mã QR đã hết hạn hoặc không hợp lệ",
    "DUPLICATE": "Đã check-in trong 4 giờ qua",
    "ARCHIVED": "Hồ sơ hội viên đã lưu trữ",
    "NO_GYM_ACCESS": "Chưa có quyền vào phòng",
}

QR_PREFIX = "FCQR."


def is_qr_input(raw_input: str) -> bool:
    return raw_input.strip().upper().startswith(QR_PREFIX)


def hash_qr_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.strip().encode("utf-8")).hexdigest()


def _extract_member_code(raw_input: str) -> str:
    normalized = raw_input.strip().upper()
    if normalized.startswith(QR_PREFIX):
        parts = normalized.split(".")
        if len(parts) >= 3:
            return parts[1]
    match = re.search(r"(FC-[A-Z0-9-]+)", normalized)
    return match.group(1) if match else normalized


def get_qr_token(raw_input: str) -> QrCheckinToken | None:
    if not is_qr_input(raw_input):
        return None
    return QrCheckinToken.objects.select_related("member").filter(token_hash=hash_qr_token(raw_input)).first()


def resolve_member_from_input(raw_input: str) -> Member | None:
    value = raw_input.strip()
    token = get_qr_token(value)
    if token:
        return token.member
    member_lookup = _extract_member_code(value)
    return (
        Member.objects.only(*LEGACY_SAFE_MEMBER_FIELDS)
        .filter(Q(member_code__iexact=member_lookup) | Q(phone__iexact=value) | Q(member_code__iexact=value))
        .first()
    )


def mark_qr_token_used(raw_input: str):
    token = get_qr_token(raw_input)
    if token and token.used_at is None:
        token.used_at = timezone.now()
        token.save(update_fields=["used_at"])
    return token


def _build_member_payload(member: Member, package: MemberPackage | None) -> dict[str, Any]:
    benefits: list[dict[str, str]] = []
    if package:
        for benefit in PlanBenefit.objects.filter(plan=package.plan).order_by("id"):
            label_map = {
                PlanBenefit.BenefitType.GYM_ACCESS: "Vào phòng tập",
                PlanBenefit.BenefitType.PT_SESSION: "Buổi tập với PT",
                PlanBenefit.BenefitType.GROUP_CLASS: "Lớp nhóm",
                PlanBenefit.BenefitType.BODY_METRICS: "Lần đo chỉ số cơ thể",
            }
            benefits.append({"label": label_map.get(benefit.benefit_type, benefit.benefit_type), "value": f"{benefit.quantity} {benefit.unit}"})

    return {
        "name": member.full_name,
        "member_code": member.member_code,
        "phone": member.phone,
        "package_name": package.plan.name if package else member.current_package_name,
        "package_status_label": "Đang hoạt động" if package else "Chưa có gói",
        "benefits": benefits,
    }


def _reject(code: str, message: str, member_payload: dict[str, Any] | None = None) -> dict[str, Any]:
    label = REJECT_REASON_LABELS.get(code, message or code)
    return {
        "status": "REJECTED",
        "display_label": "Bị từ chối",
        "reject_reason": code,
        "reject_reason_label": label,
        "message": message or label,
        "member": member_payload,
        "next_actions": ["Kiểm tra thông tin", "Xử lý tại quầy"],
    }


def _active_membership_packages(member: Member, target_date):
    return MemberPackage.objects.filter(
        member=member,
        plan__plan_kind=Plan.PlanKind.MEMBERSHIP,
        start_date__lte=target_date,
        end_date__gte=target_date,
        status__in=[MemberPackage.Status.ACTIVE, MemberPackage.Status.FROZEN],
    ).order_by("-end_date", "-id")


def _has_active_freeze(member: Member, package: MemberPackage, target_date) -> bool:
    if package.status == MemberPackage.Status.FROZEN:
        return True
    if package.freeze_start_date and package.freeze_start_date <= target_date:
        return True
    active_freezes = MembershipFreezeRequest.objects.filter(
        member=member,
        member_package=package,
        status__in=[MembershipFreezeRequest.Status.APPROVED, MembershipFreezeRequest.Status.ACTIVE],
    )
    for freeze in active_freezes:
        approved_end = (
            MembershipFreezeEndRequest.objects.filter(freeze_request=freeze, status=MembershipFreezeEndRequest.Status.APPROVED)
            .order_by("-approved_at", "-id")
            .first()
        )
        effective_end = approved_end.requested_end_date if approved_end else freeze.end_date
        if freeze.start_date <= target_date <= effective_end:
            return True
    return False


def _validate_qr(raw_input: str, member: Member | None) -> dict[str, Any] | None:
    if not is_qr_input(raw_input):
        return None
    token = get_qr_token(raw_input)
    if not token:
        fallback_member = member
        return _reject("QR_EXPIRED", "Mã QR không tồn tại, đã hết hạn hoặc không được tạo bởi hệ thống.", _build_member_payload(fallback_member, None) if fallback_member else None)
    if token.member_id != getattr(member, "id", None):
        return _reject("QR_EXPIRED", "Mã QR không khớp với hội viên.", _build_member_payload(token.member, None))
    now = timezone.now()
    if token.expires_at <= now:
        return _reject("QR_EXPIRED", "Mã QR đã hết hạn. Vui lòng yêu cầu hội viên làm mới mã QR.", _build_member_payload(token.member, None))
    if token.used_at:
        return _reject("QR_EXPIRED", "Mã QR đã được sử dụng. Vui lòng yêu cầu hội viên làm mới mã QR.", _build_member_payload(token.member, None))
    return None


def evaluate_checkin(raw_input: str) -> dict[str, Any]:
    raw_input = raw_input.strip()
    member = resolve_member_from_input(raw_input)

    if not member:
        qr_member_code = _extract_member_code(raw_input) if is_qr_input(raw_input) else ""
        fallback = None
        if qr_member_code:
            fallback = Member.objects.only(*LEGACY_SAFE_MEMBER_FIELDS).filter(member_code__iexact=qr_member_code).first()
        if fallback and is_qr_input(raw_input):
            return _reject("QR_EXPIRED", "Mã QR đã hết hạn hoặc không hợp lệ. Vui lòng yêu cầu hội viên làm mới mã QR.", _build_member_payload(fallback, None))
        return _reject("NOT_FOUND", "Không tìm thấy hội viên.")

    today = timezone.localdate()
    now = timezone.now()
    packages = list(_active_membership_packages(member, today))
    usable_package = next((pkg for pkg in packages if pkg.status == MemberPackage.Status.ACTIVE and not _has_active_freeze(member, pkg, today)), None)
    display_package = usable_package or (packages[0] if packages else None)
    member_payload = _build_member_payload(member, display_package)

    if member.status == Member.Status.ARCHIVED:
        return _reject("ARCHIVED", "Hồ sơ hội viên đã lưu trữ, vui lòng khôi phục trước khi check-in.", member_payload)

    if not packages:
        return _reject("EXPIRED", "Hội viên chưa có gói vào phòng đang còn hạn.", member_payload)

    if member.status == Member.Status.FROZEN or not usable_package:
        return _reject("FROZEN", "Tất cả gói vào phòng hợp lệ hiện đang bảo lưu/đóng băng.", member_payload)

    if calculate_member_debt(member) > 0:
        return _reject("DEBT", "Hội viên còn công nợ chưa thanh toán.", member_payload)

    qr_error = _validate_qr(raw_input, member)
    if qr_error:
        if qr_error.get("member") and display_package:
            qr_error["member"].update({"package_name": display_package.plan.name, "package_status_label": "Đang hoạt động"})
        return qr_error

    duplicate_window = now - timedelta(hours=4)
    duplicate = AttendanceLog.objects.filter(
        member_code=member.member_code,
        status="VALID",
        check_in_time__gte=duplicate_window,
    ).exists()
    if duplicate:
        return _reject("DUPLICATE", "Hội viên đã check-in thành công trong 4 giờ qua.", member_payload)

    return {
        "status": "VALID",
        "display_label": "Thành công",
        "reject_reason": "",
        "reject_reason_label": "Hội viên hợp lệ",
        "message": "Hội viên hợp lệ, có thể xác nhận check-in.",
        "member": {
            "name": member_payload["name"],
            "member_code": member_payload["member_code"],
            "phone": member_payload["phone"],
            "package_name": member_payload["package_name"],
            "package_status_label": member_payload["package_status_label"],
        },
        "benefits": member_payload["benefits"],
    }
