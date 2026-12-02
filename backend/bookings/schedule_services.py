from __future__ import annotations

from datetime import date, datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Max, Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from entitlements.models import Entitlement, EntitlementStatus, EntitlementType
from entitlements.services import EntitlementError, refund_reversal, use_entitlement
from sales.models import Member, StaffProfile

from .models import (
    ClassBooking,
    ClassBookingStatus,
    ClassSessionStatus,
    GroupClass,
    GroupClassSession,
    GroupClassStatus,
    PTBookingStatus,
    PTSessionBooking,
    ScheduleActivityAction,
    ScheduleActivityLog,
    WaitlistEntry,
    WaitlistStatus,
)

User = get_user_model()

ACTIVE_PT_STATUSES = [PTBookingStatus.PENDING, PTBookingStatus.CONFIRMED, PTBookingStatus.CHECKED_IN]
ACTIVE_CLASS_SESSION_STATUSES = [ClassSessionStatus.SCHEDULED, ClassSessionStatus.CONFIRMED, ClassSessionStatus.IN_PROGRESS]
ACTIVE_CLASS_BOOKING_STATUSES = [ClassBookingStatus.BOOKED, ClassBookingStatus.CHECKED_IN]
STATUS_LABELS = {
    PTBookingStatus.PENDING: "Chờ xác nhận",
    PTBookingStatus.CONFIRMED: "Đã xác nhận",
    PTBookingStatus.CHECKED_IN: "Đã check-in",
    PTBookingStatus.COMPLETED: "Hoàn tất",
    PTBookingStatus.CANCELLED: "Đã hủy",
    PTBookingStatus.NO_SHOW: "Vắng mặt",
    ClassSessionStatus.SCHEDULED: "Đã lên lịch",
    ClassSessionStatus.CONFIRMED: "Đã xác nhận",
    ClassSessionStatus.IN_PROGRESS: "Đang diễn ra",
    ClassSessionStatus.COMPLETED: "Hoàn tất",
    ClassSessionStatus.CANCELLED: "Đã hủy",
    ClassBookingStatus.BOOKED: "Đã đặt",
    ClassBookingStatus.CHECKED_IN: "Đã check-in",
    ClassBookingStatus.CANCELLED: "Đã hủy",
    ClassBookingStatus.NO_SHOW: "Vắng mặt",
    ClassBookingStatus.WAITLISTED: "Danh sách chờ",
}
ACTION_LABELS = dict(ScheduleActivityAction.choices)


def actor_name(actor) -> str:
    if not actor or not getattr(actor, "is_authenticated", False):
        return "System"
    return getattr(getattr(actor, "profile", None), "full_name", "") or actor.get_full_name() or actor.username


def _next_code(model, field: str, prefix: str) -> str:
    today = timezone.localdate().strftime("%y%m%d")
    code_prefix = f"{prefix}-{today}-"
    last = model.objects.filter(**{f"{field}__startswith": code_prefix}).order_by(f"-{field}").first()
    last_code = getattr(last, field) if last else ""
    seq = int(last_code.split("-")[-1]) + 1 if last_code else 1
    return f"{code_prefix}{seq:03d}"


def _overlaps(qs, start_time, end_time):
    return qs.filter(start_time__lt=end_time, end_time__gt=start_time)


def _is_pt_user(user) -> bool:
    role = getattr(getattr(user, "staff_profile", None), "role", None) or getattr(getattr(user, "profile", None), "role", None)
    return role == StaffProfile.Role.PT


def log_activity(action: str, target, actor=None, note: str = "") -> ScheduleActivityLog:
    return ScheduleActivityLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        action=action,
        target_type=target.__class__.__name__,
        target_id=str(target.pk),
        note=note,
    )


def get_member_valid_entitlement(member: Member, entitlement_type: str) -> Entitlement | None:
    today = timezone.localdate()
    return (
        Entitlement.objects.select_for_update()
        .filter(
            member_code=member.member_code,
            entitlement_type=entitlement_type,
            status=EntitlementStatus.ACTIVE,
            effective_date__lte=today,
            expiry_date__gte=today,
            remaining_qty__gt=0,
        )
        .order_by("expiry_date", "id")
        .first()
    )


def validate_member_can_book(member: Member, entitlement_type: str) -> Entitlement:
    if member.status != "ACTIVE":
        raise ValidationError("Hội viên không ở trạng thái hoạt động.")
    # Freeze chỉ chặn quyền vào phòng tập/check-in gym. PT_SESSION và GROUP_CLASS
    # là quyền lợi độc lập nên vẫn được đặt lịch nếu còn số dư hợp lệ.
    entitlement = get_member_valid_entitlement(member, entitlement_type)
    if not entitlement:
        label = "Buổi PT" if entitlement_type == EntitlementType.PT_SESSION else "Lớp nhóm"
        raise ValidationError(f"Hội viên không còn quyền lợi {label} hợp lệ.")
    return entitlement


def validate_time_range(start_time, end_time):
    if start_time >= end_time:
        raise ValidationError("Giờ bắt đầu phải trước giờ kết thúc.")


