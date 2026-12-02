from datetime import datetime, time, timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, SourceType, UsageLedger
from identity.models import UserProfile, UserRole
from sales.models import Member, StaffProfile
from bookings.models import ClassBooking, ClassBookingStatus, GroupClass, GroupClassLevel, PTSessionBooking, WaitlistEntry
from bookings.schedule_services import (
    book_group_class,
    cancel_class_booking,
    cancel_pt_booking,
    checkin_class_booking,
    checkin_pt_booking,
    complete_pt_booking,
    create_group_class_session,
    create_pt_booking,
    mark_class_no_show,
    build_calendar_events,
    build_schedule_summary,
    build_schedule_activity_logs,
)

User = get_user_model()


class ScheduleWorkflowTests(TestCase):
    def setUp(self):
        self.manager = self._user("manager", UserRole.MANAGER)
        self.receptionist = self._user("recep", UserRole.RECEPTIONIST)
        self.pt = self._user("pt", UserRole.PT)
        self.pt2 = self._user("pt2", UserRole.PT)
        self.today = timezone.localdate()
        self.member = self._member("SCH-T001", "Nguyễn Test")
        self.member2 = self._member("SCH-T002", "Trần Test")
        self.pt_ent = self._ent(self.member, EntitlementType.PT_SESSION, 3)
        self.class_ent = self._ent(self.member, EntitlementType.GROUP_CLASS, 3)
        self._ent(self.member2, EntitlementType.PT_SESSION, 2)
        self._ent(self.member2, EntitlementType.GROUP_CLASS, 2)
        self.start = timezone.make_aware(datetime.combine(self.today, time(9, 0)))
        self.end = self.start + timedelta(hours=1)
        self.group_class = GroupClass.objects.create(name="Yoga Test", level=GroupClassLevel.ALL, default_capacity=1, duration_minutes=60)

    def _user(self, username, role):
        u = User.objects.create_user(username=username, password="123456")
        UserProfile.objects.create(user=u, role=role, full_name=username)
        if role in [UserRole.MANAGER, UserRole.PT, UserRole.RECEPTIONIST]:
            StaffProfile.objects.create(user=u, staff_code=f"{username}-code", full_name=username, role=role, status=StaffProfile.Status.ACTIVE)
        return u

    def _member(self, code, name):
        return Member.objects.create(member_code=code, full_name=name, phone=code, status="ACTIVE")

    def _ent(self, member, ent_type, qty):
        return Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type=ent_type, source_type=SourceType.PLAN, total_qty=qty, used_qty=0, remaining_qty=qty, unit="buổi", status=EntitlementStatus.ACTIVE, effective_date=self.today - timedelta(days=1), expiry_date=self.today + timedelta(days=30))

    def test_pt_booking_workflow_entitlement_and_overlap_rules(self):
        booking = create_pt_booking(self.member, self.pt, self.start, self.end, self.manager)
        self.assertEqual(booking.status, "PENDING")
        with self.assertRaises(Exception):
            create_pt_booking(self.member2, self.pt, self.start + timedelta(minutes=15), self.end, self.manager)
        with self.assertRaises(Exception):
            create_pt_booking(self.member, self.pt2, self.start + timedelta(minutes=15), self.end, self.manager)
        before = UsageLedger.objects.count()
        cancel_pt_booking(booking, self.manager, "Đổi kế hoạch")
        self.pt_ent.refresh_from_db()
        self.assertEqual(UsageLedger.objects.count(), before)
        self.assertEqual(self.pt_ent.remaining_qty, 3)
        next_booking = create_pt_booking(self.member, self.pt, self.start + timedelta(hours=2), self.end + timedelta(hours=2), self.manager)
        checkin_pt_booking(next_booking, self.manager)
        self.pt_ent.refresh_from_db()
        self.assertEqual(self.pt_ent.remaining_qty, 2)
        checkin_pt_booking(next_booking, self.manager)
        complete_pt_booking(next_booking, self.manager)
        self.pt_ent.refresh_from_db()
        self.assertEqual(self.pt_ent.remaining_qty, 2)

    def test_reject_pt_booking_without_valid_entitlement(self):
        member = self._member("SCH-T003", "Không quyền")
        with self.assertRaises(Exception):
            create_pt_booking(member, self.pt, self.start, self.end, self.manager)

    def test_group_class_capacity_waitlist_promote_and_checkin_no_show(self):
        session = create_group_class_session(self.group_class, self.pt, self.start + timedelta(hours=3), self.end + timedelta(hours=3), "Studio 1", 1, self.manager)
        first = book_group_class(session, self.member, self.manager)
        second = book_group_class(session, self.member2, self.manager)
        self.assertEqual(first.status, ClassBookingStatus.BOOKED)
        self.assertEqual(second.status, ClassBookingStatus.WAITLISTED)
        self.assertEqual(WaitlistEntry.objects.filter(session=session).count(), 1)
        checkin_class_booking(first, self.manager)
        self.class_ent.refresh_from_db()
        self.assertEqual(self.class_ent.remaining_qty, 2)
        before = UsageLedger.objects.count()
        session_no_show = create_group_class_session(self.group_class, self.pt2, self.start + timedelta(hours=4), self.end + timedelta(hours=4), "Studio NS", 2, self.manager)
        no_show_booking = book_group_class(session_no_show, self.member2, self.manager)
        mark_class_no_show(no_show_booking, self.manager)
        self.assertEqual(UsageLedger.objects.count(), before)
        # New full scenario for auto promote on cancel.
        session2 = create_group_class_session(self.group_class, self.pt2, self.start + timedelta(hours=5), self.end + timedelta(hours=5), "Studio 2", 1, self.manager)
        b1 = book_group_class(session2, self.member, self.manager)
        b2 = book_group_class(session2, self.member2, self.manager)
        cancel_class_booking(b1, self.manager, "Nhường chỗ")
        b2.refresh_from_db()
        self.assertEqual(b2.status, ClassBookingStatus.BOOKED)

    def test_reject_group_class_without_entitlement_and_summary_events_logs(self):
        member = self._member("SCH-T004", "Không quyền lớp")
        session = create_group_class_session(self.group_class, self.pt, self.start + timedelta(hours=6), self.end + timedelta(hours=6), "Studio 3", 10, self.manager)
        with self.assertRaises(Exception):
            book_group_class(session, member, self.manager)
        create_pt_booking(self.member, self.pt2, self.start + timedelta(hours=7), self.end + timedelta(hours=7), self.manager)
        events = build_calendar_events(self.today, self.today)
        self.assertTrue(any(e["kind"] == "PT_SESSION" for e in events))
        self.assertTrue(any(e["kind"] == "GROUP_CLASS" for e in events))
        summary = build_schedule_summary(self.today, self.today)
        self.assertGreaterEqual(summary["today_events"], 2)
        self.assertGreaterEqual(len(build_schedule_activity_logs()), 1)
        pt_count = PTSessionBooking.objects.count()
        build_calendar_events(self.today, self.today)
        self.assertEqual(PTSessionBooking.objects.count(), pt_count)


class ScheduleManagerPermissionTests(APITestCase):
    def setUp(self):
        self.manager = User.objects.create_user(username="api_manager", password="123456")
        self.receptionist = User.objects.create_user(username="api_recep", password="123456")
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name="Manager")
        UserProfile.objects.create(user=self.receptionist, role=UserRole.RECEPTIONIST, full_name="Receptionist")

    def test_manager_permission_200_and_non_manager_forbidden(self):
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get("/api/v1/manager/schedule/summary/").status_code, 200)
        self.client.force_authenticate(self.receptionist)
        self.assertEqual(self.client.get("/api/v1/manager/schedule/summary/").status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/manager/schedule/summary/").status_code, 401)
