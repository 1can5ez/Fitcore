from django.db.models import Count, Max, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from entitlements.models import Entitlement, EntitlementStatus, EntitlementType
from fitcore.permissions import IsManager, IsReceptionistOrManager
from sales.models import Member, MemberPackage, MembershipFreezeEndRequest, MembershipFreezeRequest, Plan
from sales.services import calculate_member_debt
from shifts.services import get_current_shift

from .models import AttendanceLog
from .serializers import AttendanceLogSerializer, CheckInInputSerializer
from .services.checkin_service import evaluate_checkin

STATUS_LABELS = {"VALID": "Hợp lệ", "REJECTED": "Từ chối"}
REASON_LABELS = {
    "DEBT": "Còn công nợ",
    "EXPIRED_PACKAGE": "Gói đã hết hạn",
    "NO_ACTIVE_PACKAGE": "Chưa có gói đang hoạt động",
    "FROZEN": "Gói đang bảo lưu",
    "FREEZE": "Gói đang bảo lưu",
    "DUPLICATE_CHECKIN": "Check-in trùng trong thời gian giới hạn",
    "DUPLICATE": "Check-in trùng trong thời gian giới hạn",
    "QR_EXPIRED": "QR hết hạn hoặc đã dùng",
    "MEMBER_NOT_FOUND": "Không tìm thấy hội viên",
    "UNKNOWN": "Không hợp lệ",
}


def _reason_code(log: AttendanceLog) -> str:
    msg = (log.reject_reason_label or "").lower()
    code = (log.reject_reason or "").upper().strip()
    if "công nợ" in msg:
        return "DEBT"
    if "bảo lưu" in msg or "tạm ngưng" in msg or "đóng băng" in msg:
        return "FREEZE"
    if "chưa có gói" in msg:
        return "NO_ACTIVE_PACKAGE"
    if "hết hạn" in msg:
        return "EXPIRED_PACKAGE"
    if "gần đây" in msg or "trùng" in msg:
        return "DUPLICATE_CHECKIN"
    if "qr" in msg:
        return "QR_EXPIRED"
    if "không tìm thấy" in msg:
        return "MEMBER_NOT_FOUND"
    return code or "UNKNOWN"


def _reason_label(log: AttendanceLog) -> str:
    if log.status != "REJECTED":
        return "—"
    code = _reason_code(log)
    return REASON_LABELS.get(code, log.reject_reason_label or "Không hợp lệ")


def _active_package(member: Member | None, target_date):
    if not member:
        return None
    return (
        MemberPackage.objects.filter(
            member=member,
            status=MemberPackage.Status.ACTIVE,
            plan__plan_kind=Plan.PlanKind.MEMBERSHIP,
            start_date__lte=target_date,
            end_date__gte=target_date,
        )
        .select_related("plan")
        .order_by("-end_date", "-id")
        .first()
    )


def _member_for_log(log: AttendanceLog) -> Member | None:
    if log.member_code:
        member = Member.objects.filter(member_code=log.member_code).first()
        if member:
            return member
    raw = (log.member_identifier or log.input_value or "").strip()
    if raw:
        return Member.objects.filter(Q(member_code__iexact=raw) | Q(phone__icontains=raw)).first()
    return None


def _active_freeze(member: Member | None, package: MemberPackage | None, target_date):
    if not member or not package:
        return None
    for fr in MembershipFreezeRequest.objects.filter(
        member=member,
        member_package=package,
        status__in=[MembershipFreezeRequest.Status.APPROVED, MembershipFreezeRequest.Status.ACTIVE],
    ).order_by("-created_at"):
        approved_end = MembershipFreezeEndRequest.objects.filter(
            freeze_request=fr, status=MembershipFreezeEndRequest.Status.APPROVED
        ).order_by("-approved_at", "-id").first()
        effective_end = approved_end.requested_end_date if approved_end else fr.end_date
        if fr.start_date <= target_date <= effective_end:
            return fr, effective_end
    return None