def validate_trainer_available(trainer, start_time, end_time, exclude_id=None, exclude_class_session_id=None):
    validate_time_range(start_time, end_time)
    if not _is_pt_user(trainer):
        raise ValidationError("Huấn luyện viên phải là nhân sự vai trò PT.")
    pt_qs = PTSessionBooking.objects.filter(trainer=trainer, status__in=ACTIVE_PT_STATUSES)
    if exclude_id:
        pt_qs = pt_qs.exclude(id=exclude_id)
    if _overlaps(pt_qs, start_time, end_time).exists():
        raise ValidationError("Huấn luyện viên đã có lịch PT trùng giờ.")
    class_qs = GroupClassSession.objects.filter(instructor=trainer, status__in=ACTIVE_CLASS_SESSION_STATUSES)
    if exclude_class_session_id:
        class_qs = class_qs.exclude(id=exclude_class_session_id)
    if _overlaps(class_qs, start_time, end_time).exists():
        raise ValidationError("Huấn luyện viên đã có lớp nhóm trùng giờ.")


def validate_member_available(member, start_time, end_time, exclude_id=None):
    validate_time_range(start_time, end_time)
    pt_qs = PTSessionBooking.objects.filter(member=member, status__in=ACTIVE_PT_STATUSES)
    if exclude_id:
        pt_qs = pt_qs.exclude(id=exclude_id)
    if _overlaps(pt_qs, start_time, end_time).exists():
        raise ValidationError("Hội viên đã có lịch PT trùng giờ.")
    class_qs = ClassBooking.objects.filter(member=member, status__in=ACTIVE_CLASS_BOOKING_STATUSES, session__start_time__lt=end_time, session__end_time__gt=start_time)
    if class_qs.exists():
        raise ValidationError("Hội viên đã có lớp nhóm trùng giờ.")


@transaction.atomic
def create_pt_booking(member, trainer, start_time, end_time, created_by, room=None, note=None):
    entitlement = validate_member_can_book(member, EntitlementType.PT_SESSION)
    validate_trainer_available(trainer, start_time, end_time)
    validate_member_available(member, start_time, end_time)
    booking = PTSessionBooking.objects.create(
        booking_code=_next_code(PTSessionBooking, "booking_code", "PT"), member=member, trainer=trainer,
        start_time=start_time, end_time=end_time, room=room or "PT Room 1", entitlement=entitlement,
        created_by=created_by if getattr(created_by, "is_authenticated", False) else None, note=note or "",
    )
    # Vận hành thực tế: giữ chỗ PT là giữ quyền lợi. Hủy đúng hạn mới hoàn.
    _consume_booking_entitlement(booking, created_by, EntitlementType.PT_SESSION, "PT_BOOKING", "Trừ quyền lợi khi đặt lịch PT")
    log_activity(ScheduleActivityAction.CREATE_PT_BOOKING, booking, created_by, f"Tạo lịch PT cho {member.full_name}")
    return booking


@transaction.atomic
def confirm_pt_booking(booking, actor):
    if booking.status != PTBookingStatus.PENDING:
        raise ValidationError("Chỉ xác nhận lịch đang chờ.")
    booking.status = PTBookingStatus.CONFIRMED
    booking.save(update_fields=["status", "updated_at"])
    log_activity(ScheduleActivityAction.CONFIRM_PT_BOOKING, booking, actor)
    return booking


@transaction.atomic
def cancel_pt_booking(booking, actor, reason):
    if not reason:
        raise ValidationError("Vui lòng nhập lý do hủy lịch.")
    if booking.status in [PTBookingStatus.COMPLETED, PTBookingStatus.CANCELLED]:
        raise ValidationError("Lịch này không thể hủy.")
    now = timezone.now()
    should_refund = booking.usage_ledger_id and booking.start_time - now > timedelta(hours=3)
    if should_refund:
        _refund_booking_entitlement(booking, actor, "Hoàn buổi PT do hủy trước 3 giờ", "PT_BOOKING_CANCEL")
    booking.status = PTBookingStatus.CANCELLED
    booking.cancelled_by = actor if getattr(actor, "is_authenticated", False) else None
    booking.cancelled_at = now
    booking.cancel_reason = reason
    booking.save(update_fields=["status", "cancelled_by", "cancelled_at", "cancel_reason", "updated_at"])
    note = f"{reason} · {'Đã hoàn 1 buổi' if should_refund else 'Không hoàn do hủy sát giờ/không có ledger'}"
    log_activity(ScheduleActivityAction.CANCEL_PT_BOOKING, booking, actor, note)
    return booking


def _consume_booking_entitlement(booking, actor, entitlement_type, reference_type, reason="Trừ quyền lợi khi đặt lịch"):
    if booking.usage_ledger_id:
        return booking
    entitlement = Entitlement.objects.select_for_update().filter(id=booking.entitlement_id).first()
    if not entitlement or entitlement.remaining_qty <= 0 or entitlement.status != EntitlementStatus.ACTIVE:
        validate_member_can_book(booking.member, entitlement_type)
        entitlement = get_member_valid_entitlement(booking.member, entitlement_type)
    try:
        _, ledger = use_entitlement(entitlement, actor_name(actor), reason=reason, reference_type=reference_type, reference_id=str(booking.id))
    except EntitlementError as exc:
        raise ValidationError(str(exc))
    if getattr(actor, "is_authenticated", False) and not ledger.created_by_id:
        ledger.created_by = actor
        ledger.save(update_fields=["created_by"])
    booking.entitlement = entitlement
    booking.usage_ledger = ledger
    booking.save(update_fields=["entitlement", "usage_ledger", "updated_at"])
    return booking


