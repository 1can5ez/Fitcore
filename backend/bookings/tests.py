from datetime import timedelta

from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from bookings.models import Booking, BookingType, ServiceSlot, SlotStatus
from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, LedgerAction, SourceType, UsageLedger
from identity.models import UserProfile, UserRole
from sales.models import Member


class BookingApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username="letan", password="123")
        UserProfile.objects.create(user=self.user, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.client.force_authenticate(self.user)
        self.member = Member.objects.create(member_code="FC-VALID", full_name="A", phone="1", status="ACTIVE")
        self.pt_ent = Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.PT_SESSION, source_type=SourceType.PLAN, total_qty=2, used_qty=0, remaining_qty=2, status=EntitlementStatus.ACTIVE, effective_date=timezone.localdate(), expiry_date=timezone.localdate()+timedelta(days=10))
        self.gc_ent = Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.GROUP_CLASS, source_type=SourceType.PLAN, total_qty=2, used_qty=0, remaining_qty=2, status=EntitlementStatus.ACTIVE, effective_date=timezone.localdate(), expiry_date=timezone.localdate()+timedelta(days=10))
        self.pt_slot = ServiceSlot.objects.create(slot_type=BookingType.PT_SESSION, title='PT1', trainer_name='PT', capacity=1, scheduled_start=timezone.now()+timedelta(hours=1), scheduled_end=timezone.now()+timedelta(hours=2), status=SlotStatus.OPEN)
        self.gc_slot = ServiceSlot.objects.create(slot_type=BookingType.GROUP_CLASS, title='C1', trainer_name='C', capacity=2, scheduled_start=timezone.now()+timedelta(hours=3), scheduled_end=timezone.now()+timedelta(hours=4), status=SlotStatus.OPEN)

    def test_end_to_end(self):
        self.assertEqual(self.client.get('/api/v1/receptionist/bookings/members/').status_code, 200)
        self.assertEqual(self.client.get('/api/v1/receptionist/bookings/slots/').status_code, 200)
        e = self.client.get('/api/v1/receptionist/bookings/eligibility/?member_code=FC-VALID')
        self.assertEqual(e.status_code, 200)
        self.assertTrue('can_book_pt' in e.json())

        r = self.client.post('/api/v1/receptionist/bookings/', {'member_code': 'FC-VALID', 'slot_id': self.pt_slot.id, 'booking_type': 'PT_SESSION'}, format='json')
        self.assertEqual(r.status_code, 201)
        self.pt_ent.refresh_from_db()
        self.assertEqual(self.pt_ent.remaining_qty, 1)
        self.assertTrue(UsageLedger.objects.filter(action=LedgerAction.USE_PT_SESSION).exists())

        r2 = self.client.post('/api/v1/receptionist/bookings/', {'member_code': 'FC-VALID', 'slot_id': self.gc_slot.id, 'booking_type': 'GROUP_CLASS'}, format='json')
        self.assertEqual(r2.status_code, 201)
        self.gc_ent.refresh_from_db(); self.assertEqual(self.gc_ent.remaining_qty, 1)
        self.assertTrue(UsageLedger.objects.filter(action=LedgerAction.USE_GROUP_CLASS).exists())

        full = ServiceSlot.objects.create(slot_type=BookingType.PT_SESSION, title='full', trainer_name='X', capacity=1, scheduled_start=timezone.now()+timedelta(hours=5), scheduled_end=timezone.now()+timedelta(hours=6), status=SlotStatus.FULL)
        self.assertEqual(self.client.post('/api/v1/receptionist/bookings/', {'member_code': 'FC-VALID', 'slot_id': full.id, 'booking_type': 'PT_SESSION'}, format='json').status_code, 400)

        b = Booking.objects.filter(booking_type=BookingType.PT_SESSION).first()
        c = self.client.post(f'/api/v1/receptionist/bookings/{b.id}/cancel/', {'cancel_reason': 'Hội viên đổi lịch'}, format='json')
        self.assertEqual(c.status_code, 200)
        b.refresh_from_db(); self.pt_ent.refresh_from_db()
        self.assertEqual(b.status, 'CANCELLED'); self.assertEqual(self.pt_ent.remaining_qty, 2)
        self.assertTrue(UsageLedger.objects.filter(action=LedgerAction.MANUAL_ADJUSTMENT).exists())
