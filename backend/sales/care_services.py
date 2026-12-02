from __future__ import annotations

from datetime import datetime, time, timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Max, Q
from django.utils import timezone

from attendance.models import AttendanceLog, AttendanceStatus
from entitlements.models import Entitlement, EntitlementStatus, EntitlementType
from sales.services import calculate_member_debt

from .models import CareTicket, CareTicketLog, ChurnRiskSnapshot, Member, MemberPackage, MembershipFreezeRequest, Plan, StaffProfile

RISK_RULES = {
    "no_checkin_7d": 15,
    "no_checkin_14d": 30,
    "no_checkin_30d": 45,
    "has_debt": 25,
    "package_expiring_7d": 25,
    "package_expired": 40,
    "rejected_checkin_30d": 15,
    "rejected_checkin_30d_many": 25,
    "freeze_active": 10,
    "open_failed_ticket": 10,
}
OPEN_STATUSES = [CareTicket.Status.NEW, CareTicket.Status.IN_PROGRESS, CareTicket.Status.OVERDUE]
CLOSED_STATUSES = [CareTicket.Status.SUCCESSFUL, CareTicket.Status.FAILED, CareTicket.Status.CLOSED]
RECENT_CLOSED_TICKET_COOLDOWN_DAYS = 14

RISK_LABELS = {"LOW": "Thấp", "MEDIUM": "Trung bình", "HIGH": "Cao", "CRITICAL": "Nghiêm trọng"}
REASON_LABELS = {
    "CHURN_RISK": "Rủi ro rời bỏ",
    "LOW_ATTENDANCE": "Ít đến phòng",
    "NO_CHECKIN": "Ít đến phòng",
    "DEBT": "Công nợ",
    "EXPIRING_PACKAGE": "Gói sắp hết hạn",
    "EXPIRED_PACKAGE": "Gói đã hết hạn",
    "PACKAGE_EXPIRING": "Gói sắp hết hạn",
    "PACKAGE_EXPIRED": "Gói đã hết hạn",
    "FREEZE": "Đang bảo lưu",
    "REJECTED_CHECKIN": "Check-in bị từ chối",
    "ENTITLEMENT_WARNING": "Quyền lợi sắp hết",
    "ENTITLEMENT_EXHAUSTED": "Hết quyền lợi",
    "OTHER": "Khác",
}
STATUS_LABELS = {"NEW": "Mới", "IN_PROGRESS": "Đang xử lý", "OVERDUE": "Quá hạn", "SUCCESSFUL": "Thành công", "FAILED": "Thất bại", "CLOSED": "Đã đóng"}
PRIORITY_LABELS = {"LOW": "Thấp", "MEDIUM": "Trung bình", "HIGH": "Cao", "URGENT": "Gấp"}
ACTION_LABELS = {
    "CREATED": "Tạo phiếu",
    "ASSIGNED": "Phân công phụ trách",
    "STATUS_CHANGED": "Cập nhật trạng thái",
    "CONTACTED": "Ghi nhận liên hệ",
    "NOTE_ADDED": "Thêm ghi chú",
    "SUCCESS": "Giữ chân thành công",
    "FAILED": "Chăm sóc thất bại",
    "AUTO_OVERDUE": "Tự động chuyển quá hạn",
    "UPDATED": "Cập nhật phiếu",
    "CLOSED_SUCCESS": "Giữ chân thành công",
    "CLOSED_FAILED": "Chăm sóc thất bại",
}
CONTACT_LABELS = {"CALL": "Gọi điện", "ZALO": "Ghi nhận Zalo thủ công", "SMS": "Ghi nhận SMS thủ công", "IN_PERSON": "Trao đổi trực tiếp", "NOTE": "Ghi chú"}


def _start_of_day(value):
    if not value:
        return None
    if isinstance(value, datetime):
        return value
    return timezone.make_aware(datetime.combine(value, time.min))


def get_risk_level(score: int) -> str:
    if score >= 80:
        return CareTicket.RiskLevel.CRITICAL
    if score >= 60:
        return CareTicket.RiskLevel.HIGH
    if score >= 40:
        return CareTicket.RiskLevel.MEDIUM
    return CareTicket.RiskLevel.LOW


