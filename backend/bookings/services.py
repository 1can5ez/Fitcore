from datetime import date

from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, LedgerAction, UsageLedger
from sales.models import Member

from .models import Booking, BookingStatus, BookingType, ServiceSlot, SlotStatus

TYPE_LABEL = {BookingType.PT_SESSION: "Buổi tập với PT", BookingType.GROUP_CLASS: "Lớp nhóm"}
STATUS_LABEL = {BookingStatus.BOOKED: "Đã đặt lịch", BookingStatus.CANCELLED: "Đã hủy", BookingStatus.COMPLETED: "Đã hoàn thành", BookingStatus.NO_SHOW: "Không đến"}
SLOT_LABEL = {SlotStatus.OPEN: "Còn chỗ", SlotStatus.FULL: "Đã đủ chỗ", SlotStatus.CLOSED: "Đã đóng"}


def _next_code():
    prefix = timezone.localdate().strftime("BK-%Y%m%d-")
    last = Booking.objects.filter(booking_code__startswith=prefix).order_by("-booking_code").first()
    seq = int(last.booking_code.split("-")[-1]) + 1 if last else 1
    return f"{prefix}{seq:04d}"


def _ent_type(btype):
    return EntitlementType.PT_SESSION if btype == BookingType.PT_SESSION else EntitlementType.GROUP_CLASS


@transaction.atomic
def create_booking(*, member_code: str, slot_id: int, booking_type: str, note: str, actor=None):
    member = Member.objects.filter(member_code=member_code).first()
    if not member:
        raise ValidationError("Không tìm thấy hội viên.")
    slot = ServiceSlot.objects.select_for_update().filter(id=slot_id).first()
    if not slot:
        raise ValidationError("Không tìm thấy khung giờ.")
    if slot.status in (SlotStatus.FULL, SlotStatus.CLOSED):
        raise ValidationError("Khung giờ đã đủ chỗ hoặc đã đóng.")
    if slot.slot_type != booking_type:
        raise ValidationError("Loại lịch không phù hợp với khung giờ.")

    conflict = Booking.objects.filter(member=member, status=BookingStatus.BOOKED, scheduled_start__lt=slot.scheduled_end, scheduled_end__gt=slot.scheduled_start).exists()
    if conflict:
        raise ValidationError("Hội viên đã có lịch trùng giờ.")

    entitlement = Entitlement.objects.select_for_update().filter(member_code=member_code, entitlement_type=_ent_type(booking_type), status=EntitlementStatus.ACTIVE, expiry_date__gte=date.today()).order_by("expiry_date").first()
    if not entitlement or entitlement.remaining_qty <= 0:
        raise ValidationError("Hội viên không còn quyền lợi phù hợp.")

    booked_count = Booking.objects.filter(slot=slot, status=BookingStatus.BOOKED).count()
    if booked_count >= slot.capacity:
        slot.status = SlotStatus.FULL
        slot.save(update_fields=["status", "updated_at"])
        raise ValidationError("Khung giờ đã đủ chỗ.")

    before = entitlement.remaining_qty
    entitlement.remaining_qty = F("remaining_qty") - 1
    entitlement.used_qty = F("used_qty") + 1
    entitlement.save(update_fields=["remaining_qty", "used_qty", "updated_at"])
    entitlement.refresh_from_db()

    ledger = UsageLedger.objects.create(
        entitlement=entitlement,
        action=LedgerAction.USE_PT_SESSION if booking_type == BookingType.PT_SESSION else LedgerAction.USE_GROUP_CLASS,
        delta=-1,
        balance_before=before,
        balance_after=entitlement.remaining_qty,
        actor_name=getattr(actor, "username", "Receptionist"),
        reason="Đặt lịch",
        reference_type="BOOKING",
    )

    booking = Booking.objects.create(
        booking_code=_next_code(), member=member, booking_type=booking_type, slot=slot,
        title=slot.title, trainer_name=slot.trainer_name, class_name=slot.title if booking_type == BookingType.GROUP_CLASS else "",
        scheduled_start=slot.scheduled_start, scheduled_end=slot.scheduled_end, status=BookingStatus.BOOKED,
        entitlement=entitlement, ledger_entry=ledger, created_by=actor, note=note,
    )
    ledger.reference_id = str(booking.id)
    ledger.save(update_fields=["reference_id"])

    if Booking.objects.filter(slot=slot, status=BookingStatus.BOOKED).count() >= slot.capacity:
        slot.status = SlotStatus.FULL
        slot.save(update_fields=["status", "updated_at"])
    return booking, entitlement


@transaction.atomic
def cancel_booking(*, booking: Booking, cancel_reason: str, actor=None):
    if booking.status != BookingStatus.BOOKED:
        raise ValidationError("Chỉ hủy được lịch đã đặt.")
    ent = Entitlement.objects.select_for_update().get(id=booking.entitlement_id)
    before = ent.remaining_qty
    ent.remaining_qty = F("remaining_qty") + 1
    if ent.used_qty > 0:
        ent.used_qty = F("used_qty") - 1
    ent.save(update_fields=["remaining_qty", "used_qty", "updated_at"])
    ent.refresh_from_db()
    UsageLedger.objects.create(entitlement=ent, action=LedgerAction.MANUAL_ADJUSTMENT, delta=1, balance_before=before, balance_after=ent.remaining_qty, actor_name=getattr(actor, "username", "Receptionist"), reason="Hoàn quyền do hủy lịch", reference_type="BOOKING", reference_id=str(booking.id))
    booking.status = BookingStatus.CANCELLED
    booking.cancel_reason = cancel_reason
    booking.cancelled_by = actor
    booking.cancelled_at = timezone.now()
    booking.save(update_fields=["status", "cancel_reason", "cancelled_by", "cancelled_at", "updated_at"])

    slot = booking.slot
    if slot.status == SlotStatus.FULL:
        slot.status = SlotStatus.OPEN
        slot.save(update_fields=["status", "updated_at"])
    return booking, ent
