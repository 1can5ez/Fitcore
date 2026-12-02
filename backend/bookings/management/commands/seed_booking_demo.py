from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, SourceType
from sales.models import Member

from bookings.models import BookingType, ServiceSlot, SlotStatus


class Command(BaseCommand):
    help = "Seed booking slots demo"

    def handle(self, *args, **options):
        now = timezone.now().replace(minute=0, second=0, microsecond=0)
        slots = [
            (BookingType.PT_SESSION, "PT sáng", "PT Tuấn", now.replace(hour=9), now.replace(hour=10), 1),
            (BookingType.PT_SESSION, "PT chiều", "PT Bảo", now.replace(hour=18), now.replace(hour=19), 1),
            (BookingType.GROUP_CLASS, "Yoga Flow", "Coach Linh", (now + timedelta(days=1)).replace(hour=7), (now + timedelta(days=1)).replace(hour=8), 20),
            (BookingType.GROUP_CLASS, "HIIT", "Coach Nam", now.replace(hour=19), now.replace(hour=20), 15),
        ]
        for s in slots:
            ServiceSlot.objects.get_or_create(slot_type=s[0], title=s[1], trainer_name=s[2], scheduled_start=s[3], defaults={"scheduled_end": s[4], "capacity": s[5], "status": SlotStatus.OPEN})

        member = Member.objects.filter(member_code="FC-VALID").first()
        if member:
            for t in [EntitlementType.PT_SESSION, EntitlementType.GROUP_CLASS]:
                Entitlement.objects.get_or_create(
                    member_code=member.member_code,
                    entitlement_type=t,
                    defaults={"member_id": str(member.id), "member_name": member.full_name, "source_type": SourceType.MANUAL_GRANT, "source_ref": "seed_booking_demo", "total_qty": 5, "used_qty": 0, "remaining_qty": 5, "unit": "buổi" if t == EntitlementType.PT_SESSION else "lượt", "status": EntitlementStatus.ACTIVE, "effective_date": timezone.localdate(), "expiry_date": timezone.localdate() + timedelta(days=30)},
                )

        self.stdout.write(self.style.SUCCESS("seed_booking_demo done"))