def _current_package(member: Member):
    today = timezone.localdate()
    return (
        MemberPackage.objects.filter(member=member, plan__plan_kind=Plan.PlanKind.MEMBERSHIP)
        .filter(Q(status=MemberPackage.Status.ACTIVE) | Q(end_date__gte=today))
        .select_related("plan")
        .order_by("-end_date", "-id")
        .first()
    )


def _latest_attendance(member: Member):
    return AttendanceLog.objects.filter(member_code=member.member_code).order_by("-check_in_time", "-id").first()


def calculate_member_churn_signals(member: Member) -> dict:
    now = timezone.now()
    today = timezone.localdate()
    last_valid = AttendanceLog.objects.filter(member_code=member.member_code, status=AttendanceStatus.VALID).order_by("-check_in_time", "-id").first()
    days_since = (today - last_valid.check_in_time.date()).days if last_valid else None
    since_30 = now - timedelta(days=30)
    rejected_qs = AttendanceLog.objects.filter(member_code=member.member_code, status=AttendanceStatus.REJECTED, check_in_time__gte=since_30)
    debt = calculate_member_debt(member)
    package = _current_package(member)
    expiring_days = (package.end_date - today).days if package else None
    active_freeze = MembershipFreezeRequest.objects.filter(member=member, status__in=[MembershipFreezeRequest.Status.ACTIVE, MembershipFreezeRequest.Status.APPROVED], start_date__lte=today, end_date__gte=today).exists()
    pending_freeze = MembershipFreezeRequest.objects.filter(member=member, status=MembershipFreezeRequest.Status.PENDING).exists()
    pt_entitlements = Entitlement.objects.filter(member_code=member.member_code, entitlement_type=EntitlementType.PT_SESSION, status=EntitlementStatus.ACTIVE)
    class_entitlements = Entitlement.objects.filter(member_code=member.member_code, entitlement_type=EntitlementType.GROUP_CLASS, status=EntitlementStatus.ACTIVE)
    gym_access_active = Entitlement.objects.filter(member_code=member.member_code, entitlement_type=EntitlementType.GYM_ACCESS, status=EntitlementStatus.ACTIVE, expiry_date__gte=today).exists()
    failed_recent = CareTicket.objects.filter(member=member, status=CareTicket.Status.FAILED, updated_at__gte=now - timedelta(days=90)).exists()
    open_ticket_count = CareTicket.objects.filter(member=member, status__in=OPEN_STATUSES).count()
    last_contact = CareTicket.objects.filter(member=member, last_contacted_at__isnull=False).aggregate(last=Max("last_contacted_at"))["last"]
    signals = {
        "days_since_last_checkin": days_since,
        "last_checkin_at": last_valid.check_in_time.isoformat() if last_valid else None,
        "has_debt": debt > 0,
        "debt_amount": int(debt),
        "package_expiring_days": expiring_days,
        "package_name": package.plan.name if package else None,
        "package_end_date": package.end_date.isoformat() if package else None,
        "package_status": package.status if package else None,
        "rejected_checkins_30d": rejected_qs.count(),
        "recent_rejected_reasons": list(rejected_qs.exclude(reject_reason_label="").values_list("reject_reason_label", flat=True)[:5]),
        "active_freeze": active_freeze,
        "pending_freeze": pending_freeze,
        "remaining_pt_sessions": sum(e.remaining_qty for e in pt_entitlements),
        "remaining_group_classes": sum(e.remaining_qty for e in class_entitlements),
        "gym_access_active": gym_access_active,
        "open_ticket_count": open_ticket_count,
        "recent_failed_ticket": failed_recent,
        "last_contacted_at": last_contact.isoformat() if last_contact else None,
    }
    return signals


def calculate_risk_score(signals: dict) -> int:
    score = 0
    days = signals.get("days_since_last_checkin")
    # A member who has never checked in should not automatically be treated as churn.
    # New-member onboarding can create a separate ticket, but churn/no-checkin signals
    # only apply after at least one valid check-in exists.
    if days is None:
        pass
    elif days >= 30:
        score += RISK_RULES["no_checkin_30d"]
    elif days >= 14:
        score += RISK_RULES["no_checkin_14d"]
    elif days >= 7:
        score += RISK_RULES["no_checkin_7d"]
    if signals.get("has_debt"):
        score += RISK_RULES["has_debt"]
    expiring_days = signals.get("package_expiring_days")
    if expiring_days is not None:
        if expiring_days < 0:
            score += RISK_RULES["package_expired"]
        elif expiring_days <= 7:
            score += RISK_RULES["package_expiring_7d"]
    rejected_count = signals.get("rejected_checkins_30d", 0)
    if rejected_count >= 3:
        score += RISK_RULES["rejected_checkin_30d_many"]
    elif rejected_count > 0:
        score += RISK_RULES["rejected_checkin_30d"]
    if signals.get("active_freeze"):
        score += RISK_RULES["freeze_active"]
    if signals.get("recent_failed_ticket"):
        score += RISK_RULES["open_failed_ticket"]
    return min(score, 100)