def _gym_access(member: Member | None, package: MemberPackage | None, checked_date):
    if not member:
        return {"status_label": "Chưa có quyền vào phòng"}, False
    qs = Entitlement.objects.filter(
        member_code=member.member_code,
        entitlement_type=EntitlementType.GYM_ACCESS,
    ).filter(Q(expiry_date__gte=checked_date) | Q(expiry_date__isnull=True))
    entitlements = list(qs)
    pkg_name = package.plan.name.lower() if package else ""
    entitlements.sort(
        key=lambda e: (
            1 if (pkg_name and pkg_name in (e.source_ref or "").lower()) else 0,
            1 if e.status == EntitlementStatus.ACTIVE else 0,
            e.expiry_date or timezone.localdate(),
            e.id,
        ),
        reverse=True,
    )
    ent = entitlements[0] if entitlements else None
    if not ent:
        return {"status_label": "Chưa có quyền vào phòng"}, False
    is_effective = ent.status == EntitlementStatus.ACTIVE and (ent.expiry_date is None or ent.expiry_date >= checked_date)
    status_label = "Đang hoạt động" if is_effective else ("Hết hạn" if ent.expiry_date and ent.expiry_date < checked_date else "Đã hết")
    return {
        "remaining_qty": ent.remaining_qty,
        "total_qty": ent.total_qty,
        "used_qty": ent.used_qty,
        "unit": ent.unit,
        "expiry_date": ent.expiry_date,
        "status_label": status_label,
    }, is_effective


def _source_label(log: AttendanceLog) -> str:
    raw = (log.input_value or "").upper()
    if raw.startswith("FCQR") or raw.startswith("TOKEN"):
        return "QR hội viên"
    if log.member_code and raw == log.member_code.upper():
        return "Mã hội viên"
    if raw.isdigit():
        return "Số điện thoại"
    return "Nhập tại quầy"


def _shift_label(log: AttendanceLog) -> str:
    shift = getattr(log, "shift", None)
    if not shift:
        return "—"
    return getattr(shift, "code", None) or getattr(shift, "shift_code", None) or f"Ca #{shift.id}"


def _package_payload(package: MemberPackage | None):
    if not package:
        return {"name": "Chưa có gói hợp lệ", "status_label": "—", "start_date": None, "end_date": None, "remaining_days": None}
    return {
        "name": package.plan.name,
        "status_label": "Đang hoạt động" if package.status == MemberPackage.Status.ACTIVE else package.status,
        "start_date": package.start_date,
        "end_date": package.end_date,
        "remaining_days": (package.end_date - timezone.localdate()).days if package.end_date else None,
    }


def _log_row(log: AttendanceLog):
    checked_date = log.check_in_time.date()
    member = _member_for_log(log)
    package = _active_package(member, checked_date)
    return {
        "id": log.id,
        "checked_at": log.check_in_time,
        "member_code": getattr(member, "member_code", None) or log.member_code,
        "member_name": getattr(member, "full_name", None) or log.member_name or "Chưa liên kết hội viên",
        "phone": getattr(member, "phone", ""),
        "current_package_name": getattr(getattr(package, "plan", None), "name", None) or "—",
        "package_end_date": getattr(package, "end_date", None),
        "status": log.status,
        "status_label": STATUS_LABELS.get(log.status, log.status),
        "reason": _reason_code(log) if log.status == "REJECTED" else None,
        "reason_label": _reason_label(log) if log.status == "REJECTED" else "—",
        "receptionist_name": getattr(getattr(log, "checked_by", None), "username", "") or "—",
        "shift_label": _shift_label(log),
        "branch_name": getattr(getattr(log, "shift", None), "branch_name", "") or "FitCore Main",
        "source": _source_label(log),
    }


class CheckInView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def post(self, request):
        serializer = CheckInInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        input_value = serializer.validated_data["input_value"]
        payload = evaluate_checkin(input_value)
        member = payload.get("member") or {}
        member_identifier = member.get("member_code") or input_value
        AttendanceLog.objects.create(
            input_value=input_value,
            member_identifier=member_identifier,
            member_name=member.get("name", ""),
            member_code=member.get("member_code", ""),
            checked_by=request.user if getattr(request, "user", None) and request.user.is_authenticated else None,
            shift=get_current_shift(request.user),
            check_in_time=timezone.now(),
            status=payload["status"],
            reject_reason=payload.get("reject_reason", ""),
            reject_reason_label=payload.get("reject_reason_label", ""),
            note=payload["message"],
        )
        return Response(payload, status=status.HTTP_200_OK)


class RecentCheckInsView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        logs = AttendanceLog.objects.all()[:10]
        return Response({"items": AttendanceLogSerializer(logs, many=True).data})


class DeskSummaryView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        today = timezone.localdate()
        today_logs = AttendanceLog.objects.filter(check_in_time__date=today)
        agg = today_logs.aggregate(total=Count("id"), valid=Count("id", filter=Q(status="VALID")), rejected=Count("id", filter=Q(status="REJECTED")))
        return Response({"checkins_today": agg["total"], "valid_today": agg["valid"], "rejected_today": agg["rejected"], "shift_label": "Ca hiện tại", "shift_hint": "Dữ liệu hệ thống"})


