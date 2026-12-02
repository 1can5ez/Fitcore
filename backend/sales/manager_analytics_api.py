from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, datetime, time, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Count, F, Q, Sum
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from attendance.models import AttendanceLog
from bookings.models import ClassBooking, ClassBookingStatus, GroupClassSession, PTBookingStatus, PTSessionBooking
from entitlements.models import Entitlement, UsageLedger
from shifts.models import Shift, ShiftClose

from .models import AuditLog, CareTicket, Invoice, InvoiceItem, Member, MemberPackage, Payment, Plan, StaffProfile
from fitcore.permissions import IsManager

User = get_user_model()


def _to_int(value) -> int:
    if value is None:
        return 0
    if isinstance(value, Decimal):
        return int(value)
    try:
        return int(value)
    except Exception:
        return 0


def _money(value) -> int:
    return _to_int(value)


def _iso_dt(value):
    if not value:
        return None
    try:
        return timezone.localtime(value).isoformat()
    except Exception:
        return value.isoformat() if hasattr(value, "isoformat") else None


def _iso_date(value):
    return value.isoformat() if value and hasattr(value, "isoformat") else None


def _actor_name(user):
    if not user:
        return "Hệ thống"
    name = ""
    try:
        name = user.get_full_name()
    except Exception:
        name = ""
    return name or getattr(user, "username", "Hệ thống")


def _actor_role(user):
    if not user:
        return "SYSTEM"
    profile = getattr(user, "profile", None)
    return getattr(profile, "role", "SYSTEM") or "SYSTEM"


def _member_name(member):
    return getattr(member, "full_name", "") or "—"


def _date_range_from_period(period: str):
    today = timezone.localdate()
    now = timezone.localtime()
    if period == "TODAY":
        start = today
        end = today
    elif period == "LAST_7_DAYS":
        start = today - timedelta(days=6)
        end = today
    elif period == "LAST_30_DAYS":
        start = today - timedelta(days=29)
        end = today
    elif period == "THIS_YEAR":
        start = date(today.year, 1, 1)
        end = today
    else:
        start = date(today.year, today.month, 1)
        end = today
    start_dt = timezone.make_aware(datetime.combine(start, time.min), timezone.get_current_timezone())
    end_dt = timezone.make_aware(datetime.combine(end, time.max), timezone.get_current_timezone())
    return start, end, start_dt, end_dt, now


def _days_between(start: date, end: date):
    days = []
    current = start
    guard = 0
    while current <= end and guard < 400:
        days.append(current)
        current += timedelta(days=1)
        guard += 1
    return days


def _shift_close_status(status_value: str) -> str:
    return {
        "PENDING_APPROVAL": "Chờ duyệt",
        "APPROVED": "Đã duyệt",
        "REJECTED": "Từ chối",
        "BALANCED": "Cân bằng",
    }.get(status_value, status_value or "—")


def _care_status_label(status_value: str) -> str:
    return {
        "NEW": "Mới",
        "IN_PROGRESS": "Đang xử lý",
        "OVERDUE": "Quá hạn",
        "SUCCESSFUL": "Thành công",
        "FAILED": "Thất bại",
        "CLOSED": "Đã đóng",
    }.get(status_value, status_value or "—")


def _care_reason_label(reason: str) -> str:
    return {
        "DEBT": "Công nợ",
        "EXPIRING_PACKAGE": "Gói sắp hết hạn",
        "PACKAGE_EXPIRING": "Gói sắp hết hạn",
        "EXPIRED_PACKAGE": "Gói hết hạn",
        "PACKAGE_EXPIRED": "Gói hết hạn",
        "LOW_ATTENDANCE": "Ít đến phòng",
        "NO_CHECKIN": "Lâu không check-in",
        "REJECTED_CHECKIN": "Check-in lỗi",
        "ENTITLEMENT_WARNING": "Quyền lợi sắp hết",
        "ENTITLEMENT_EXHAUSTED": "Hết quyền lợi",
        "CHURN_RISK": "Nguy cơ rời bỏ",
        "OTHER": "Khác",
    }.get(reason, reason or "Khác")