def _refund_booking_entitlement(booking, actor, reason, reference_type):
    if not booking.usage_ledger_id or not booking.entitlement_id:
        return None
    entitlement = Entitlement.objects.select_for_update().filter(id=booking.entitlement_id).first()
    if not entitlement:
        return None
    try:
        _, ledger = refund_reversal(
            entitlement,
            1,
            actor_name(actor),
            reason=reason,
            reference_type=reference_type,
            reference_id=str(booking.id),
        )
    except EntitlementError as exc:
        raise ValidationError(str(exc))
    if getattr(actor, "is_authenticated", False) and not ledger.created_by_id:
        ledger.created_by = actor
        ledger.save(update_fields=["created_by"])
    return ledger


@transaction.atomic
def checkin_pt_booking(booking, actor):
    if booking.status not in [PTBookingStatus.PENDING, PTBookingStatus.CONFIRMED, PTBookingStatus.CHECKED_IN]:
        raise ValidationError("Chỉ check-in lịch đang chờ hoặc đã xác nhận.")
    if not booking.usage_ledger_id:
        _consume_booking_entitlement(booking, actor, EntitlementType.PT_SESSION, "PT_BOOKING", "Trừ quyền lợi khi check-in lịch PT cũ")
    booking.status = PTBookingStatus.CHECKED_IN
    booking.checked_in_at = booking.checked_in_at or timezone.now()
    booking.save(update_fields=["status", "checked_in_at", "updated_at"])
    log_activity(ScheduleActivityAction.CHECKIN_PT_BOOKING, booking, actor)
    return booking


@transaction.atomic
def complete_pt_booking(booking, actor):
    if booking.status in [PTBookingStatus.CANCELLED, PTBookingStatus.NO_SHOW]:
        raise ValidationError("Không thể hoàn tất lịch đã hủy/vắng mặt.")
    if not booking.usage_ledger_id:
        _consume_booking_entitlement(booking, actor, EntitlementType.PT_SESSION, "PT_BOOKING", "Trừ quyền lợi khi hoàn tất lịch PT cũ")
        booking.refresh_from_db()
    booking.status = PTBookingStatus.COMPLETED
    booking.completed_at = booking.completed_at or timezone.now()
    booking.checked_in_at = booking.checked_in_at or timezone.now()
    booking.save(update_fields=["status", "completed_at", "checked_in_at", "updated_at"])
    log_activity(ScheduleActivityAction.COMPLETE_PT_BOOKING, booking, actor)
    return booking


@transaction.atomic
def mark_pt_no_show(booking, actor):
    if booking.status in [PTBookingStatus.COMPLETED, PTBookingStatus.CANCELLED, PTBookingStatus.CHECKED_IN]:
        raise ValidationError("Không thể đánh dấu vắng mặt cho lịch này.")
    booking.status = PTBookingStatus.NO_SHOW
    booking.save(update_fields=["status", "updated_at"])
    log_activity(ScheduleActivityAction.NO_SHOW_PT_BOOKING, booking, actor)
    return booking


@transaction.atomic
def create_group_class(name, level, capacity, duration, description=""):
    if int(capacity) <= 0:
        raise ValidationError("Sức chứa phải lớn hơn 0.")
    return GroupClass.objects.create(name=name, level=level, default_capacity=capacity, duration_minutes=duration, description=description or "")


@transaction.atomic
def create_group_class_session(group_class, instructor, start_time, end_time, room, capacity, created_by, note=""):
    if int(capacity) <= 0:
        raise ValidationError("Sức chứa phải lớn hơn 0.")
    validate_trainer_available(instructor, start_time, end_time)
    session = GroupClassSession.objects.create(
        session_code=_next_code(GroupClassSession, "session_code", "CL"), group_class=group_class, instructor=instructor,
        start_time=start_time, end_time=end_time, room=room or "Studio 1", capacity=capacity,
        created_by=created_by if getattr(created_by, "is_authenticated", False) else None, note=note or "",
        status=ClassSessionStatus.CONFIRMED,
    )
    log_activity(ScheduleActivityAction.CREATE_CLASS_SESSION, session, created_by, f"Tạo buổi lớp {group_class.name}")
    return session


@transaction.atomic
def cancel_group_class_session(session, actor, reason):
    if not reason:
        raise ValidationError("Vui lòng nhập lý do hủy buổi lớp.")
    if session.status in [ClassSessionStatus.COMPLETED, ClassSessionStatus.CANCELLED]:
        raise ValidationError("Buổi lớp này không thể hủy.")
    now = timezone.now()
    for booking in session.class_bookings.select_for_update().filter(status__in=[ClassBookingStatus.BOOKED, ClassBookingStatus.CHECKED_IN]):
        if booking.usage_ledger_id and session.start_time > now:
            _refund_booking_entitlement(booking, actor, "Hoàn lượt lớp do hủy buổi lớp", "CLASS_SESSION_CANCEL")
        booking.status = ClassBookingStatus.CANCELLED
        booking.cancelled_by = actor if getattr(actor, "is_authenticated", False) else None
        booking.cancelled_at = now
        booking.cancel_reason = reason
        booking.save(update_fields=["status", "cancelled_by", "cancelled_at", "cancel_reason", "updated_at"])
    session.class_bookings.filter(status=ClassBookingStatus.WAITLISTED).update(status=ClassBookingStatus.CANCELLED, cancelled_at=now, cancel_reason=reason, updated_at=now)
    session.waitlist_entries.filter(status=WaitlistStatus.WAITING).update(status=WaitlistStatus.CANCELLED, updated_at=now)
    session.status = ClassSessionStatus.CANCELLED
    session.cancelled_by = actor if getattr(actor, "is_authenticated", False) else None
    session.cancelled_at = now
    session.cancel_reason = reason
    session.save(update_fields=["status", "cancelled_by", "cancelled_at", "cancel_reason", "updated_at"])
    log_activity(ScheduleActivityAction.CANCEL_CLASS_SESSION, session, actor, f"{reason} · Đã hủy booking/waitlist liên quan")
    return session