def dominant_reason(signals: dict) -> str:
    expiring_days = signals.get("package_expiring_days")
    if signals.get("has_debt"):
        return CareTicket.Reason.DEBT
    if expiring_days is not None and expiring_days < 0:
        return CareTicket.Reason.PACKAGE_EXPIRED
    if expiring_days is not None and expiring_days <= 7:
        return CareTicket.Reason.PACKAGE_EXPIRING
    days = signals.get("days_since_last_checkin")
    if days is not None and days >= 7:
        return CareTicket.Reason.NO_CHECKIN
    if signals.get("rejected_checkins_30d", 0) > 0:
        return CareTicket.Reason.REJECTED_CHECKIN
    if signals.get("remaining_pt_sessions") == 0 or signals.get("remaining_group_classes") == 0:
        return CareTicket.Reason.ENTITLEMENT_EXHAUSTED
    if signals.get("active_freeze") or signals.get("pending_freeze"):
        return CareTicket.Reason.FREEZE
    return CareTicket.Reason.OTHER


def create_risk_snapshot(member: Member, generated_by=ChurnRiskSnapshot.GeneratedBy.AUTO_RULE) -> ChurnRiskSnapshot:
    signals = calculate_member_churn_signals(member)
    score = calculate_risk_score(signals)
    return ChurnRiskSnapshot.objects.create(member=member, risk_score=score, risk_level=get_risk_level(score), signals=signals, generated_by=generated_by)


def _ticket_code() -> str:
    next_id = (CareTicket.objects.order_by("-id").values_list("id", flat=True).first() or 0) + 1
    return f"CT-{next_id:04d}"


def _resolve_due_at(value):
    if not value:
        return timezone.now() + timedelta(days=1)
    if isinstance(value, datetime):
        return value if timezone.is_aware(value) else timezone.make_aware(value)
    try:
        dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return dt if timezone.is_aware(dt) else timezone.make_aware(dt)
    except ValueError:
        return timezone.now() + timedelta(days=1)


def validate_assignee(user):
    if user is None:
        return None
    if StaffProfile.objects.filter(user=user, status=StaffProfile.Status.ACTIVE).exists():
        return user
    raise ValueError("Nhân viên phụ trách không hợp lệ hoặc không còn hoạt động.")


def default_assignee():
    staff = StaffProfile.objects.filter(status=StaffProfile.Status.ACTIVE, role__in=[StaffProfile.Role.RECEPTIONIST, StaffProfile.Role.MANAGER]).select_related("user").order_by("role", "id").first()
    return staff.user if staff else None


@transaction.atomic
def create_care_ticket(member: Member, reason: str, assigned_to=None, created_by=None, source=CareTicket.CreatedFrom.MANUAL, note: str = "", due_at=None, risk_score: int | None = None, risk_level: str | None = None, priority: str = CareTicket.Priority.MEDIUM) -> CareTicket:
    reason = reason or CareTicket.Reason.OTHER
    reason_aliases = {"LOW_ATTENDANCE": CareTicket.Reason.NO_CHECKIN, "EXPIRING_PACKAGE": CareTicket.Reason.PACKAGE_EXPIRING, "EXPIRED_PACKAGE": CareTicket.Reason.PACKAGE_EXPIRED}
    reason = reason_aliases.get(reason, reason)
    duplicate = CareTicket.objects.select_for_update().filter(member=member, reason=reason, status__in=OPEN_STATUSES).exists()
    if duplicate:
        raise ValueError("Đã có phiếu mở cùng lý do cho hội viên này.")
    signals = calculate_member_churn_signals(member)
    score = risk_score if risk_score is not None else calculate_risk_score(signals)
    level = risk_level or get_risk_level(score)
    assigned_to = validate_assignee(assigned_to) if assigned_to else None
    due = _resolve_due_at(due_at)
    ticket = CareTicket.objects.create(
        member=member,
        ticket_code=_ticket_code(),
        assigned_to=assigned_to,
        created_by=created_by if getattr(created_by, "is_authenticated", False) else None,
        reason=reason,
        reason_label=REASON_LABELS.get(reason, "Khác"),
        risk_score=score,
        risk_level=level,
        status=CareTicket.Status.NEW,
        priority=priority or CareTicket.Priority.MEDIUM,
        source=source,
        created_from=source,
        due_at=due,
        due_date=due.date() if due else None,
        note=note or "",
        result_note=note or "",
    )
    CareTicketLog.objects.create(ticket=ticket, actor=created_by if getattr(created_by, "is_authenticated", False) else None, action=CareTicketLog.Action.CREATED, new_status=ticket.status, note=note or "")
    return ticket