def _audit_severity(log: AuditLog) -> str:
    metadata = log.metadata or {}
    raw = str(metadata.get("severity") or "").upper()
    if raw in {"INFO", "WARNING", "HIGH", "CRITICAL"}:
        return raw
    if log.action in {AuditLog.Action.DELETE, "REFUND", "VOID"}:
        return "HIGH"
    if log.action in {AuditLog.Action.RECORD_PAYMENT, AuditLog.Action.SALE_PACKAGE, AuditLog.Action.SHIFT}:
        return "WARNING"
    return "INFO"


def _audit_module(object_type: str, action: str) -> str:
    joined = f"{object_type} {action}".lower()
    if "invoice" in joined or "payment" in joined or "sale" in joined:
        return "Thanh toán"
    if "entitlement" in joined or "ledger" in joined:
        return "Quyền lợi"
    if "attendance" in joined or "check" in joined or "qr" in joined:
        return "Check-in"
    if "care" in joined:
        return "Chăm sóc"
    if "shift" in joined:
        return "Đối soát ca"
    if "staff" in joined or "user" in joined or "auth" in joined:
        return "Nhân sự & tài khoản"
    if "booking" in joined or "class" in joined:
        return "Lịch tập"
    return "Hệ thống"



def _audit_object_type_label(value: str) -> str:
    raw = str(value or "").lower()
    if "invoice" in raw:
        return "Hóa đơn"
    if "payment" in raw:
        return "Khoản thu"
    if "member" in raw:
        return "Hội viên"
    if "care" in raw:
        return "Phiếu chăm sóc"
    if "shift" in raw:
        return "Ca làm việc"
    if "attendance" in raw or "check" in raw:
        return "Lượt check-in"
    if "entitlement" in raw or "ledger" in raw:
        return "Quyền lợi"
    if "booking" in raw or "class" in raw:
        return "Lịch tập"
    if "staff" in raw or "user" in raw:
        return "Nhân sự / tài khoản"
    return value or "Dữ liệu hệ thống"


def _audit_result_label(value: str) -> str:
    raw = str(value or "SUCCESS").upper()
    return {
        "SUCCESS": "Thành công",
        "FAILED": "Thất bại",
        "REJECTED": "Từ chối",
        "PENDING": "Chờ xử lý",
    }.get(raw, value or "Thành công")


def _human_key(key: str) -> str:
    return {
        "member_name": "Hội viên",
        "member_code": "Mã hội viên",
        "invoice_code": "Mã hóa đơn",
        "payment_code": "Mã khoản thu",
        "amount": "Số tiền",
        "total_amount": "Tổng tiền",
        "paid_amount": "Đã thu",
        "balance_amount": "Còn nợ",
        "method": "Phương thức",
        "status": "Trạng thái",
        "reason": "Lý do",
        "note": "Ghi chú",
        "message": "Ghi chú",
        "object_name": "Đối tượng",
        "action_label": "Thao tác",
        "result": "Kết quả",
        "severity": "Mức độ",
        "entitlement_count": "Số quyền lợi đã cấp",
        "member_package_ids": "Gói đã kích hoạt",
        "shift_code": "Mã ca",
        "variance_amount": "Chênh lệch",
        "expected_cash_amount": "Tiền mặt dự kiến",
        "counted_cash_amount": "Tiền mặt thực đếm",
        "created_by": "Người tạo",
        "updated_by": "Người cập nhật",
        "due_at": "Hạn xử lý",
        "assigned_to": "Người phụ trách",
        "plan_name": "Gói/Dịch vụ",
        "plan_kind": "Loại gói",
        "ip": "Địa chỉ truy cập",
    }.get(key, key.replace("_", " ").strip().capitalize())


def _human_value(value, key: str = ""):
    if value is None or value == "":
        return "—"
    if isinstance(value, Decimal):
        return f"{int(value):,} đ".replace(",", ".")
    if isinstance(value, (int, float)):
        money_keys = {"amount", "price", "cash", "revenue", "debt", "total", "paid", "balance", "variance"}
        if any(part in str(key).lower() for part in money_keys):
            return f"{int(value):,} đ".replace(",", ".")
        return str(value)
    if isinstance(value, bool):
        return "Có" if value else "Không"
    if isinstance(value, (list, tuple)):
        return ", ".join(_human_value(v) for v in value[:4]) + ("..." if len(value) > 4 else "")
    if isinstance(value, dict):
        return "; ".join(f"{_human_key(k)}: {_human_value(v, k)}" for k, v in list(value.items())[:4])
    text = str(value)
    return {
        "SUCCESS": "Thành công",
        "FAILED": "Thất bại",
        "PAID": "Đã thanh toán",
        "UNPAID": "Chưa thanh toán",
        "PARTIAL": "Thanh toán một phần",
        "CASH": "Tiền mặt",
        "CARD": "Thẻ",
        "TRANSFER": "Chuyển khoản",
        "ACTIVE": "Đang hoạt động",
        "INACTIVE": "Ngưng hoạt động",
    }.get(text, text)