@transaction.atomic
def checkin_all_class_bookings(session, actor):
    if session.status in [ClassSessionStatus.CANCELLED, ClassSessionStatus.COMPLETED]:
        raise ValidationError("Không thể điểm danh buổi lớp đã hủy/hoàn tất.")
    count = 0
    now = timezone.now()
    for booking in session.class_bookings.select_for_update().filter(status=ClassBookingStatus.BOOKED):
        if not booking.usage_ledger_id:
            _consume_booking_entitlement(booking, actor, EntitlementType.GROUP_CLASS, "CLASS_BOOKING", "Trừ quyền lợi khi điểm danh lớp cũ")
            booking.refresh_from_db()
        booking.status = ClassBookingStatus.CHECKED_IN
        booking.checked_in_at = booking.checked_in_at or now
        booking.save(update_fields=["status", "checked_in_at", "updated_at"])
        count += 1
    session.status = ClassSessionStatus.IN_PROGRESS
    session.save(update_fields=["status", "updated_at"])
    log_activity(ScheduleActivityAction.CHECKIN_CLASS_BOOKING, session, actor, f"Điểm danh nhanh {count} hội viên")
    return session


@transaction.atomic
def complete_group_class_session(session, actor):
    if session.status == ClassSessionStatus.CANCELLED:
        raise ValidationError("Không thể hoàn tất buổi lớp đã hủy.")
    session.status = ClassSessionStatus.COMPLETED
    session.save(update_fields=["status", "updated_at"])
    log_activity(ScheduleActivityAction.COMPLETE_PT_BOOKING, session, actor, "Hoàn tất buổi lớp nhóm")
    return session


def _booked_count(session):
    return session.class_bookings.filter(status__in=ACTIVE_CLASS_BOOKING_STATUSES).count()


@transaction.atomic
def book_group_class(session, member, created_by):
    if session.status in [ClassSessionStatus.CANCELLED, ClassSessionStatus.COMPLETED]:
        raise ValidationError("Buổi lớp đã hủy/hoàn tất, không thể đặt thêm.")
    entitlement = validate_member_can_book(member, EntitlementType.GROUP_CLASS)
    validate_member_available(member, session.start_time, session.end_time)
    if ClassBooking.objects.filter(session=session, member=member, status__in=[ClassBookingStatus.BOOKED, ClassBookingStatus.CHECKED_IN, ClassBookingStatus.WAITLISTED]).exists():
        raise ValidationError("Hội viên đã có đặt chỗ cho buổi lớp này.")
    if _booked_count(session) >= session.capacity:
        pos = (WaitlistEntry.objects.filter(session=session, status=WaitlistStatus.WAITING).aggregate(max_pos=Max("position"))["max_pos"] or 0) + 1
        booking = ClassBooking.objects.create(
            booking_code=_next_code(ClassBooking, "booking_code", "CB"), session=session, member=member,
            status=ClassBookingStatus.WAITLISTED, entitlement=None,
            created_by=created_by if getattr(created_by, "is_authenticated", False) else None,
        )
        WaitlistEntry.objects.create(session=session, member=member, position=pos, status=WaitlistStatus.WAITING)
        log_activity(ScheduleActivityAction.BOOK_CLASS, booking, created_by, "Lớp đầy, đưa vào danh sách chờ; chưa trừ quyền lợi")
        return booking
    booking = ClassBooking.objects.create(booking_code=_next_code(ClassBooking, "booking_code", "CB"), session=session, member=member, status=ClassBookingStatus.BOOKED, entitlement=entitlement, created_by=created_by if getattr(created_by, "is_authenticated", False) else None)
    _consume_booking_entitlement(booking, created_by, EntitlementType.GROUP_CLASS, "CLASS_BOOKING", "Trừ quyền lợi khi đặt lớp nhóm")
    log_activity(ScheduleActivityAction.BOOK_CLASS, booking, created_by, f"Đặt lớp {session.group_class.name}")
    return booking


