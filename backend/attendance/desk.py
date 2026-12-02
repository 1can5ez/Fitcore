from __future__ import annotations

from decimal import Decimal

from django.db import transaction
from django.db.models import Count, Q, Sum, OuterRef, Subquery, DecimalField, F
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from entitlements.models import Entitlement, EntitlementStatus, EntitlementType
from fitcore.permissions import IsReceptionistOrManager
from sales.models import Invoice, Member, MemberPackage, MembershipFreezeEndRequest, MembershipFreezeRequest, Payment, Plan
from sales.services import calculate_member_debt
from shifts.models import Shift
from shifts.services import calculate_expected_cash, close_shift, gen_shift_code, get_current_shift

from .models import AttendanceLog, AttendanceStatus, ReceptionQueueItem, ReceptionistDeskLog
from .services.checkin_service import evaluate_checkin, mark_qr_token_used, resolve_member_from_input

ROLE_LABELS = {"MANAGER": "Quản lý", "RECEPTIONIST": "Lễ tân", "PT": "Huấn luyện viên", "MEMBER": "Hội viên"}
STAFF_STATUS_LABELS = {"ACTIVE": "Đang hoạt động", "INACTIVE": "Ngưng hoạt động", "LOCKED": "Đã khóa", "ON_LEAVE": "Tạm nghỉ"}
SHIFT_STATUS_LABELS = {Shift.Status.OPEN: "Đang mở", Shift.Status.CLOSED: "Đã đóng", Shift.Status.PENDING_APPROVAL: "Chờ quản lý duyệt"}
PAYMENT_METHOD_LABELS = {Payment.Method.CASH: "Tiền mặt", Payment.Method.TRANSFER: "Chuyển khoản", Payment.Method.CARD: "Thẻ"}
INVOICE_STATUS_LABELS = {Invoice.Status.PAID: "Hoàn tất", Invoice.Status.PARTIAL: "Thanh toán một phần", Invoice.Status.UNPAID: "Chưa thanh toán"}
QUEUE_TYPE_LABELS = {
    ReceptionQueueItem.RequestType.RENEW_PACKAGE: "Gia hạn gói",
    ReceptionQueueItem.RequestType.PT_BOOKING: "Đặt lịch PT",
    ReceptionQueueItem.RequestType.CLASS_BOOKING: "Đăng ký lớp nhóm",
    ReceptionQueueItem.RequestType.PAYMENT_DEBT: "Xử lý công nợ",
    ReceptionQueueItem.RequestType.MEMBER_SUPPORT: "Hỗ trợ hội viên",
    ReceptionQueueItem.RequestType.OTHER: "Yêu cầu khác",
}
QUEUE_STATUS_LABELS = {
    ReceptionQueueItem.Status.WAITING: "Đang chờ",
    ReceptionQueueItem.Status.IN_PROGRESS: "Đang xử lý",
    ReceptionQueueItem.Status.DONE: "Hoàn tất",
    ReceptionQueueItem.Status.CANCELLED: "Đã hủy",
}
ENTITLEMENT_LABELS = {EntitlementType.GYM_ACCESS: "Vào phòng tập", EntitlementType.PT_SESSION: "Buổi PT", EntitlementType.GROUP_CLASS: "Lớp nhóm", EntitlementType.BODY_METRICS: "Đo chỉ số cơ thể", EntitlementType.GUEST_PASS: "Lượt khách đi kèm"}

# Reception desk endpoints are used immediately after startup on developer/demo
# databases. Keep these hot-path queries projected to long-existing Member
# columns so unrelated desk screens do not fail before optional member-profile
# migrations have been applied locally. Endpoints that edit/read the new
# receptionist-member fields still require running migrations.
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


def _clean_display_name(value: str | None, username: str = "") -> str:
    value = (value or "").strip()
    if not value or value == username:
        return ""
    return value


def _display_user(user) -> str:
    if not user:
        return ""
    username = user.get_username()
    staff = getattr(user, "staff_profile", None)
    profile = getattr(user, "profile", None)
    return (
        _clean_display_name(getattr(staff, "full_name", ""), username)
        or _clean_display_name(getattr(profile, "full_name", ""), username)
        or _clean_display_name(user.get_full_name(), username)
        or username
    )