def _log(ticket, actor, action, note="", old_status="", new_status="", contact_method=None):
    return CareTicketLog.objects.create(ticket=ticket, actor=actor if getattr(actor, "is_authenticated", False) else None, action=action, old_status=old_status or "", new_status=new_status or "", contact_method=contact_method, note=note or "")


@transaction.atomic
def assign_care_ticket(ticket: CareTicket, assigned_to, actor=None) -> CareTicket:
    ticket.assigned_to = validate_assignee(assigned_to)
    ticket.save(update_fields=["assigned_to", "updated_at"])
    _log(ticket, actor, CareTicketLog.Action.ASSIGNED, new_status=ticket.status)
    return ticket


@transaction.atomic
def update_care_ticket_status(ticket: CareTicket, status: str, actor=None, note: str = "", **fields) -> CareTicket:
    old = ticket.status
    for attr in ["priority", "risk_level"]:
        if fields.get(attr):
            setattr(ticket, attr, fields[attr])
    if fields.get("due_at"):
        ticket.due_at = _resolve_due_at(fields["due_at"])
        ticket.due_date = ticket.due_at.date() if ticket.due_at else None
    if "assigned_to" in fields:
        ticket.assigned_to = validate_assignee(fields["assigned_to"]) if fields["assigned_to"] else None
    if note:
        ticket.note = note
        ticket.result_note = note
    if status:
        ticket.status = status
    if ticket.status in CLOSED_STATUSES:
        ticket.resolved_at = timezone.now()
        ticket.closed_at = ticket.resolved_at
        if note:
            ticket.resolution_note = note
    ticket.save()
    action = CareTicketLog.Action.STATUS_CHANGED if old != ticket.status else CareTicketLog.Action.NOTE_ADDED
    _log(ticket, actor, action, note=note, old_status=old, new_status=ticket.status)
    return ticket


@transaction.atomic
def record_care_contact(ticket: CareTicket, actor=None, contact_method=CareTicketLog.ContactMethod.CALL, note: str = "") -> CareTicket:
    if not note:
        raise ValueError("Ghi chú liên hệ là bắt buộc.")
    old = ticket.status
    if ticket.status == CareTicket.Status.NEW:
        ticket.status = CareTicket.Status.IN_PROGRESS
    ticket.last_contacted_at = timezone.now()
    ticket.result_note = note
    ticket.note = note
    ticket.save(update_fields=["status", "last_contacted_at", "result_note", "note", "updated_at"])
    _log(ticket, actor, CareTicketLog.Action.CONTACTED, note=note, old_status=old, new_status=ticket.status, contact_method=contact_method)
    return ticket


@transaction.atomic
def close_care_ticket_success(ticket: CareTicket, actor=None, note: str = "") -> CareTicket:
    if not note:
        raise ValueError("Ghi chú kết quả là bắt buộc.")
    old = ticket.status
    ticket.status = CareTicket.Status.SUCCESSFUL
    ticket.resolved_at = timezone.now()
    ticket.closed_at = ticket.resolved_at
    ticket.resolution_note = note
    ticket.result_note = note
    ticket.note = note
    ticket.save(update_fields=["status", "resolved_at", "closed_at", "resolution_note", "result_note", "note", "updated_at"])
    _log(ticket, actor, CareTicketLog.Action.SUCCESS, note=note, old_status=old, new_status=ticket.status)
    return ticket