@transaction.atomic
def promote_waitlist(waitlist_entry, actor):
    if waitlist_entry.status != WaitlistStatus.WAITING:
        raise ValidationError("Dòng chờ này không còn ở trạng thái chờ.")
    session = waitlist_entry.session
    if _booked_count(session) >= session.capacity:
        raise ValidationError("Buổi lớp chưa còn chỗ trống.")
    entitlement = validate_member_can_book(waitlist_entry.member, EntitlementType.GROUP_CLASS)
    validate_member_available(waitlist_entry.member, session.start_time, session.end_time)
    booking = ClassBooking.objects.filter(session=session, member=waitlist_entry.member, status=ClassBookingStatus.WAITLISTED).first()
    if not booking:
        booking = ClassBooking.objects.create(booking_code=_next_code(ClassBooking, "booking_code", "CB"), session=session, member=waitlist_entry.member, status=ClassBookingStatus.BOOKED, entitlement=entitlement, created_by=actor if getattr(actor, "is_authenticated", False) else None)
    else:
        booking.status = ClassBookingStatus.BOOKED
        booking.entitlement = entitlement
        booking.save(update_fields=["status", "entitlement", "updated_at"])
    _consume_booking_entitlement(booking, actor, EntitlementType.GROUP_CLASS, "CLASS_BOOKING", "Trừ quyền lợi khi promote từ danh sách chờ")
    waitlist_entry.status = WaitlistStatus.PROMOTED
    waitlist_entry.promoted_at = timezone.now()
    waitlist_entry.save(update_fields=["status", "promoted_at", "updated_at"])
    log_activity(ScheduleActivityAction.PROMOTE_WAITLIST, waitlist_entry, actor, f"Đẩy {waitlist_entry.member.full_name} vào lớp")
    return booking


def promote_next_waitlist_for_session(session, actor):
    for wait in WaitlistEntry.objects.select_related("member", "session").filter(session=session, status=WaitlistStatus.WAITING).order_by("position", "created_at"):
        try:
            return promote_waitlist(wait, actor)
        except ValidationError as exc:
            wait.status = WaitlistStatus.CANCELLED
            wait.save(update_fields=["status", "updated_at"])
            log_activity(ScheduleActivityAction.PROMOTE_WAITLIST, wait, actor, f"Bỏ qua waitlist do không còn đủ điều kiện: {exc}")
    return None


@transaction.atomic
def cancel_class_booking(booking, actor, reason):
    if not reason:
        raise ValidationError("Vui lòng nhập lý do hủy đặt lớp.")
    if booking.status in [ClassBookingStatus.CANCELLED, ClassBookingStatus.CHECKED_IN]:
        raise ValidationError("Không thể hủy đặt lớp này.")
    was_booked = booking.status == ClassBookingStatus.BOOKED
    now = timezone.now()
    should_refund = booking.usage_ledger_id and booking.session.start_time > now
    if should_refund:
        _refund_booking_entitlement(booking, actor, "Hoàn lượt lớp do hủy trước giờ học", "CLASS_BOOKING_CANCEL")
    booking.status = ClassBookingStatus.CANCELLED
    booking.cancelled_by = actor if getattr(actor, "is_authenticated", False) else None
    booking.cancelled_at = now
    booking.cancel_reason = reason
    booking.save(update_fields=["status", "cancelled_by", "cancelled_at", "cancel_reason", "updated_at"])
    WaitlistEntry.objects.filter(session=booking.session, member=booking.member, status=WaitlistStatus.WAITING).update(status=WaitlistStatus.CANCELLED, updated_at=timezone.now())
    note = f"{reason} · {'Đã hoàn 1 lượt' if should_refund else 'Không hoàn do đã qua giờ học/không có ledger'}"
    log_activity(ScheduleActivityAction.CANCEL_CLASS_BOOKING, booking, actor, note)
    if was_booked:
        promote_next_waitlist_for_session(booking.session, actor)
    return booking


@transaction.atomic
def checkin_class_booking(booking, actor):
    if booking.status not in [ClassBookingStatus.BOOKED, ClassBookingStatus.CHECKED_IN]:
        raise ValidationError("Chỉ check-in đặt lớp đã giữ chỗ.")
    if not booking.usage_ledger_id:
        _consume_booking_entitlement(booking, actor, EntitlementType.GROUP_CLASS, "CLASS_BOOKING", "Trừ quyền lợi khi check-in lớp cũ")
        booking.refresh_from_db()
    booking.status = ClassBookingStatus.CHECKED_IN
    booking.checked_in_at = booking.checked_in_at or timezone.now()
    booking.save(update_fields=["status", "checked_in_at", "updated_at"])
    log_activity(ScheduleActivityAction.CHECKIN_CLASS_BOOKING, booking, actor)
    return booking


@transaction.atomic
def mark_class_no_show(booking, actor):
    if booking.status != ClassBookingStatus.BOOKED:
        raise ValidationError("Chỉ đánh dấu vắng mặt cho booking đã đặt.")
    booking.status = ClassBookingStatus.NO_SHOW
    booking.save(update_fields=["status", "updated_at"])
    log_activity(ScheduleActivityAction.NO_SHOW_PT_BOOKING, booking, actor)
    return booking


def _range(date_from=None, date_to=None):
    start_date = date_from or timezone.localdate()
    end_date = date_to or start_date
    start = timezone.make_aware(datetime.combine(start_date, time.min))
    end = timezone.make_aware(datetime.combine(end_date, time.max))
    return start, end