def _audit_summary_items(data: dict):
    if not isinstance(data, dict) or not data:
        return []
    items = []
    for key, value in data.items():
        if key in {"raw", "debug", "trace", "request"}:
            continue
        items.append({"label": _human_key(key), "value": _human_value(value, key)})
    return items[:8]


def _audit_change_summary(before: dict, after: dict):
    before = before or {}
    after = after or {}
    keys = sorted(set(before.keys()) | set(after.keys()))
    rows = []
    for key in keys:
        old = before.get(key)
        new = after.get(key)
        if old == new:
            continue
        rows.append({"label": _human_key(key), "before": _human_value(old, key), "after": _human_value(new, key)})
    return rows[:10]

def _audit_row(log: AuditLog):
    metadata = log.metadata or {}
    before_data = log.before_data or {}
    after_data = log.after_data or {}
    actor = log.actor
    module = _audit_module(log.object_type, log.action)
    severity = _audit_severity(log)
    result = metadata.get("result") or "SUCCESS"
    change_summary = _audit_change_summary(before_data, after_data)
    metadata_summary = _audit_summary_items(metadata)
    object_name = metadata.get("object_name") or metadata.get("member_name") or log.object_id or "—"
    action_label = metadata.get("action_label") or _audit_action_label(log.action)
    return {
        "id": f"AUD-{log.id:06d}",
        "pk": log.id,
        "timestamp": _iso_dt(log.timestamp),
        "time_label": timezone.localtime(log.timestamp).strftime("%d/%m %H:%M") if log.timestamp else "—",
        "actor_name": _actor_name(actor),
        "actor_role": _actor_role(actor),
        "actor_role_label": _actor_role(actor),
        "action": log.action,
        "action_label": action_label,
        "module": module,
        "object_type": log.object_type,
        "object_type_label": _audit_object_type_label(log.object_type),
        "object_id": log.object_id,
        "object_name": object_name,
        "severity": severity,
        "result": result,
        "result_label": _audit_result_label(result),
        "before_data": before_data,
        "after_data": after_data,
        "metadata": metadata,
        "change_summary": change_summary,
        "metadata_summary": metadata_summary,
        "before_summary": _audit_summary_items(before_data),
        "after_summary": _audit_summary_items(after_data),
        "note": metadata.get("note") or metadata.get("message") or "",
        "ip": metadata.get("ip") or "—",
        "client_summary": f"{_actor_name(actor)} đã thực hiện '{action_label}' ở khu vực {module} cho {object_name}.",
    }


def _audit_action_label(action: str) -> str:
    return {
        "CREATE": "Tạo mới",
        "UPDATE": "Cập nhật",
        "DELETE": "Xóa",
        "SALE_PACKAGE": "Bán gói",
        "RECORD_PAYMENT": "Ghi nhận thanh toán",
        "CHECK_IN": "Check-in",
        "BOOKING": "Lịch tập",
        "SHIFT": "Ca / đối soát",
        "CARE": "Chăm sóc",
        "SYSTEM": "Hệ thống",
    }.get(action, action)