def _staff_payload(user) -> dict:
    staff = getattr(user, "staff_profile", None)
    profile = getattr(user, "profile", None)
    role = getattr(staff, "role", "") or getattr(profile, "role", "") or ""
    status_value = getattr(staff, "status", "ACTIVE") or "ACTIVE"
    return {
        "staff_code": getattr(staff, "staff_code", "") or getattr(profile, "employee_code", "") or f"NV-{user.id:04d}",
        "full_name": _display_user(user),
        "email": user.email or "",
        "phone": getattr(staff, "phone", "") or getattr(profile, "phone", "") or "",
        "role": role,
        "role_label": ROLE_LABELS.get(role, role),
        "status": status_value,
        "status_label": STAFF_STATUS_LABELS.get(status_value, status_value),
        "branch_name": getattr(staff, "branch_name", "") or "Cơ sở chính",
    }


def _shift_payments(shift: Shift | None):
    if not shift:
        return Payment.objects.none()
    return Payment.objects.filter(shift=shift)


def _money(value) -> int:
    return int(value or 0)


def _time_range(shift: Shift) -> str:
    if shift.scheduled_start_time and shift.scheduled_end_time:
        return f"{shift.scheduled_start_time.strftime('%H:%M')} - {shift.scheduled_end_time.strftime('%H:%M')}"
    return "Theo ca thực tế"


def _shift_name_from_code(code: str) -> str:
    suffix = (code or "").rsplit("-", 1)[-1].strip().upper()
    return f"Ca {suffix}" if suffix in {"A", "B", "C"} else ""


def _shift_display_name(shift: Shift) -> str:
    derived = _shift_name_from_code(shift.code)
    name = (shift.name or "").strip()
    if derived and (not name or (name.startswith("Ca ") and name != derived)):
        return derived
    return name or derived or "Ca hiện tại"


def _shift_payload(shift: Shift | None) -> dict | None:
    if not shift:
        return None
    payments = _shift_payments(shift)
    cash = payments.filter(method=Payment.Method.CASH).aggregate(total=Sum("amount"))["total"] or Decimal("0")
    transfer = payments.filter(method=Payment.Method.TRANSFER).aggregate(total=Sum("amount"))["total"] or Decimal("0")
    card = payments.filter(method=Payment.Method.CARD).aggregate(total=Sum("amount"))["total"] or Decimal("0")
    return {
        "id": shift.id,
        "shift_code": shift.code,
        "name": _shift_display_name(shift),
        "time_range": _time_range(shift),
        "opened_at": shift.opened_at,
        "opened_by_name": _display_user(shift.opened_by),
        "status": shift.status,
        "status_label": SHIFT_STATUS_LABELS.get(shift.status, shift.status),
        "opening_cash": _money(shift.opening_cash_amount),
        "cash_sales": _money(cash),
        "transfer_sales": _money(transfer),
        "card_sales": _money(card),
        "expected_cash": _money(calculate_expected_cash(shift)),
        "transaction_count": payments.count(),
        "branch_name": getattr(getattr(shift.opened_by, "staff_profile", None), "branch_name", "") or "Cơ sở chính",
    }


def _current_shift_for_request(request) -> Shift | None:
    return get_current_shift(request.user)


def _log(action_label: str, severity="INFO", user=None, shift=None):
    return ReceptionistDeskLog.objects.create(action_label=action_label, severity=severity, actor=user if getattr(user, "is_authenticated", False) else None, shift=shift)


def _membership_packages(member: Member | None, target_date):
    if not member:
        return MemberPackage.objects.none()
    return MemberPackage.objects.filter(
        member=member,
        status=MemberPackage.Status.ACTIVE,
        plan__plan_kind=Plan.PlanKind.MEMBERSHIP,
        end_date__gte=target_date,
    ).order_by("-end_date", "-id")


def _active_package(member: Member | None, target_date):
    if not member:
        return None
    return _membership_packages(member, target_date).filter(start_date__lte=target_date).first()


def _current_package_payload(member: Member | None, package: MemberPackage | None, target_date):
    if not member or not package:
        return None
    memberships = list(_membership_packages(member, target_date))
    latest_end_date = max((item.end_date for item in memberships), default=package.end_date)
    active_or_renewed_count = len(memberships)
    display_label = package.plan.name
    if active_or_renewed_count > 1 or latest_end_date != package.end_date:
        display_label = f"{package.plan.name} · đã gia hạn"
    return {
        "name": package.plan.name,
        "end_date": package.end_date,
        "active_membership_count": active_or_renewed_count,
        "latest_membership_end_date": latest_end_date,
        "package_display_label": display_label,
    }