def build_schedule_summary(date_from=None, date_to=None, filters=None):
    start, end = _range(date_from, date_to)
    pt_today = PTSessionBooking.objects.filter(start_time__range=(start, end)).count()
    class_today = GroupClassSession.objects.filter(start_time__range=(start, end)).count()
    trainer_total = User.objects.filter(staff_profile__role=StaffProfile.Role.PT, staff_profile__status=StaffProfile.Status.ACTIVE).count()
    busy_trainers = set(PTSessionBooking.objects.filter(start_time__lt=end, end_time__gt=start, status__in=ACTIVE_PT_STATUSES).values_list("trainer_id", flat=True)) | set(GroupClassSession.objects.filter(start_time__lt=end, end_time__gt=start, status__in=ACTIVE_CLASS_SESSION_STATUSES).values_list("instructor_id", flat=True))
    sessions = GroupClassSession.objects.filter(start_time__range=(start, end))
    rates = []
    for s in sessions:
        if s.capacity:
            rates.append(round(_booked_count(s) * 100 / s.capacity))
    return {
        "today_events": pt_today + class_today,
        "pt_sessions_today": pt_today,
        "group_classes_today": class_today,
        "pending_confirmations": PTSessionBooking.objects.filter(status=PTBookingStatus.PENDING, start_time__range=(start, end)).count(),
        "busy_trainers": len(busy_trainers),
        "trainer_total": trainer_total,
        "average_fill_rate": round(sum(rates) / len(rates)) if rates else 0,
        "waitlist_count": WaitlistEntry.objects.filter(status=WaitlistStatus.WAITING).count(),
        "pending_checkins": PTSessionBooking.objects.filter(status__in=[PTBookingStatus.PENDING, PTBookingStatus.CONFIRMED], start_time__range=(start, end)).count() + ClassBooking.objects.filter(status=ClassBookingStatus.BOOKED, session__start_time__range=(start, end)).count(),
        "no_shows_today": PTSessionBooking.objects.filter(status=PTBookingStatus.NO_SHOW, start_time__range=(start, end)).count() + ClassBooking.objects.filter(status=ClassBookingStatus.NO_SHOW, session__start_time__range=(start, end)).count(),
    }


def build_calendar_events(date_from=None, date_to=None, filters=None):
    start, end = _range(date_from, date_to)
    filters = filters or {}
    search = filters.get("search", "")
    kind = filters.get("kind", "")
    status_filter = filters.get("status", "")
    room = filters.get("room", "")
    trainer_id = filters.get("trainer", "")
    events = []
    if kind in ["", "ALL", "PT_SESSION"]:
        qs = PTSessionBooking.objects.select_related("member", "trainer", "entitlement").filter(start_time__range=(start, end))
        if search:
            qs = qs.filter(Q(member__full_name__icontains=search) | Q(trainer__staff_profile__full_name__icontains=search) | Q(booking_code__icontains=search))
        if status_filter:
            qs = qs.filter(status=status_filter)
        if room:
            qs = qs.filter(room__icontains=room)
        if trainer_id:
            qs = qs.filter(trainer_id=trainer_id)
        for b in qs:
            events.append({
                "id": f"pt:{b.id}", "kind": "PT_SESSION", "title": f"PT 1-1 - {b.member.full_name}", "code": b.booking_code,
                "start_time": b.start_time.isoformat(), "end_time": b.end_time.isoformat(), "status": b.status, "status_label": STATUS_LABELS.get(b.status, b.status),
                "member_name": b.member.full_name, "member_code": b.member.member_code, "trainer_name": getattr(getattr(b.trainer, "staff_profile", None), "full_name", b.trainer.username),
                "room": b.room, "capacity": None, "booked_count": None, "waitlist_count": None, "fill_rate": None,
                "resource_type": "TRAINER", "resource_id": b.trainer_id, "resource_label": getattr(getattr(b.trainer, "staff_profile", None), "full_name", b.trainer.username),
                "entitlement_remaining": b.entitlement.remaining_qty if b.entitlement_id else None, "note": b.note, "checked_in_at": b.checked_in_at.isoformat() if b.checked_in_at else None,
            })
    if kind in ["", "ALL", "GROUP_CLASS"]:
        qs = GroupClassSession.objects.select_related("group_class", "instructor").prefetch_related("class_bookings__member").filter(start_time__range=(start, end))
        if search:
            qs = qs.filter(Q(group_class__name__icontains=search) | Q(instructor__staff_profile__full_name__icontains=search) | Q(session_code__icontains=search))
        if status_filter:
            qs = qs.filter(status=status_filter)
        if room:
            qs = qs.filter(room__icontains=room)
        if trainer_id:
            qs = qs.filter(instructor_id=trainer_id)
        for s in qs:
            booked = _booked_count(s)
            wait = s.waitlist_entries.filter(status=WaitlistStatus.WAITING).count()
            events.append({
                "id": f"class:{s.id}", "kind": "GROUP_CLASS", "title": s.group_class.name, "code": s.session_code,
                "start_time": s.start_time.isoformat(), "end_time": s.end_time.isoformat(), "status": s.status, "status_label": STATUS_LABELS.get(s.status, s.status),
                "member_name": None, "trainer_name": getattr(getattr(s.instructor, "staff_profile", None), "full_name", s.instructor.username), "instructor_name": getattr(getattr(s.instructor, "staff_profile", None), "full_name", s.instructor.username),
                "room": s.room, "capacity": s.capacity, "booked_count": booked, "waitlist_count": wait, "fill_rate": round(booked * 100 / s.capacity) if s.capacity else 0,
                "resource_type": "ROOM", "resource_id": s.room, "resource_label": s.room,
                "class_name": s.group_class.name, "note": s.note,
                "attendees": [{"id": b.id, "member_name": b.member.full_name, "member_code": b.member.member_code, "phone": b.member.phone, "status": b.status} for b in s.class_bookings.all()]
            })
    return sorted(events, key=lambda e: e["start_time"])