@transaction.atomic
def close_care_ticket_failed(ticket: CareTicket, actor=None, note: str = "") -> CareTicket:
    if not note:
        raise ValueError("Ghi chú kết quả là bắt buộc.")
    old = ticket.status
    ticket.status = CareTicket.Status.FAILED
    ticket.resolved_at = timezone.now()
    ticket.closed_at = ticket.resolved_at
    ticket.resolution_note = note
    ticket.result_note = note
    ticket.note = note
    ticket.save(update_fields=["status", "resolved_at", "closed_at", "resolution_note", "result_note", "note", "updated_at"])
    _log(ticket, actor, CareTicketLog.Action.FAILED, note=note, old_status=old, new_status=ticket.status)
    return ticket


def mark_overdue_tickets() -> int:
    now = timezone.now()
    count = 0
    for ticket in CareTicket.objects.filter(status__in=[CareTicket.Status.NEW, CareTicket.Status.IN_PROGRESS], due_at__lt=now):
        old = ticket.status
        ticket.status = CareTicket.Status.OVERDUE
        ticket.save(update_fields=["status", "updated_at"])
        _log(ticket, None, CareTicketLog.Action.AUTO_OVERDUE, old_status=old, new_status=ticket.status)
        count += 1
    return count


def scan_churn_risks() -> dict:
    scanned = snapshots = high = created = skipped = skipped_recently_closed = 0
    threshold = 40
    cooldown_cutoff = timezone.now() - timedelta(days=RECENT_CLOSED_TICKET_COOLDOWN_DAYS)
    for member in Member.objects.filter(status="ACTIVE").order_by("id"):
        scanned += 1
        snapshot = create_risk_snapshot(member, ChurnRiskSnapshot.GeneratedBy.MANUAL_RESCAN)
        snapshots += 1
        if snapshot.risk_score >= threshold:
            high += 1
            reason = dominant_reason(snapshot.signals)
            duplicate_reasons = [reason]
            if reason == CareTicket.Reason.NO_CHECKIN:
                duplicate_reasons.append(CareTicket.Reason.LOW_ATTENDANCE)
            if reason == CareTicket.Reason.PACKAGE_EXPIRING:
                duplicate_reasons.append(CareTicket.Reason.EXPIRING_PACKAGE)
            if reason == CareTicket.Reason.PACKAGE_EXPIRED:
                duplicate_reasons.append(CareTicket.Reason.EXPIRED_PACKAGE)
            if CareTicket.objects.filter(member=member, reason__in=duplicate_reasons, status__in=OPEN_STATUSES).exists():
                skipped += 1
                continue
            recently_closed = CareTicket.objects.filter(member=member, reason__in=duplicate_reasons, status__in=CLOSED_STATUSES).filter(Q(resolved_at__gte=cooldown_cutoff) | Q(closed_at__gte=cooldown_cutoff) | Q(updated_at__gte=cooldown_cutoff)).exists()
            if recently_closed:
                skipped_recently_closed += 1
                continue
            create_care_ticket(member, reason, assigned_to=default_assignee(), created_by=None, source=CareTicket.CreatedFrom.AUTO_RULE, note="Phiếu được tạo từ quét rủi ro theo dữ liệu hệ thống.", risk_score=snapshot.risk_score, risk_level=snapshot.risk_level)
            created += 1
    message = f"Đã quét {scanned} hội viên, tạo {created} phiếu mới."
    if skipped_recently_closed:
        message += f" Bỏ qua {skipped_recently_closed} phiếu vừa kết thúc trong {RECENT_CLOSED_TICKET_COOLDOWN_DAYS} ngày."
    return {"scanned_members": scanned, "snapshots_created": snapshots, "high_risk_members": high, "created_tickets": created, "skipped_duplicates": skipped, "skipped_recently_closed": skipped_recently_closed, "message": message}