class ManagerDashboardView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        today = timezone.localdate()
        month_start_date = date(today.year, today.month, 1)
        month_start_dt = timezone.make_aware(datetime.combine(month_start_date, time.min), timezone.get_current_timezone())
        tomorrow_dt = timezone.make_aware(datetime.combine(today + timedelta(days=1), time.min), timezone.get_current_timezone())
        today_start_dt = timezone.make_aware(datetime.combine(today, time.min), timezone.get_current_timezone())

        payments_month = Payment.objects.filter(status=Payment.Status.PAID, paid_at__gte=month_start_dt)
        payments_today = Payment.objects.filter(status=Payment.Status.PAID, paid_at__gte=today_start_dt, paid_at__lt=tomorrow_dt)
        active_members = Member.objects.filter(status=Member.Status.ACTIVE).count()
        checkins_today = AttendanceLog.objects.filter(status="VALID", check_in_time__gte=today_start_dt, check_in_time__lt=tomorrow_dt).count()
        rejected_today = AttendanceLog.objects.filter(status="REJECTED", check_in_time__gte=today_start_dt, check_in_time__lt=tomorrow_dt).count()
        open_debt = Invoice.objects.filter(Q(status__in=[Invoice.Status.UNPAID, Invoice.Status.PARTIAL]) | Q(balance_amount__gt=0)).aggregate(total=Sum("balance_amount"))["total"] or 0
        pending_shift_approvals = ShiftClose.objects.filter(status=ShiftClose.Status.PENDING_APPROVAL).count()
        open_care = CareTicket.objects.filter(status__in=CareTicket.OPEN_STATUSES).count()
        overdue_care = CareTicket.objects.filter(Q(status=CareTicket.Status.OVERDUE) | Q(due_at__lt=timezone.now(), status__in=CareTicket.OPEN_STATUSES)).count()
        entitlement_alerts = Entitlement.objects.filter(status="ACTIVE").filter(Q(remaining_qty__lte=2) | Q(expiry_date__lte=today + timedelta(days=7))).count()
        pt_today = PTSessionBooking.objects.filter(start_time__gte=today_start_dt, start_time__lt=tomorrow_dt).count()
        classes_today = GroupClassSession.objects.filter(start_time__gte=today_start_dt, start_time__lt=tomorrow_dt).count()

        care_by_reason = list(
            CareTicket.objects.filter(status__in=CareTicket.OPEN_STATUSES)
            .values("reason")
            .annotate(count=Count("id"))
            .order_by("-count")[:5]
        )

        debt_rows = []
        invoices = (
            Invoice.objects.filter(Q(status__in=[Invoice.Status.UNPAID, Invoice.Status.PARTIAL]) | Q(balance_amount__gt=0))
            .select_related("member")
            .order_by("-balance_amount", "due_date")[:8]
        )
        for invoice in invoices:
            debt_amount = invoice.balance_amount or (invoice.total_amount - invoice.paid_amount)
            debt_rows.append({
                "invoice_id": invoice.id,
                "invoice_code": invoice.invoice_code or f"INV-{invoice.id:06d}",
                "member_name": _member_name(invoice.member),
                "member_code": invoice.member.member_code,
                "amount": _money(debt_amount),
                "due_date": _iso_date(invoice.due_date),
                "status": invoice.status,
            })

        approval_items = []
        for close in ShiftClose.objects.select_related("shift", "closed_by").filter(status=ShiftClose.Status.PENDING_APPROVAL).order_by("-created_at")[:5]:
            approval_items.append({
                "type": "Đối soát ca",
                "title": close.shift.name if close.shift_id else f"Ca #{close.id}",
                "owner": _actor_name(close.closed_by),
                "amount": _money(close.variance_amount),
                "status": _shift_close_status(close.status),
                "created_at": _iso_dt(close.created_at),
            })
        for ticket in CareTicket.objects.select_related("member", "assigned_to").filter(status__in=CareTicket.OPEN_STATUSES).order_by("due_at", "-risk_score")[:5]:
            approval_items.append({
                "type": "Care",
                "title": f"{ticket.ticket_code} — {_care_reason_label(ticket.reason)}",
                "owner": _actor_name(ticket.assigned_to) if ticket.assigned_to_id else "Chưa phân công",
                "amount": ticket.risk_score,
                "status": _care_status_label(ticket.status),
                "created_at": _iso_dt(ticket.created_at),
            })

        attention_members = []
        for ticket in CareTicket.objects.select_related("member", "assigned_to").filter(status__in=CareTicket.OPEN_STATUSES).order_by("-risk_score", "due_at")[:8]:
            attention_members.append({
                "member_name": _member_name(ticket.member),
                "member_code": ticket.member.member_code,
                "phone": ticket.member.phone,
                "reason": _care_reason_label(ticket.reason),
                "risk_level": ticket.risk_level,
                "risk_score": ticket.risk_score,
                "status": _care_status_label(ticket.status),
                "assigned_to": _actor_name(ticket.assigned_to) if ticket.assigned_to_id else "Chưa phân công",
                "due_at": _iso_dt(ticket.due_at),
            })

        recent_activities = []
        for log in AuditLog.objects.select_related("actor").order_by("-timestamp")[:10]:
            recent_activities.append(_audit_row(log))
        if not recent_activities:
            for p in Payment.objects.select_related("invoice__member", "collected_by").order_by("-paid_at")[:5]:
                recent_activities.append({
                    "id": f"PAY-{p.id}",
                    "time_label": timezone.localtime(p.paid_at).strftime("%d/%m %H:%M"),
                    "actor_name": _actor_name(p.collected_by),
                    "action_label": "Ghi nhận thanh toán",
                    "module": "Thanh toán",
                    "object_name": _member_name(p.invoice.member),
                    "severity": "INFO",
                })

        schedule_today = {
            "pt_bookings": pt_today,
            "class_sessions": classes_today,
            "class_bookings": ClassBooking.objects.filter(created_at__gte=today_start_dt, created_at__lt=tomorrow_dt).count(),
        }

        return Response({
            "kpis": {
                "revenue_today": _money(payments_today.aggregate(total=Sum("amount"))["total"]),
                "revenue_month": _money(payments_month.aggregate(total=Sum("amount"))["total"]),
                "active_members": active_members,
                "new_members_month": Member.objects.filter(created_at__gte=month_start_dt).count(),
                "checkins_today": checkins_today,
                "rejected_checkins_today": rejected_today,
                "open_debt_amount": _money(open_debt),
                "pending_shift_approvals": pending_shift_approvals,
                "open_care_tickets": open_care,
                "overdue_care_tickets": overdue_care,
                "entitlement_alerts": entitlement_alerts,
                "pt_bookings_today": pt_today,
                "class_sessions_today": classes_today,
            },
            "approval_items": approval_items,
            "attention_members": attention_members,
            "debt_members": debt_rows,
            "care_reason_breakdown": [{"reason": row["reason"], "label": _care_reason_label(row["reason"]), "count": row["count"]} for row in care_by_reason],
            "recent_activities": recent_activities,
            "schedule_today": schedule_today,
            "module_status": {
                "members": "api_backed",
                "payments": "api_backed",
                "attendance": "api_backed",
                "care": "api_backed",
                "entitlements": "api_backed",
                "schedule": "api_backed",
                "staff": "api_backed",
                "shift_reconciliation": "api_backed",
                "reports": "api_backed",
                "audit_log": "api_backed",
            },
        })