def build_schedule_activity_logs(limit=20):
    logs = ScheduleActivityLog.objects.select_related("actor").order_by("-created_at")[: int(limit)]
    return [{"id": l.id, "time": l.created_at.isoformat(), "action": l.action, "action_label": ACTION_LABELS.get(l.action, l.action), "target_type": l.target_type, "target_id": l.target_id, "note": l.note, "actor": actor_name(l.actor)} for l in logs]


def _member_entitlement_row(member: Member, entitlement_type: str) -> dict:
    today = timezone.localdate()
    qs = Entitlement.objects.filter(
        member_code=member.member_code,
        entitlement_type=entitlement_type,
        status=EntitlementStatus.ACTIVE,
        effective_date__lte=today,
        expiry_date__gte=today,
    )
    total = sum(e.total_qty for e in qs)
    used = sum(e.used_qty for e in qs)
    remaining = sum(e.remaining_qty for e in qs)
    nearest = qs.order_by("expiry_date", "id").first()
    return {
        "total": total,
        "used": used,
        "remaining": remaining,
        "unit": nearest.unit if nearest else "buổi",
        "expiry_date": nearest.expiry_date.isoformat() if nearest else None,
    }


def serialize_member_for_booking(member: Member) -> dict:
    assigned_pt = member.assigned_pt
    return {
        "id": member.id,
        "member_code": member.member_code,
        "full_name": member.full_name,
        "phone": member.phone,
        "email": member.email,
        "status": member.status,
        "current_package_name": member.current_package_name,
        "current_package_end_date": member.current_package_end_date.isoformat() if member.current_package_end_date else None,
        "debt_amount": int(member.debt_amount or 0),
        "has_debt": bool(member.debt_amount and member.debt_amount > 0),
        "assigned_pt": {"id": assigned_pt.id, "name": actor_name(assigned_pt)} if assigned_pt_id(member) else None,
        "entitlements": {
            EntitlementType.PT_SESSION: _member_entitlement_row(member, EntitlementType.PT_SESSION),
            EntitlementType.GROUP_CLASS: _member_entitlement_row(member, EntitlementType.GROUP_CLASS),
        },
    }


def assigned_pt_id(member: Member):
    return getattr(member, "assigned_pt_id", None)


def search_members_for_booking(q: str = "", benefit: str = "", limit: int = 20) -> list[dict]:
    qs = Member.objects.select_related("assigned_pt").filter(status="ACTIVE").order_by("full_name")
    if q:
        qs = qs.filter(Q(full_name__icontains=q) | Q(member_code__icontains=q) | Q(phone__icontains=q) | Q(email__icontains=q))
    if benefit in [EntitlementType.PT_SESSION, EntitlementType.GROUP_CLASS]:
        today = timezone.localdate()
        eligible_codes = Entitlement.objects.filter(
            entitlement_type=benefit,
            status=EntitlementStatus.ACTIVE,
            effective_date__lte=today,
            expiry_date__gte=today,
            remaining_qty__gt=0,
        ).values("member_code")
        qs = qs.filter(member_code__in=eligible_codes)
    return [serialize_member_for_booking(m) for m in qs[: max(1, min(int(limit or 20), 50))]]


def serialize_trainer_for_booking(user, start=None, end=None) -> dict:
    staff = getattr(user, "staff_profile", None)
    busy = False
    if start and end:
        busy = _overlaps(PTSessionBooking.objects.filter(trainer=user, status__in=ACTIVE_PT_STATUSES), start, end).exists() or _overlaps(GroupClassSession.objects.filter(instructor=user, status__in=ACTIVE_CLASS_SESSION_STATUSES), start, end).exists()
    return {
        "id": user.id,
        "name": actor_name(user),
        "status": getattr(staff, "status", "ACTIVE"),
        "title": getattr(staff, "title", "PT"),
        "branch_name": getattr(staff, "branch_name", ""),
        "busy": busy,
    }


def search_trainers_for_booking(q: str = "", date_value: date | None = None, limit: int = 20) -> list[dict]:
    qs = User.objects.filter(staff_profile__role=StaffProfile.Role.PT, staff_profile__status=StaffProfile.Status.ACTIVE).select_related("staff_profile").order_by("staff_profile__full_name", "username")
    if q:
        qs = qs.filter(Q(staff_profile__full_name__icontains=q) | Q(username__icontains=q) | Q(staff_profile__phone__icontains=q))
    return [serialize_trainer_for_booking(u) for u in qs[: max(1, min(int(limit or 20), 50))]]