def _active_freeze(member: Member | None, package: MemberPackage | None, target_date) -> bool:
    if not member or not package:
        return False
    freezes = MembershipFreezeRequest.objects.filter(member=member, member_package=package, status__in=[MembershipFreezeRequest.Status.APPROVED, MembershipFreezeRequest.Status.ACTIVE])
    for freeze in freezes:
        end_request = MembershipFreezeEndRequest.objects.filter(freeze_request=freeze, status=MembershipFreezeEndRequest.Status.APPROVED).order_by("-approved_at", "-id").first()
        end_date = end_request.requested_end_date if end_request else freeze.end_date
        if freeze.start_date <= target_date <= end_date:
            return True
    return False


def _entitlement_summary(member: Member | None, target_date):
    if not member:
        return []
    grouped: dict[str, dict] = {}
    entitlements = Entitlement.objects.filter(member_code=member.member_code, status=EntitlementStatus.ACTIVE).filter(Q(expiry_date__gte=target_date) | Q(expiry_date__isnull=True)).order_by("entitlement_type", "id")
    for ent in entitlements:
        row = grouped.setdefault(
            ent.entitlement_type,
            {
                "type": ent.entitlement_type,
                "label": ENTITLEMENT_LABELS.get(ent.entitlement_type, ent.entitlement_type),
                "remaining": 0,
                "total_qty": 0,
                "used_qty": 0,
                "unit": ent.unit,
                "expiry_date": None,
                "status_label": "Không khả dụng",
                "breakdown_count": 0,
                "fallback_remaining": 0,
            },
        )
        row["total_qty"] += int(ent.total_qty or 0)
        row["used_qty"] += int(ent.used_qty or 0)
        row["breakdown_count"] += 1
        if not row["unit"] and ent.unit:
            row["unit"] = ent.unit
        if ent.expiry_date and (row["expiry_date"] is None or ent.expiry_date > row["expiry_date"]):
            row["expiry_date"] = ent.expiry_date
        if ent.entitlement_type == EntitlementType.GYM_ACCESS:
            row["fallback_remaining"] = max(row["fallback_remaining"], int(ent.remaining_qty or 0))
            row["unit"] = "ngày"
        else:
            row["remaining"] += int(ent.remaining_qty or 0)

    order = [EntitlementType.GYM_ACCESS, EntitlementType.PT_SESSION, EntitlementType.GROUP_CLASS, EntitlementType.BODY_METRICS, EntitlementType.GUEST_PASS]
    rows = sorted(grouped.values(), key=lambda row: order.index(row["type"]) if row["type"] in order else len(order))
    for row in rows:
        if row["type"] == EntitlementType.GYM_ACCESS:
            if row["expiry_date"]:
                row["remaining"] = max((row["expiry_date"] - target_date).days, 0)
            else:
                row["remaining"] = row["fallback_remaining"]
            row["status_label"] = "Đang hoạt động" if row["remaining"] > 0 else "Không khả dụng"
        else:
            row["status_label"] = "Đang hoạt động" if row["breakdown_count"] > 0 and row["remaining"] > 0 else "Không khả dụng"
        row.pop("fallback_remaining", None)
    return rows


def _has_gym_access(member: Member | None, target_date):
    if not member:
        return False
    return Entitlement.objects.filter(
        member_code=member.member_code,
        entitlement_type=EntitlementType.GYM_ACCESS,
        status=EntitlementStatus.ACTIVE,
    ).filter(Q(expiry_date__gte=target_date) | Q(expiry_date__isnull=True, remaining_qty__gt=0)).exists()


def _member_from_input(raw: str) -> Member | None:
    return resolve_member_from_input(raw)