class ManagerReportsSummaryView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        period = (request.query_params.get("period") or "THIS_MONTH").upper()
        start, end, start_dt, end_dt, _now = _date_range_from_period(period)
        days = _days_between(start, end)

        payments = Payment.objects.filter(status=Payment.Status.PAID, paid_at__gte=start_dt, paid_at__lte=end_dt)
        revenue_total = _money(payments.aggregate(total=Sum("amount"))["total"])
        invoices = Invoice.objects.filter(created_at__gte=start_dt, created_at__lte=end_dt)
        paid_invoice_count = invoices.filter(status=Invoice.Status.PAID).count()
        open_debt = _money(Invoice.objects.filter(Q(status__in=[Invoice.Status.UNPAID, Invoice.Status.PARTIAL]) | Q(balance_amount__gt=0)).aggregate(total=Sum("balance_amount"))["total"])

        payment_by_date = defaultdict(int)
        for p in payments.only("amount", "paid_at"):
            payment_by_date[timezone.localdate(p.paid_at)] += _money(p.amount)
        revenue_series = [{"date": d.isoformat(), "value": payment_by_date.get(d, 0)} for d in days]

        checkins = AttendanceLog.objects.filter(check_in_time__gte=start_dt, check_in_time__lte=end_dt)
        checkin_by_date = defaultdict(int)
        rejected_by_date = defaultdict(int)
        checkin_by_hour = Counter()
        for item in checkins.only("status", "check_in_time"):
            local_dt = timezone.localtime(item.check_in_time)
            if item.status == "VALID":
                checkin_by_date[local_dt.date()] += 1
                checkin_by_hour[local_dt.hour] += 1
            else:
                rejected_by_date[local_dt.date()] += 1
        attendance_series = [{"date": d.isoformat(), "valid": checkin_by_date.get(d, 0), "rejected": rejected_by_date.get(d, 0)} for d in days]
        checkin_hour_series = [{"hour": f"{h:02d}:00", "count": checkin_by_hour.get(h, 0)} for h in range(6, 23)]

        care_qs = CareTicket.objects.filter(created_at__gte=start_dt, created_at__lte=end_dt)
        care_success = care_qs.filter(status=CareTicket.Status.SUCCESSFUL).count()
        care_failed = care_qs.filter(status=CareTicket.Status.FAILED).count()
        care_open = CareTicket.objects.filter(status__in=CareTicket.OPEN_STATUSES).count()
        care_by_reason = list(care_qs.values("reason").annotate(count=Count("id")).order_by("-count")[:8])

        pt_qs = PTSessionBooking.objects.filter(start_time__gte=start_dt, start_time__lte=end_dt)
        class_sessions = GroupClassSession.objects.filter(start_time__gte=start_dt, start_time__lte=end_dt).prefetch_related("class_bookings")
        class_fill_rates = []
        for session in class_sessions[:200]:
            booked = session.class_bookings.filter(status__in=[ClassBookingStatus.BOOKED, ClassBookingStatus.CHECKED_IN]).count()
            class_fill_rates.append((booked / session.capacity * 100) if session.capacity else 0)
        avg_fill = round(sum(class_fill_rates) / len(class_fill_rates), 1) if class_fill_rates else 0

        plan_revenue = []
        items = InvoiceItem.objects.filter(invoice__payments__paid_at__gte=start_dt, invoice__payments__paid_at__lte=end_dt, invoice__payments__status=Payment.Status.PAID).select_related("plan")
        by_kind = defaultdict(int)
        for item in items:
            kind = item.plan.plan_kind if item.plan_id else item.item_type
            by_kind[kind] += _money(item.line_total)
        label_map = {
            Plan.PlanKind.MEMBERSHIP: "Gói hội viên",
            Plan.PlanKind.PT_PACKAGE: "Gói PT",
            Plan.PlanKind.GROUP_CLASS_PACKAGE: "Gói lớp nhóm",
            Plan.PlanKind.ADDON: "Dịch vụ bổ sung",
        }
        for kind, value in sorted(by_kind.items(), key=lambda kv: kv[1], reverse=True):
            plan_revenue.append({"kind": kind, "label": label_map.get(kind, kind), "value": value})

        top_staff = []
        for row in payments.values("collected_by__username", "collected_by__first_name", "collected_by__last_name").annotate(total=Sum("amount"), count=Count("id")).order_by("-total")[:8]:
            name = " ".join([row.get("collected_by__first_name") or "", row.get("collected_by__last_name") or ""]).strip() or row.get("collected_by__username") or "Hệ thống"
            top_staff.append({"name": name, "count": row["count"], "revenue": _money(row["total"])})

        return Response({
            "period": period,
            "date_from": start.isoformat(),
            "date_to": end.isoformat(),
            "kpis": {
                "revenue_total": revenue_total,
                "paid_invoice_count": paid_invoice_count,
                "average_invoice_value": round(revenue_total / paid_invoice_count) if paid_invoice_count else 0,
                "open_debt_amount": open_debt,
                "new_members": Member.objects.filter(created_at__gte=start_dt, created_at__lte=end_dt).count(),
                "active_members": Member.objects.filter(status=Member.Status.ACTIVE).count(),
                "valid_checkins": sum(checkin_by_date.values()),
                "rejected_checkins": sum(rejected_by_date.values()),
                "pt_sessions": pt_qs.count(),
                "pt_completed": pt_qs.filter(status=PTBookingStatus.COMPLETED).count(),
                "pt_no_show": pt_qs.filter(status=PTBookingStatus.NO_SHOW).count(),
                "class_sessions": class_sessions.count(),
                "class_average_fill_rate": avg_fill,
                "care_open": care_open,
                "care_success": care_success,
                "care_failed": care_failed,
                "care_success_rate": round((care_success / (care_success + care_failed) * 100), 1) if care_success + care_failed else 0,
            },
            "revenue_series": revenue_series,
            "attendance_series": attendance_series,
            "checkin_by_hour": checkin_hour_series,
            "plan_revenue": plan_revenue,
            "care_reason_breakdown": [{"reason": row["reason"], "label": _care_reason_label(row["reason"]), "count": row["count"]} for row in care_by_reason],
            "top_staff_revenue": top_staff,
            "schedule_status": {
                "pt": {"total": pt_qs.count(), "completed": pt_qs.filter(status=PTBookingStatus.COMPLETED).count(), "cancelled": pt_qs.filter(status=PTBookingStatus.CANCELLED).count(), "no_show": pt_qs.filter(status=PTBookingStatus.NO_SHOW).count()},
                "classes": {"sessions": class_sessions.count(), "bookings": ClassBooking.objects.filter(session__start_time__gte=start_dt, session__start_time__lte=end_dt).count(), "average_fill_rate": avg_fill},
            },
        })


class ManagerAuditLogListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        action = (request.query_params.get("action") or "").strip()
        object_type = (request.query_params.get("object_type") or "").strip()
        module = (request.query_params.get("module") or "").strip()
        severity = (request.query_params.get("severity") or "").strip().upper()
        page = max(int(request.query_params.get("page") or 1), 1)
        page_size = min(max(int(request.query_params.get("page_size") or 25), 5), 80)

        qs = AuditLog.objects.select_related("actor").order_by("-timestamp", "-id")
        if q:
            qs = qs.filter(
                Q(object_type__icontains=q)
                | Q(object_id__icontains=q)
                | Q(action__icontains=q)
                | Q(actor__username__icontains=q)
                | Q(metadata__icontains=q)
            )
        if action:
            qs = qs.filter(action=action)
        if object_type:
            qs = qs.filter(object_type__icontains=object_type)

        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        if date_from:
            try:
                start = datetime.strptime(date_from, "%Y-%m-%d").date()
                qs = qs.filter(timestamp__gte=timezone.make_aware(datetime.combine(start, time.min), timezone.get_current_timezone()))
            except ValueError:
                pass
        if date_to:
            try:
                end = datetime.strptime(date_to, "%Y-%m-%d").date()
                qs = qs.filter(timestamp__lte=timezone.make_aware(datetime.combine(end, time.max), timezone.get_current_timezone()))
            except ValueError:
                pass

        # Severity and module are derived values, so materialize a safe window after DB filters.
        materialized_limit = 1200
        all_rows = [_audit_row(log) for log in qs[:materialized_limit]]
        if severity:
            all_rows = [row for row in all_rows if row["severity"] == severity]
        if module:
            all_rows = [row for row in all_rows if row["module"] == module]

        filtered_count = len(all_rows)
        start_idx = (page - 1) * page_size
        rows = all_rows[start_idx:start_idx + page_size]

        module_counts = Counter(row["module"] for row in all_rows)
        severity_counts = Counter(row["severity"] for row in all_rows)
        action_counts = Counter(row["action"] for row in all_rows)
        today = timezone.localdate()
        today_start = timezone.make_aware(datetime.combine(today, time.min), timezone.get_current_timezone())

        return Response({
            "summary": {
                "total": AuditLog.objects.count(),
                "today": AuditLog.objects.filter(timestamp__gte=today_start).count(),
                "filtered": filtered_count,
                "high_or_critical": sum(count for key, count in severity_counts.items() if key in {"HIGH", "CRITICAL"}),
            },
            "count": filtered_count,
            "page": page,
            "page_size": page_size,
            "results": rows,
            "module_stats": [{"module": module_name, "count": count} for module_name, count in module_counts.most_common()],
            "severity_stats": [{"severity": sev, "count": count} for sev, count in severity_counts.most_common()],
            "action_stats": [{"action": act, "label": _audit_action_label(act), "count": count} for act, count in action_counts.most_common()],
            "filters": {
                "actions": [{"value": val, "label": label} for val, label in AuditLog.Action.choices],
                "modules": [{"value": module_name, "label": module_name} for module_name, _count in module_counts.most_common()],
            },
        })