def ticket_to_dict(ticket: CareTicket) -> dict:
    latest_note = ticket.logs.exclude(note="").order_by("-created_at", "-id").values_list("note", flat=True).first() or ticket.result_note or ticket.note or ""
    assignee_name = None
    if ticket.assigned_to:
        assignee_name = getattr(getattr(ticket.assigned_to, "staff_profile", None), "full_name", None) or getattr(getattr(ticket.assigned_to, "profile", None), "full_name", None) or ticket.assigned_to.get_full_name() or ticket.assigned_to.username
    return {
        "id": ticket.id,
        "ticket_code": ticket.ticket_code,
        "member_code": ticket.member.member_code,
        "member_name": ticket.member.full_name,
        "phone": ticket.member.phone,
        "risk_score": ticket.risk_score,
        "risk_level": ticket.risk_level,
        "risk_level_label": RISK_LABELS.get(ticket.risk_level, ticket.risk_level),
        "reason": ticket.reason,
        "reason_label": REASON_LABELS.get(ticket.reason, ticket.reason_label or ticket.reason),
        "status": ticket.status,
        "status_label": STATUS_LABELS.get(ticket.status, ticket.status),
        "priority": ticket.priority,
        "priority_label": PRIORITY_LABELS.get(ticket.priority, ticket.priority),
        "assigned_to": ticket.assigned_to_id,
        "assigned_to_name": assignee_name,
        "due_at": ticket.due_at,
        "due_date": ticket.due_date,
        "last_contacted_at": ticket.last_contacted_at,
        "latest_note": latest_note,
        "result_note": ticket.result_note,
        "created_at": ticket.created_at,
    }


def build_care_summary() -> dict:
    mark_overdue_tickets()
    qs = CareTicket.objects.all()
    total_done = qs.filter(status__in=CLOSED_STATUSES).count()
    successful = qs.filter(status=CareTicket.Status.SUCCESSFUL).count()
    today = timezone.localdate()
    high_levels = [CareTicket.RiskLevel.HIGH, CareTicket.RiskLevel.CRITICAL]
    return {
        "high_risk_members": qs.filter(risk_level__in=high_levels, status__in=OPEN_STATUSES).values("member_id").distinct().count(),
        "open_tickets": qs.filter(status__in=OPEN_STATUSES).count(),
        "overdue_tickets": qs.filter(status=CareTicket.Status.OVERDUE).count(),
        "successful_tickets": successful,
        "success_rate": round((successful / total_done) * 100, 2) if total_done else 0,
        "calls_due_today": qs.filter(status__in=OPEN_STATUSES).filter(Q(due_at__date__lte=today) | Q(due_date__lte=today)).count(),
    }


def _member_context(member: Member) -> dict:
    pkg = _current_package(member)
    last = _latest_attendance(member)
    debt = calculate_member_debt(member)
    return {
        "member_code": member.member_code,
        "member_name": member.full_name,
        "phone": member.phone,
        "email": member.email,
        "status": member.status,
        "current_package": {"name": pkg.plan.name, "start_date": pkg.start_date, "end_date": pkg.end_date, "status": pkg.status} if pkg else None,
        "debt_amount": int(debt),
        "last_checkin": last.check_in_time if last else None,
    }


def _entitlement_context(member: Member) -> list[dict]:
    return [{"type": e.entitlement_type, "remaining_qty": e.remaining_qty, "total_qty": e.total_qty, "unit": e.unit, "expiry_date": e.expiry_date, "status": e.status} for e in Entitlement.objects.filter(member_code=member.member_code).order_by("expiry_date", "id")]


def suggested_actions(reason: str) -> list[str]:
    mapping = {
        CareTicket.Reason.LOW_ATTENDANCE: ["Gọi hỏi tình trạng tập luyện và rào cản hiện tại.", "Mời hội viên quay lại bằng lịch tập phù hợp hoặc lớp nhóm gần nhất.", "Nếu cần, giới thiệu buổi PT để tái khởi động."],
        CareTicket.Reason.NO_CHECKIN: ["Gọi hỏi tình trạng tập luyện và rào cản hiện tại.", "Mời hội viên quay lại bằng lịch tập phù hợp hoặc lớp nhóm gần nhất.", "Nếu cần, giới thiệu buổi PT để tái khởi động."],
        CareTicket.Reason.EXPIRING_PACKAGE: ["Nhắc lịch hết hạn và tư vấn gói phù hợp nhu cầu.", "Kiểm tra lịch sử tập để đề xuất thời hạn/gói tối ưu."],
        CareTicket.Reason.PACKAGE_EXPIRING: ["Nhắc lịch hết hạn và tư vấn gói phù hợp nhu cầu.", "Kiểm tra lịch sử tập để đề xuất thời hạn/gói tối ưu."],
        CareTicket.Reason.EXPIRED_PACKAGE: ["Liên hệ xác nhận nhu cầu quay lại sau khi gói hết hạn.", "Tư vấn gia hạn và xử lý vướng mắc nếu có."],
        CareTicket.Reason.PACKAGE_EXPIRED: ["Liên hệ xác nhận nhu cầu quay lại sau khi gói hết hạn.", "Tư vấn gia hạn và xử lý vướng mắc nếu có."],
        CareTicket.Reason.DEBT: ["Nhắc thanh toán nhẹ nhàng và xác nhận phương thức thuận tiện.", "Giải thích quyền lợi sẽ thông suốt sau khi hoàn tất công nợ."],
        CareTicket.Reason.REJECTED_CHECKIN: ["Giải thích lý do check-in chưa thành công.", "Hướng dẫn xử lý gói, công nợ hoặc mã QR để lần vào phòng sau thuận lợi."],
        CareTicket.Reason.FREEZE: ["Hỏi ngày dự kiến quay lại sau bảo lưu.", "Gợi ý lịch tập nhẹ để hội viên tái khởi động đúng thời điểm."],
    }
    return mapping.get(reason, ["Gọi hội viên để xác nhận nhu cầu và ghi nhận phản hồi.", "Theo dõi kết quả chăm sóc trong ticket."])