def _desk_preview(input_value: str) -> dict:
    today = timezone.localdate()
    member = _member_from_input(input_value)
    package = _active_package(member, today)
    debt = calculate_member_debt(member) if member else Decimal("0")
    freeze_active = _active_freeze(member, package, today)
    base = evaluate_checkin(input_value)
    if member and package and base["status"] == "VALID" and not _has_gym_access(member, today):
        base = {"status": "REJECTED", "display_label": "Bị từ chối", "reject_reason": "NO_GYM_ACCESS", "reject_reason_label": "Chưa có quyền vào phòng", "message": "Hội viên chưa có quyền vào phòng hợp lệ.", "member": {"name": member.full_name, "member_code": member.member_code, "phone": member.phone}, "next_actions": ["Kiểm tra quyền lợi", "Bán/gia hạn gói"]}
    can_checkin = base["status"] == "VALID"
    entitlements_summary = _entitlement_summary(member, today)
    return {
        "member": None if not member else {"name": member.full_name, "member_code": member.member_code, "phone": member.phone, "status_label": "Đang hoạt động" if member.status == "ACTIVE" else "Không hoạt động"},
        "current_package": _current_package_payload(member, package, today),
        "entitlements": entitlements_summary,
        "entitlements_summary": entitlements_summary,
        "debt_amount": _money(debt),
        "freeze_active": freeze_active,
        "can_checkin": can_checkin,
        "result": base["status"],
        "result_label": "Hợp lệ" if can_checkin else "Không hợp lệ",
        "message": base.get("message", ""),
        "reason_label": base.get("reject_reason_label", "Hội viên hợp lệ"),
        "raw_result": base,
    }


class OpenShiftSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    opening_cash = serializers.DecimalField(max_digits=12, decimal_places=0, required=False, default=0)
    scheduled_start_time = serializers.TimeField(required=False, allow_null=True)
    scheduled_end_time = serializers.TimeField(required=False, allow_null=True)
    note = serializers.CharField(required=False, allow_blank=True)


class CloseShiftSerializer(serializers.Serializer):
    shift_id = serializers.IntegerField(required=False)
    closing_cash = serializers.DecimalField(max_digits=12, decimal_places=0)
    note = serializers.CharField(required=False, allow_blank=True)


class ValidateCheckinSerializer(serializers.Serializer):
    input_value = serializers.CharField(max_length=128)


class ConfirmCheckinSerializer(serializers.Serializer):
    input_value = serializers.CharField(max_length=128)


class QueueCreateSerializer(serializers.Serializer):
    member_code = serializers.CharField(required=False, allow_blank=True)
    member_name = serializers.CharField(required=False, allow_blank=True, max_length=128)
    request_type = serializers.ChoiceField(choices=ReceptionQueueItem.RequestType.choices)
    note = serializers.CharField(required=False, allow_blank=True)


class DeskContextView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        current_shift = _current_shift_for_request(request)
        has_shift = bool(current_shift and current_shift.status == Shift.Status.OPEN)
        return Response({
            "staff": _staff_payload(request.user),
            "current_shift": _shift_payload(current_shift),
            "permissions": {
                "can_checkin": True,
                "can_sell_package": has_shift,
                "can_create_member": True,
                "can_create_booking": True,
                "can_close_shift": has_shift,
            },
        })


class DeskOpenShiftView(APIView):
    permission_classes = [IsReceptionistOrManager]

    @transaction.atomic
    def post(self, request):
        serializer = OpenShiftSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if Shift.objects.filter(opened_by=request.user, status=Shift.Status.OPEN).exists():
            return Response({"detail": "Bạn đang có một ca mở. Vui lòng đóng ca hiện tại trước."}, status=400)
        data = serializer.validated_data
        code = gen_shift_code(data["name"])
        if Shift.objects.filter(code=code).exists():
            code = f"{code}-{int(timezone.now().timestamp())}"
        shift = Shift.objects.create(code=code, name=data["name"], opened_by=request.user, opened_at=timezone.now(), scheduled_start_time=data.get("scheduled_start_time"), scheduled_end_time=data.get("scheduled_end_time"), opening_cash_amount=data.get("opening_cash") or 0, note=data.get("note", ""), status=Shift.Status.OPEN)
        _log(f"Mở ca - {_display_user(request.user)} - {shift.name} ({_time_range(shift)})", "INFO", request.user, shift)
        return Response({"current_shift": _shift_payload(shift)}, status=201)