def get_member_booking_context(member: Member) -> dict:
    data = serialize_member_for_booking(member)
    warnings = []
    if data["status"] != "ACTIVE":
        warnings.append("Hội viên không ở trạng thái hoạt động.")
    if data["has_debt"]:
        warnings.append("Hội viên đang còn công nợ.")
    if data["entitlements"][EntitlementType.PT_SESSION]["remaining"] <= 0:
        warnings.append("Hội viên không còn buổi PT.")
    if data["entitlements"][EntitlementType.GROUP_CLASS]["remaining"] <= 0:
        warnings.append("Hội viên không còn lượt lớp nhóm.")
    data["warnings"] = warnings
    return data


def build_pt_available_slots(member: Member | None, trainer, date_value: date, duration_minutes: int = 60) -> list[dict]:
    if not _is_pt_user(trainer):
        raise ValidationError("Huấn luyện viên phải là nhân sự vai trò PT.")
    duration_minutes = int(duration_minutes or 60)
    start_hour, end_hour = 6, 22
    now = timezone.now()
    slots = []
    for hour in range(start_hour, end_hour):
        start = timezone.make_aware(datetime.combine(date_value, time(hour, 0)))
        end = start + timedelta(minutes=duration_minutes)
        if end.time() > time(23, 0):
            continue
        trainer_busy = _overlaps(PTSessionBooking.objects.filter(trainer=trainer, status__in=ACTIVE_PT_STATUSES), start, end).exists() or _overlaps(GroupClassSession.objects.filter(instructor=trainer, status__in=ACTIVE_CLASS_SESSION_STATUSES), start, end).exists()
        member_busy = False
        if member:
            member_busy = _overlaps(PTSessionBooking.objects.filter(member=member, status__in=ACTIVE_PT_STATUSES), start, end).exists() or ClassBooking.objects.filter(member=member, status__in=ACTIVE_CLASS_BOOKING_STATUSES, session__start_time__lt=end, session__end_time__gt=start).exists()
        available = not trainer_busy and not member_busy and start > now
        reason = ""
        if start <= now:
            reason = "Khung giờ đã qua."
        elif trainer_busy:
            reason = "PT đã có lịch."
        elif member_busy:
            reason = "Hội viên đã có lịch trùng."
        slots.append({
            "start_time": start.isoformat(),
            "end_time": end.isoformat(),
            "label": f"{start:%H:%M} - {end:%H:%M}",
            "available": available,
            "reason": reason,
        })
    return slots


def build_class_session_options(date_from=None, date_to=None, search: str = "", only_bookable: bool = False) -> list[dict]:
    start, end = _range(date_from, date_to)
    qs = GroupClassSession.objects.select_related("group_class", "instructor").filter(start_time__range=(start, end)).exclude(status=ClassSessionStatus.CANCELLED).order_by("start_time")
    if search:
        qs = qs.filter(Q(group_class__name__icontains=search) | Q(room__icontains=search) | Q(session_code__icontains=search) | Q(instructor__staff_profile__full_name__icontains=search))
    rows = []
    for s in qs[:100]:
        booked = _booked_count(s)
        wait = s.waitlist_entries.filter(status=WaitlistStatus.WAITING).count()
        full = booked >= s.capacity
        if only_bookable and s.status in [ClassSessionStatus.COMPLETED, ClassSessionStatus.CANCELLED]:
            continue
        rows.append({
            "id": s.id,
            "session_code": s.session_code,
            "group_class_id": s.group_class_id,
            "class_name": s.group_class.name,
            "instructor": {"id": s.instructor_id, "name": actor_name(s.instructor)},
            "start_time": s.start_time.isoformat(),
            "end_time": s.end_time.isoformat(),
            "room": s.room,
            "capacity": s.capacity,
            "booked_count": booked,
            "waitlist_count": wait,
            "fill_rate": round(booked * 100 / s.capacity) if s.capacity else 0,
            "status": s.status,
            "status_label": STATUS_LABELS.get(s.status, s.status),
            "is_full": full,
            "available_slots": max(s.capacity - booked, 0),
        })
    return rows


@transaction.atomic
def waitlist_member_for_class(session, member, created_by):
    if session.status in [ClassSessionStatus.CANCELLED, ClassSessionStatus.COMPLETED]:
        raise ValidationError("Buổi lớp đã hủy/hoàn tất, không thể đưa vào danh sách chờ.")
    validate_member_can_book(member, EntitlementType.GROUP_CLASS)
    if ClassBooking.objects.filter(session=session, member=member, status__in=[ClassBookingStatus.BOOKED, ClassBookingStatus.CHECKED_IN, ClassBookingStatus.WAITLISTED]).exists():
        raise ValidationError("Hội viên đã có đặt chỗ hoặc đang chờ cho buổi lớp này.")
    pos = (WaitlistEntry.objects.filter(session=session, status=WaitlistStatus.WAITING).aggregate(max_pos=Max("position"))["max_pos"] or 0) + 1
    booking = ClassBooking.objects.create(
        booking_code=_next_code(ClassBooking, "booking_code", "CB"),
        session=session,
        member=member,
        status=ClassBookingStatus.WAITLISTED,
        entitlement=None,
        created_by=created_by if getattr(created_by, "is_authenticated", False) else None,
    )
    WaitlistEntry.objects.create(session=session, member=member, position=pos, status=WaitlistStatus.WAITING)
    log_activity(ScheduleActivityAction.BOOK_CLASS, booking, created_by, "Đưa vào danh sách chờ; chưa trừ quyền lợi")
    return booking