def build_ticket_detail(ticket: CareTicket) -> dict:
    signals = calculate_member_churn_signals(ticket.member)
    today = timezone.localdate()
    rejected_recent = AttendanceLog.objects.filter(member_code=ticket.member.member_code, status=AttendanceStatus.REJECTED).order_by("-check_in_time", "-id")[:5]
    freeze = MembershipFreezeRequest.objects.filter(member=ticket.member, status__in=[MembershipFreezeRequest.Status.ACTIVE, MembershipFreezeRequest.Status.APPROVED], start_date__lte=today, end_date__gte=today).order_by("-id").first()
    logs = [{"id": l.id, "action": l.action, "action_label": ACTION_LABELS.get(l.action, l.action), "actor": getattr(l.actor, "username", None), "old_status": l.old_status, "new_status": l.new_status, "contact_method": l.contact_method, "contact_method_label": CONTACT_LABELS.get(l.contact_method or "", ""), "note": l.note, "created_at": l.created_at} for l in ticket.logs.select_related("actor").order_by("-created_at", "-id")]
    data = ticket_to_dict(ticket)
    data.update({
        "member": _member_context(ticket.member),
        "risk_signals": signals,
        "debt_amount": signals.get("debt_amount", 0),
        "last_checkin": signals.get("last_checkin_at"),
        "attendance_context": {"last_checkin": signals.get("last_checkin_at"), "days_since_last_checkin": signals.get("days_since_last_checkin"), "rejected_checkins_recent": [{"checked_at": x.check_in_time, "reason_label": x.reject_reason_label} for x in rejected_recent]},
        "package_context": _member_context(ticket.member).get("current_package"),
        "entitlements": _entitlement_context(ticket.member),
        "entitlement_warnings": ["Quyền vào phòng chưa có hiệu lực" if not signals.get("gym_access_active") else "", "Sắp hết buổi PT" if 0 < signals.get("remaining_pt_sessions", 0) <= 1 else ""],
        "freeze": {"active": bool(freeze), "start_date": getattr(freeze, "start_date", None), "end_date": getattr(freeze, "end_date", None), "pending": signals.get("pending_freeze", False)},
        "suggested_actions": suggested_actions(ticket.reason),
        "timeline_logs": logs,
        "ticket_logs": logs,
        "allowed_actions": ["CONTACT", "UPDATE", "CLOSE_SUCCESS", "CLOSE_FAILED"] if ticket.status in OPEN_STATUSES else [],
    })
    data["entitlement_warnings"] = [x for x in data["entitlement_warnings"] if x]
    return data


def reason_stats() -> list[dict]:
    total = CareTicket.objects.count() or 1
    rows = CareTicket.objects.values("reason").annotate(count=Count("id")).order_by("-count")
    return [{"reason": r["reason"], "reason_label": REASON_LABELS.get(r["reason"], r["reason"]), "count": r["count"], "percentage": round(r["count"] * 100 / total, 1)} for r in rows]


def retention_stats() -> dict:
    successful = CareTicket.objects.filter(status=CareTicket.Status.SUCCESSFUL).count()
    failed = CareTicket.objects.filter(status=CareTicket.Status.FAILED).count()
    tracking = CareTicket.objects.filter(status__in=OPEN_STATUSES).count()
    done = successful + failed
    return {"successful": successful, "failed": failed, "tracking": tracking, "success_rate": round(successful * 100 / done, 2) if done else 0}