class DeskCloseShiftView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def post(self, request):
        serializer = CloseShiftSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        shift_id = serializer.validated_data.get("shift_id")
        shift = get_object_or_404(Shift, id=shift_id) if shift_id else _current_shift_for_request(request)
        if not shift:
            return Response({"detail": "Chưa có ca đang mở."}, status=404)
        try:
            close_record = close_shift(shift=shift, counted_cash_amount=serializer.validated_data["closing_cash"], variance_reason=serializer.validated_data.get("note", ""), user=request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        _log(f"Đóng ca {shift.code} - tiền thực tế {_money(close_record.counted_cash_amount):,}đ", "WARNING" if close_record.variance_amount else "SUCCESS", request.user, shift)
        return Response({"current_shift": _shift_payload(shift), "close_summary": {"expected_cash": _money(close_record.expected_cash_amount), "closing_cash": _money(close_record.counted_cash_amount), "cash_difference": _money(close_record.variance_amount), "status_label": "Chờ quản lý duyệt" if close_record.variance_amount else "Khớp tiền"}})


class DeskSummaryView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        today = timezone.localdate()
        shift = _current_shift_for_request(request)
        today_logs = AttendanceLog.objects.filter(check_in_time__date=today)
        agg = today_logs.aggregate(total=Count("id"), valid=Count("id", filter=Q(status=AttendanceStatus.VALID)), rejected=Count("id", filter=Q(status=AttendanceStatus.REJECTED)))
        payments = _shift_payments(shift)
        return Response({
            "checkins_today": agg["total"] or 0,
            "checkins_success": agg["valid"] or 0,
            "checkins_rejected": agg["rejected"] or 0,
            "shift_revenue": _money(payments.aggregate(total=Sum("amount"))["total"]),
            "shift_transactions": payments.count(),
            "current_shift_name": _shift_display_name(shift) if shift else "Chưa mở ca",
            "current_shift_time": _time_range(shift) if shift else "",
        })


class DeskRecentCheckinsView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        shift = _current_shift_for_request(request)
        qs = AttendanceLog.objects.select_related("checked_by", "shift")
        if shift:
            qs = qs.filter(shift=shift)
        else:
            qs = qs.filter(check_in_time__date=timezone.localdate())
        rows = []
        for log in qs.order_by("-check_in_time", "-id")[:10]:
            rows.append({"id": log.id, "time": timezone.localtime(log.check_in_time).strftime("%H:%M"), "member_name": log.member_name or "Không xác định", "member_code": log.member_code or log.member_identifier, "result": log.status, "result_label": "Thành công" if log.status == AttendanceStatus.VALID else "Từ chối", "reason_label": log.reject_reason_label or log.note or ("Hội viên hợp lệ" if log.status == AttendanceStatus.VALID else "Không hợp lệ"), "handled_by": _display_user(log.checked_by), "shift_code": log.shift.code if log.shift else ""})
        return Response({"results": rows})


class DeskAlertsView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        today = timezone.localdate()
        in_7 = today + timezone.timedelta(days=7)
        alerts = []
        expiring = MemberPackage.objects.filter(status=MemberPackage.Status.ACTIVE, end_date__gt=today, end_date__lte=in_7).values("member_id").distinct().count()
        if expiring:
            alerts.append({"type": "PACKAGE_EXPIRING", "title": "Gói sắp hết hạn", "description": f"{expiring} hội viên có gói hết hạn trong 7 ngày tới.", "count": expiring, "severity": "WARNING"})
        
        unpaid_invoices = Invoice.objects.filter(
            member=OuterRef("pk"),
            status__in=[Invoice.Status.UNPAID, Invoice.Status.PARTIAL]
        ).annotate(
            invoice_debt=F("total_amount") - F("paid_amount")
        ).values("member")
        debt_sum = unpaid_invoices.annotate(total_debt=Sum("invoice_debt")).values("total_debt")
        debt_count = Member.objects.exclude(status=Member.Status.ARCHIVED).annotate(
            calculated_debt=Coalesce(Subquery(debt_sum), 0, output_field=DecimalField()) + F("debt_amount")
        ).filter(calculated_debt__gt=0).count()
        
        if debt_count:
            alerts.append({"type": "UNPAID_DEBT", "title": "Có công nợ chưa thanh toán", "description": f"{debt_count} hội viên còn công nợ.", "count": debt_count, "severity": "DANGER"})
        repeated = AttendanceLog.objects.filter(check_in_time__date=today, status=AttendanceStatus.REJECTED).exclude(member_code="").values("member_code").annotate(c=Count("id")).filter(c__gte=2).count()
        if repeated:
            alerts.append({"type": "REJECTED_CHECKIN_REPEAT", "title": "QR bị từ chối nhiều lần", "description": f"{repeated} hội viên bị từ chối từ 2 lần trong ngày.", "count": repeated, "severity": "WARNING"})
        no_access = Member.objects.filter(status="ACTIVE").exclude(member_code__in=Entitlement.objects.filter(entitlement_type=EntitlementType.GYM_ACCESS, status=EntitlementStatus.ACTIVE, expiry_date__gte=today).values("member_code")).count()
        if no_access:
            alerts.append({"type": "NO_GYM_ACCESS", "title": "Chưa có quyền vào phòng", "description": f"{no_access} hội viên chưa được cấp quyền vào phòng.", "count": no_access, "severity": "INFO"})
        frozen_member_ids = set(Member.objects.filter(status="FROZEN").values_list("id", flat=True))
        frozen_member_ids.update(MemberPackage.objects.filter(status=MemberPackage.Status.FROZEN).values_list("member_id", flat=True))
        frozen = len(frozen_member_ids)
        if frozen:
            alerts.append({"type": "FROZEN_MEMBER", "title": "Hội viên đang bảo lưu", "description": f"{frozen} hội viên đang trong trạng thái bảo lưu.", "count": frozen, "severity": "WARNING"})
        expired = MemberPackage.objects.filter(end_date__lt=today).values("member_id").distinct().count()
        if expired:
            alerts.append({"type": "PACKAGE_EXPIRED", "title": "Gói đã hết hạn", "description": f"{expired} hội viên có gói đã hết hạn.", "count": expired, "severity": "DANGER"})
        return Response({"results": alerts})


class DeskValidateCheckinView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def post(self, request):
        serializer = ValidateCheckinSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(_desk_preview(serializer.validated_data["input_value"]))


class DeskConfirmCheckinView(APIView):
    permission_classes = [IsReceptionistOrManager]

    @transaction.atomic
    def post(self, request):
        serializer = ConfirmCheckinSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        input_value = serializer.validated_data["input_value"].strip()
        preview = _desk_preview(input_value)
        raw = preview["raw_result"]
        member = preview.get("member") or raw.get("member") or {}
        shift = _current_shift_for_request(request)

        if not preview["can_checkin"]:
            log = AttendanceLog.objects.create(
                input_value=input_value,
                member_identifier=member.get("member_code") or input_value,
                member_name=member.get("name", ""),
                member_code=member.get("member_code", ""),
                checked_by=request.user,
                shift=shift,
                check_in_time=timezone.now(),
                status=AttendanceStatus.REJECTED,
                reject_reason=raw.get("reject_reason") or "REJECTED",
                reject_reason_label=preview.get("reason_label") or raw.get("reject_reason_label") or "Không hợp lệ",
                note=preview.get("message") or raw.get("message") or "Không thể check-in.",
            )
            _log(f"Check-in bị từ chối - {log.member_name or log.member_identifier}: {log.reject_reason_label}", "DANGER", request.user, shift)
            return Response(
                {
                    "attendance_id": log.id,
                    "detail": log.note,
                    "result": AttendanceStatus.REJECTED.value,
                    "result_label": "Từ chối",
                    "reason": log.reject_reason,
                    "reason_label": log.reject_reason_label,
                    "shift_code": shift.code if shift else "",
                },
                status=400,
            )

        log = AttendanceLog.objects.create(
            input_value=input_value,
            member_identifier=member.get("member_code") or input_value,
            member_name=member.get("name", ""),
            member_code=member.get("member_code", ""),
            checked_by=request.user,
            shift=shift,
            check_in_time=timezone.now(),
            status=AttendanceStatus.VALID,
            reject_reason="",
            reject_reason_label="Hội viên hợp lệ",
            note=preview.get("message", ""),
        )
        mark_qr_token_used(input_value)
        _log(f"Check-in thành công - {log.member_name or log.member_identifier}", "SUCCESS", request.user, shift)
        return Response({"attendance_id": log.id, "result": log.status, "result_label": "Thành công", "reason_label": log.reject_reason_label, "shift_code": shift.code if shift else ""}, status=201)


class DeskTransactionsView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        shift = _current_shift_for_request(request)
        qs = _shift_payments(shift).select_related("invoice", "invoice__member").only("id", "invoice_id", "amount", "method", "paid_at", "invoice__id", "invoice__created_at", "invoice__status", "invoice__member_id", "invoice__member__id", "invoice__member__full_name").prefetch_related("invoice__items").order_by("-paid_at", "-id") if shift else Payment.objects.none()
        rows = []
        for payment in qs[:20]:
            item = payment.invoice.items.first()
            type_label = item.get_item_type_display() if item else "Thanh toán"
            rows.append({"id": payment.id, "invoice_code": f"HD-{payment.invoice.created_at.strftime('%y%m%d')}-{payment.invoice.id:03d}", "member_name": payment.invoice.member.full_name, "type_label": type_label, "payment_method_label": PAYMENT_METHOD_LABELS.get(payment.method, payment.method), "amount": _money(payment.amount), "receptionist_name": _display_user(shift.opened_by) if shift else "", "time": timezone.localtime(payment.paid_at).strftime("%H:%M"), "status_label": INVOICE_STATUS_LABELS.get(payment.invoice.status, payment.invoice.status)})
        return Response({"results": rows})


class DeskActivityLogsView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        shift = _current_shift_for_request(request)
        qs = ReceptionistDeskLog.objects.select_related("shift")
        if shift:
            qs = qs.filter(Q(shift=shift) | Q(shift__isnull=True))
        else:
            qs = qs.filter(created_at__date=timezone.localdate())
        return Response({"results": [{"id": log.id, "time": timezone.localtime(log.created_at).strftime("%H:%M"), "action_label": log.action_label, "severity": log.severity} for log in qs.order_by("-created_at")[:20]]})


class DeskQueueView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        qs = ReceptionQueueItem.objects.select_related("member").only("id", "queue_code", "member_id", "member_name", "request_type", "status", "created_at", "note", "member__id", "member__member_code", "member__full_name").exclude(status__in=[ReceptionQueueItem.Status.DONE, ReceptionQueueItem.Status.CANCELLED]).order_by("created_at", "id")
        return Response({"results": [self._row(x) for x in qs[:20]]})

    def post(self, request):
        serializer = QueueCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        member = Member.objects.only(*LEGACY_SAFE_MEMBER_FIELDS).filter(member_code__iexact=data.get("member_code", "")).first() if data.get("member_code") else None
        item = ReceptionQueueItem.objects.create(member=member, member_name=data.get("member_name") or (member.full_name if member else ""), request_type=data["request_type"], note=data.get("note", ""), created_by=request.user)
        item.queue_code = f"Q-{timezone.localdate().strftime('%y%m%d')}-{item.id:03d}"
        item.save(update_fields=["queue_code"])
        _log(f"Thêm hàng chờ - {QUEUE_TYPE_LABELS.get(item.request_type, item.request_type)} - {item.display_member_name}", "INFO", request.user, _current_shift_for_request(request))
        return Response(self._row(item), status=201)

    @staticmethod
    def _row(item):
        return {"id": item.id, "queue_code": item.queue_code, "member_name": item.display_member_name, "member_code": item.member.member_code if item.member else "", "request_type": item.request_type, "request_type_label": QUEUE_TYPE_LABELS.get(item.request_type, item.request_type), "status": item.status, "status_label": QUEUE_STATUS_LABELS.get(item.status, item.status), "created_at": item.created_at, "waiting_minutes": max(int((timezone.now() - item.created_at).total_seconds() // 60), 0), "note": item.note}


class DeskQueueActionView(APIView):
    permission_classes = [IsReceptionistOrManager]
    action = ""

    def post(self, request, id):
        item = get_object_or_404(ReceptionQueueItem, id=id)
        if self.action == "start":
            item.status = ReceptionQueueItem.Status.IN_PROGRESS
            item.handled_by = request.user
            item.handled_at = timezone.now()
        elif self.action == "done":
            item.status = ReceptionQueueItem.Status.DONE
            item.handled_by = request.user
            item.handled_at = timezone.now()
        elif self.action == "cancel":
            item.status = ReceptionQueueItem.Status.CANCELLED
            item.handled_by = request.user
            item.handled_at = timezone.now()
        item.save(update_fields=["status", "handled_by", "handled_at", "updated_at"])
        return Response(DeskQueueView._row(item))