class ManagerAttendanceSummaryView(APIView):
    permission_classes = [IsManager]

    def _filtered_logs(self, request):
        qs = AttendanceLog.objects.all()
        if request.query_params.get("date_from"):
            qs = qs.filter(check_in_time__date__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(check_in_time__date__lte=request.query_params["date_to"])
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(Q(member_code__icontains=q) | Q(member_name__icontains=q) | Q(input_value__icontains=q))
        status_filter = request.query_params.get("status") or request.query_params.get("result")
        if status_filter and status_filter != "ALL":
            qs = qs.filter(status=status_filter)
        reason = request.query_params.get("reason")
        if reason and reason != "ALL":
            qs = qs.filter(Q(reject_reason__iexact=reason) | Q(reject_reason_label__icontains=reason))
        return qs

    def get(self, request):
        today = timezone.localdate()
        month_start = today.replace(day=1)
        today_logs = AttendanceLog.objects.filter(check_in_time__date=today)
        filtered_logs = self._filtered_logs(request)
        checkins_today = today_logs.count()
        valid_today = today_logs.filter(status="VALID").count()
        rejected_today = today_logs.filter(status="REJECTED").count()
        checkins_month = AttendanceLog.objects.filter(check_in_time__date__gte=month_start, check_in_time__date__lte=today).count()
        success_rate = round((valid_today / checkins_today) * 100, 2) if checkins_today else 0

        rejection_rows = []
        for row in filtered_logs.filter(status="REJECTED")[:1000]:
            reason = _reason_code(row)
            existing = next((x for x in rejection_rows if x["reason"] == reason), None)
            if existing:
                existing["count"] += 1
            else:
                rejection_rows.append({"reason": reason, "reason_label": REASON_LABELS.get(reason, row.reject_reason_label or "Không hợp lệ"), "count": 1})
        rejection_rows.sort(key=lambda x: x["count"], reverse=True)

        hour_map = {}
        for row in filtered_logs[:2000]:
            h = row.check_in_time.astimezone(timezone.get_current_timezone()).hour
            label = f"{h:02d}:00-{(h + 1) % 24:02d}:00"
            hour_map[label] = hour_map.get(label, 0) + 1
        hourly_distribution = [{"hour_range": k, "count": v} for k, v in sorted(hour_map.items())]
        peak_hour_label = max(hourly_distribution, key=lambda x: x["count"])["hour_range"] if hourly_distribution else None
        duplicate = today_logs.filter(status="REJECTED").filter(Q(reject_reason__icontains="DUPLICATE") | Q(reject_reason_label__icontains="gần đây") | Q(reject_reason_label__icontains="trùng")).count()
        attention_members_count = AttendanceLog.objects.filter(status="REJECTED").exclude(member_code="").values("member_code").distinct().count()
        return Response({
            "checkins_today": checkins_today,
            "checkins_month": checkins_month,
            "valid_today": valid_today,
            "rejected_today": rejected_today,
            "success_rate_today": success_rate,
            "peak_hour_label": peak_hour_label,
            "duplicate_checkins_today": duplicate,
            "rejections_by_reason": rejection_rows,
            "hourly_distribution": hourly_distribution,
            "attention_members_count": attention_members_count,
        })


class ManagerAttendanceLogsView(APIView):
    permission_classes = [IsManager]

    def get_queryset(self, request):
        qs = AttendanceLog.objects.select_related("checked_by", "shift").all()
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(Q(member_code__icontains=q) | Q(member_name__icontains=q) | Q(input_value__icontains=q))
        status_filter = request.query_params.get("status") or request.query_params.get("result")
        if status_filter and status_filter != "ALL":
            qs = qs.filter(status=status_filter)
        reason = request.query_params.get("reason")
        if reason and reason != "ALL":
            qs = qs.filter(Q(reject_reason__iexact=reason) | Q(reject_reason_label__icontains=reason))
        if request.query_params.get("date_from"):
            qs = qs.filter(check_in_time__date__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(check_in_time__date__lte=request.query_params["date_to"])
        return qs

    def get(self, request):
        qs = self.get_queryset(request)
        page = max(int(request.query_params.get("page", 1)), 1)
        ps = max(int(request.query_params.get("page_size", 10)), 1)
        total = qs.count()
        items = qs[(page - 1) * ps : page * ps]
        return Response({"count": total, "page": page, "page_size": ps, "results": [_log_row(l) for l in items]})


class ManagerAttendanceLogDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk: int):
        log = AttendanceLog.objects.filter(pk=pk).select_related("checked_by", "shift").first()
        if not log:
            return Response({"detail": "Not found."}, status=404)
        checked_date = log.check_in_time.date()
        member = _member_for_log(log)
        package = _active_package(member, checked_date)
        debt = calculate_member_debt(member) if member else 0
        freeze_payload = {"is_frozen": False, "active_freeze": None}
        freeze = _active_freeze(member, package, checked_date)
        if freeze:
            fr, effective_end = freeze
            freeze_payload = {"is_frozen": True, "active_freeze": {"start_date": fr.start_date, "end_date": effective_end}}
        gym_access, has_effective_access = _gym_access(member, package, checked_date)
        recent = []
        if member:
            for item in AttendanceLog.objects.filter(member_code=member.member_code).exclude(id=log.id).order_by("-check_in_time")[:5]:
                recent.append({"checked_at": item.check_in_time, "status_label": STATUS_LABELS.get(item.status, item.status), "reason_label": _reason_label(item) if item.status == "REJECTED" else "—"})
        return Response({
            "id": log.id,
            "checked_at": log.check_in_time,
            "status": log.status,
            "status_label": STATUS_LABELS.get(log.status, log.status),
            "reason": _reason_code(log) if log.status == "REJECTED" else None,
            "reason_label": _reason_label(log) if log.status == "REJECTED" else "—",
            "member": {
                "member_code": getattr(member, "member_code", None),
                "full_name": getattr(member, "full_name", None) or log.member_name,
                "phone": getattr(member, "phone", None),
                "status": getattr(member, "status", None),
                "status_label": getattr(member, "status", None),
            },
            "current_package": _package_payload(package),
            "debt": {"amount": debt, "has_debt": debt > 0},
            "gym_access": gym_access,
            "freeze": freeze_payload,
            "validation": [
                {"label": "Hồ sơ hội viên tồn tại", "passed": bool(member)},
                {"label": "Có gói hội viên đang hoạt động", "passed": bool(package)},
                {"label": "Không có công nợ", "passed": debt <= 0},
                {"label": "Không trong thời gian bảo lưu", "passed": not freeze_payload["is_frozen"]},
                {"label": "Quyền vào phòng còn hiệu lực", "passed": has_effective_access},
            ],
            "recent_checkins": recent,
            "source": _source_label(log),
            "receptionist_name": getattr(getattr(log, "checked_by", None), "username", "") or "—",
            "shift_label": _shift_label(log),
            "branch_name": getattr(getattr(log, "shift", None), "branch_name", "") or "FitCore Main",
        })


class ManagerAttendanceRejectionsView(ManagerAttendanceLogsView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = self.get_queryset(request).filter(status="REJECTED")
        page = max(int(request.query_params.get("page", 1)), 1)
        ps = max(int(request.query_params.get("page_size", 10)), 1)
        total = qs.count()
        items = qs[(page - 1) * ps : page * ps]
        results = []
        for l in items:
            checked_date = l.check_in_time.date()
            member = _member_for_log(l)
            package = _active_package(member, checked_date)
            debt_amount = calculate_member_debt(member) if member else 0
            freeze = _active_freeze(member, package, checked_date)
            freeze_range = None
            if freeze:
                fr, effective_end = freeze
                freeze_range = {"start_date": fr.start_date, "end_date": effective_end}
            results.append({
                "id": l.id,
                "checked_at": l.check_in_time,
                "member_code": getattr(member, "member_code", None) or l.member_code,
                "member_name": getattr(member, "full_name", None) or l.member_name,
                "reason": _reason_code(l),
                "reason_label": _reason_label(l),
                "debt_amount": debt_amount,
                "has_debt": debt_amount > 0,
                "freeze_active": bool(freeze),
                "freeze_range": freeze_range,
                "current_package_name": getattr(getattr(package, "plan", None), "name", None) or "—",
                "package_status_label": getattr(package, "status", None) or "—",
            })
        return Response({"count": total, "page": page, "page_size": ps, "results": results})


class ManagerAttendanceAttentionMembersView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        rows = []
        rejected = AttendanceLog.objects.filter(status="REJECTED").exclude(member_code="").values("member_code", "member_name").annotate(rejected_count=Count("id"), last_rejected_at=Max("check_in_time")).order_by("-rejected_count")[:20]
        for r in rejected:
            m = Member.objects.filter(member_code=r["member_code"]).first()
            last = AttendanceLog.objects.filter(member_code=r["member_code"], status="REJECTED").first()
            rows.append({
                "member_code": r["member_code"],
                "member_name": getattr(m, "full_name", None) or r["member_name"],
                "phone": getattr(m, "phone", ""),
                "reason_label": _reason_label(last) if last else "Không hợp lệ",
                "last_rejected_at": r["last_rejected_at"],
                "rejected_count": r["rejected_count"],
                "action_hint": "Xem hồ sơ hội viên",
            })
        return Response(rows)
