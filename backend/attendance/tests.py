from datetime import time, timedelta

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from identity.models import UserProfile, UserRole
from sales.models import Invoice, Member, MemberPackage, Plan

from .models import AttendanceLog
from entitlements.models import Entitlement, EntitlementType, EntitlementStatus


class AttendanceApiTests(APITestCase):
    def setUp(self):
        self.plan = Plan.objects.create(name="Premium", price=1000000, duration_days=30, status="ACTIVE")
        self.pt_plan = Plan.objects.create(name="PT Combo", price=2000000, duration_days=60, status="ACTIVE", plan_kind=Plan.PlanKind.PT_PACKAGE)
        self.user = get_user_model().objects.create_user(username="letan_att", password="123456")
        UserProfile.objects.create(user=self.user, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.client.force_authenticate(user=self.user)

    def _create_member(self, code="FC-0001", phone="0900000001", status="ACTIVE", debt=0):
        return Member.objects.create(member_code=code, full_name="Nguyễn Văn A", phone=phone, status=status, debt_amount=debt)

    def _create_active_package(self, member, end_date=None, status=MemberPackage.Status.ACTIVE):
        return MemberPackage.objects.create(
            member=member,
            plan=self.plan,
            start_date=timezone.localdate() - timedelta(days=1),
            end_date=end_date or timezone.localdate() + timedelta(days=30),
            status=status,
        )

    def test_member_code_valid_active_package(self):
        member = self._create_member(code="FC-1000")
        self._create_active_package(member)
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1000"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "VALID")
        self.assertEqual(AttendanceLog.objects.count(), 1)

    def test_phone_valid(self):
        member = self._create_member(code="FC-1001", phone="0911222333")
        self._create_active_package(member)
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "0911222333"}, format="json")
        self.assertEqual(res.data["status"], "VALID")

    def test_member_not_found(self):
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-404"}, format="json")
        self.assertEqual(res.data["status"], "REJECTED")
        self.assertEqual(res.data["reject_reason_label"], "Không tìm thấy hội viên")

    def test_member_has_debt_rejected(self):
        member = self._create_member(code="FC-1002", debt=100)
        self._create_active_package(member)
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1002"}, format="json")
        self.assertEqual(res.data["reject_reason_label"], "Hội viên còn công nợ")

    def test_no_active_package_rejected(self):
        member = self._create_member(code="FC-1003")
        MemberPackage.objects.create(member=member, plan=self.plan, start_date=timezone.localdate(), end_date=timezone.localdate() + timedelta(days=2), status=MemberPackage.Status.PENDING)
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1003"}, format="json")
        self.assertEqual(res.data["reject_reason_label"], "Chưa có gói đang hoạt động.")

    def test_package_expired_rejected(self):
        member = self._create_member(code="FC-1004")
        self._create_active_package(member, end_date=timezone.localdate() - timedelta(days=1))
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1004"}, format="json")
        self.assertEqual(res.data["reject_reason_label"], "Chưa có gói đang hoạt động.")

    def test_member_frozen_rejected(self):
        member = self._create_member(code="FC-1005", status="FROZEN")
        self._create_active_package(member)
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1005"}, format="json")
        self.assertEqual(res.data["reject_reason_label"], "Gói đang tạm ngưng.")

    def test_archived_member_rejected(self):
        member = self._create_member(code="FC-ARCHIVED", phone="0911999000", status="ARCHIVED")
        self._create_active_package(member)
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-ARCHIVED"}, format="json")
        self.assertEqual(res.data["status"], "REJECTED")
        self.assertEqual(res.data["reject_reason_label"], "Hồ sơ hội viên đã lưu trữ")

    def test_duplicate_checkin_within_4_hours_rejected(self):
        member = self._create_member(code="FC-1006")
        self._create_active_package(member)
        self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1006"}, format="json")
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1006"}, format="json")
        self.assertEqual(res.data["reject_reason_label"], "Đã check-in trong 4 giờ qua")

    def test_desk_summary_has_no_demo_slice_attendance(self):
        res = self.client.get(reverse("receptionist-desk-summary"))
        self.assertEqual(res.status_code, 200)
        self.assertNotEqual(res.data["shift_hint"], "Demo slice attendance")

    def test_recent_checkins_from_attendance_log(self):
        AttendanceLog.objects.create(
            input_value="FC-2000",
            member_identifier="FC-2000",
            member_name="",
            member_code="",
            check_in_time=timezone.now(),
            status="REJECTED",
            reject_reason="REJECTED",
            reject_reason_label="Không tìm thấy hội viên",
            note="Không tìm thấy hội viên",
        )
        res = self.client.get(reverse("receptionist-recent-checkins"))
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(len(res.data["items"]), 1)

    def test_unpaid_invoice_rejected(self):
        member = self._create_member(code="FC-1007")
        self._create_active_package(member)
        Invoice.objects.create(member=member, total_amount=1000000, paid_amount=0, status=Invoice.Status.UNPAID)
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1007"}, format="json")
        self.assertEqual(res.data["reject_reason_label"], "Hội viên còn công nợ")

    def test_only_future_membership_rejected(self):
        member = self._create_member(code="FC-1008")
        MemberPackage.objects.create(
            member=member,
            plan=self.plan,
            start_date=timezone.localdate() + timedelta(days=2),
            end_date=timezone.localdate() + timedelta(days=32),
            status=MemberPackage.Status.ACTIVE,
        )
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1008"}, format="json")
        self.assertEqual(res.data["status"], "REJECTED")
        self.assertEqual(res.data["reject_reason_label"], "Chưa có gói đang hoạt động.")

    def test_only_pt_package_rejected(self):
        member = self._create_member(code="FC-1009")
        MemberPackage.objects.create(
            member=member,
            plan=self.pt_plan,
            start_date=timezone.localdate() - timedelta(days=1),
            end_date=timezone.localdate() + timedelta(days=10),
            status=MemberPackage.Status.ACTIVE,
        )
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1009"}, format="json")
        self.assertEqual(res.data["status"], "REJECTED")
        self.assertEqual(res.data["reject_reason_label"], "Chưa có gói đang hoạt động.")

    def test_current_membership_plus_future_pt_package_checkin_success(self):
        member = self._create_member(code="FC-1010")
        self._create_active_package(member)
        MemberPackage.objects.create(
            member=member,
            plan=self.pt_plan,
            start_date=timezone.localdate() + timedelta(days=1),
            end_date=timezone.localdate() + timedelta(days=61),
            status=MemberPackage.Status.ACTIVE,
        )
        res = self.client.post(reverse("receptionist-check-in"), {"input_value": "FC-1010"}, format="json")
        self.assertEqual(res.data["status"], "VALID")


class ManagerAttendanceApiTests(APITestCase):
    def setUp(self):
        User=get_user_model()
        self.manager=User.objects.create_user(username='mgr',password='123456')
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name='Manager')
        self.reception=User.objects.create_user(username='rcp',password='123456')
        UserProfile.objects.create(user=self.reception, role=UserRole.RECEPTIONIST, full_name='Reception')
        self.member=Member.objects.create(member_code='FC-M1', full_name='A', phone='0901', status='ACTIVE')
        now=timezone.now()
        AttendanceLog.objects.create(input_value='0901', member_identifier='FC-M1', member_name='A', member_code='FC-M1', check_in_time=now, status='VALID', note='ok')
        AttendanceLog.objects.create(input_value='0901', member_identifier='FC-M1', member_name='A', member_code='FC-M1', check_in_time=now, status='REJECTED', reject_reason_label='Gói đang bảo lưu', note='x')
        Entitlement.objects.create(
            member_id='1', member_name='A', member_code='FC-M1',
            entitlement_type=EntitlementType.GYM_ACCESS, source_type='PLAN', source_ref='Premium',
            total_qty=30, used_qty=5, remaining_qty=25, unit='ngày',
            status=EntitlementStatus.ACTIVE, effective_date=timezone.localdate()-timedelta(days=2), expiry_date=timezone.localdate()+timedelta(days=20)
        )


    def test_summary_anonymous_401(self):
        res=self.client.get(reverse('manager-attendance-summary'))
        self.assertEqual(res.status_code,401)

    def test_summary_receptionist_403(self):
        self.client.force_authenticate(self.reception)
        self.assertEqual(self.client.get(reverse('manager-attendance-summary')).status_code,403)

    def test_summary_manager_200_and_counts(self):
        self.client.force_authenticate(self.manager)
        res=self.client.get(reverse('manager-attendance-summary'))
        self.assertEqual(res.status_code,200)
        self.assertEqual(res.data['checkins_today'],2)
        self.assertGreaterEqual(res.data['attention_members_count'],1)

    def test_logs_filters(self):
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get(reverse('manager-attendance-logs'), {'q':'FC-M1'}).status_code,200)
        self.assertEqual(self.client.get(reverse('manager-attendance-logs'), {'status':'VALID'}).data['count'],1)

    def test_detail_rejections_attention_no_mutate(self):
        self.client.force_authenticate(self.manager)
        before=AttendanceLog.objects.count()
        row=AttendanceLog.objects.first()
        detail_res=self.client.get(reverse('manager-attendance-log-detail', args=[row.id]))
        self.assertEqual(detail_res.status_code,200)
        self.assertEqual(detail_res.data['gym_access']['remaining_qty'],25)
        self.assertTrue(any(v['label']=='Quyền vào phòng còn hiệu lực' and v['passed'] for v in detail_res.data['validation']))
        rej=self.client.get(reverse('manager-attendance-rejections')).data
        self.assertEqual(rej['count'],1)
        self.assertIn('debt_amount', rej['results'][0])
        self.assertIn('freeze_active', rej['results'][0])
        self.assertEqual(self.client.get(reverse('manager-attendance-attention-members')).status_code,200)
        self.assertEqual(AttendanceLog.objects.count(), before)


class ReceptionistDeskWorkflowTests(APITestCase):
    def setUp(self):
        self.User = get_user_model()
        self.receptionist = self.User.objects.create_user(username="desk_letan", password="123456", email="desk@fitcore.vn")
        UserProfile.objects.create(user=self.receptionist, role=UserRole.RECEPTIONIST, full_name="Nguyễn Hà Anh", employee_code="NV-0012")
        from sales.models import StaffProfile, Payment
        StaffProfile.objects.create(user=self.receptionist, staff_code="NV-0012", full_name="Nguyễn Hà Anh", role=StaffProfile.Role.RECEPTIONIST, status=StaffProfile.Status.ACTIVE, branch_name="Cơ sở chính")
        self.manager = self.User.objects.create_user(username="desk_manager", password="123456")
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name="Quản lý")
        self.pt = self.User.objects.create_user(username="desk_pt", password="123456")
        UserProfile.objects.create(user=self.pt, role=UserRole.PT, full_name="PT")
        self.plan = Plan.objects.create(name="Premium 6 tháng", price=1800000, duration_days=180, status="ACTIVE")
        from sales.models import PlanBenefit
        PlanBenefit.objects.create(plan=self.plan, benefit_type=PlanBenefit.BenefitType.GYM_ACCESS, quantity=180, unit="ngày")
        self.member = Member.objects.create(member_code="FC-DESK", full_name="Lê Khánh", phone="0909000001", status="ACTIVE")
        self.package = MemberPackage.objects.create(member=self.member, plan=self.plan, start_date=timezone.localdate() - timedelta(days=1), end_date=timezone.localdate() + timedelta(days=30), status=MemberPackage.Status.ACTIVE)
        Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.GYM_ACCESS, total_qty=180, used_qty=0, remaining_qty=180, unit="ngày", status=EntitlementStatus.ACTIVE, effective_date=timezone.localdate() - timedelta(days=1), expiry_date=timezone.localdate() + timedelta(days=30))
        self.client.force_authenticate(self.receptionist)

    def _open_shift(self):
        from shifts.models import Shift
        return Shift.objects.create(code="SHIFT-DESK-A", name="Ca A", opened_by=self.receptionist, opened_at=timezone.now(), opening_cash_amount=1000000, status=Shift.Status.OPEN)

    def test_seed_receptionist_desk_demo_creates_documented_staff_logins_when_missing(self):
        self.User.objects.filter(username__in=["manager01", "letan01", "pt01"]).delete()
        call_command("seed_receptionist_desk_demo", force=True)
        for username, role in [("manager01", UserRole.MANAGER), ("letan01", UserRole.RECEPTIONIST), ("pt01", UserRole.PT)]:
            user = self.User.objects.get(username=username)
            self.assertTrue(user.check_password("123456"))
            self.assertEqual(user.profile.role, role)
            login = self.client.post(reverse("staff-login"), {"identifier": username, "password": "123456"}, format="json")
            self.assertEqual(login.status_code, 200)

    def test_seed_receptionist_desk_demo_does_not_reset_existing_staff_passwords(self):
        existing = []
        for username, role in [("manager01", UserRole.MANAGER), ("letan01", UserRole.RECEPTIONIST), ("pt01", UserRole.PT)]:
            user = self.User.objects.create_user(username=username, password="custom-secret", email=f"{username}@fitcore.local")
            UserProfile.objects.create(user=user, role=role, full_name="Nhân sự hiện hữu")
            existing.append(user)
        call_command("seed_receptionist_desk_demo", force=True)
        for user in existing:
            user.refresh_from_db()
            self.assertTrue(user.check_password("custom-secret"))
            self.assertFalse(user.check_password("123456"))

    def test_context_returns_logged_in_staff_and_anonymous_is_401(self):
        res = self.client.get(reverse("receptionist-desk-context"))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["staff"]["staff_code"], "NV-0012")
        self.assertEqual(res.data["staff"]["role_label"], "Lễ tân")
        self.assertEqual(res.data["staff"]["full_name"], "Nguyễn Hà Anh")
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(reverse("receptionist-desk-context")).status_code, 401)

    def test_staff_display_prefers_profile_full_name_when_staff_name_is_username(self):
        self.receptionist.staff_profile.full_name = self.receptionist.username
        self.receptionist.staff_profile.save(update_fields=["full_name", "updated_at"])
        res = self.client.get(reverse("receptionist-desk-context"))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["staff"]["full_name"], "Nguyễn Hà Anh")

    def test_pt_forbidden_and_manager_allowed(self):
        self.client.force_authenticate(self.pt)
        self.assertEqual(self.client.get(reverse("receptionist-desk-context")).status_code, 403)
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get(reverse("receptionist-desk-context")).status_code, 200)

    def test_open_shift_blocks_second_open_shift_and_close_sets_close_record(self):
        res = self.client.post(reverse("receptionist-desk-open-shift"), {"name": "Ca A", "opening_cash": "1000000"}, format="json")
        self.assertEqual(res.status_code, 201)
        res2 = self.client.post(reverse("receptionist-desk-open-shift"), {"name": "Ca B", "opening_cash": "1"}, format="json")
        self.assertEqual(res2.status_code, 400)
        shift_id = res.data["current_shift"]["id"]
        close = self.client.post(reverse("receptionist-desk-close-shift"), {"shift_id": shift_id, "closing_cash": "1000000"}, format="json")
        self.assertEqual(close.status_code, 200)
        from shifts.models import ShiftClose
        record = ShiftClose.objects.get(shift_id=shift_id)
        self.assertEqual(record.closed_by, self.receptionist)
        self.assertEqual(int(record.variance_amount), 0)

    def test_summary_recent_confirm_transactions_alerts_queue_and_logs_are_db_backed(self):
        from attendance.models import ReceptionQueueItem
        from sales.models import InvoiceItem, Payment
        shift = self._open_shift()
        invoice = Invoice.objects.create(member=self.member, total_amount=1800000, paid_amount=1800000, status=Invoice.Status.PAID)
        InvoiceItem.objects.create(invoice=invoice, plan=self.plan, item_type=InvoiceItem.ItemType.PACKAGE, name=self.plan.name, quantity=1, unit_price=1800000, line_total=1800000)
        Payment.objects.create(invoice=invoice, amount=1800000, method=Payment.Method.CASH, shift=shift, shift_label=shift.name)
        confirm = self.client.post(reverse("receptionist-desk-checkin-confirm"), {"input_value": "FC-DESK"}, format="json")
        self.assertEqual(confirm.status_code, 201)
        log = AttendanceLog.objects.get(id=confirm.data["attendance_id"])
        self.assertEqual(log.checked_by, self.receptionist)
        self.assertEqual(log.shift, shift)
        self.assertGreaterEqual(self.client.get(reverse("receptionist-desk-production-summary")).data["shift_transactions"], 1)
        self.assertEqual(self.client.get(reverse("receptionist-desk-recent-checkins")).data["results"][0]["shift_code"], shift.code)
        self.assertEqual(self.client.get(reverse("receptionist-desk-transactions")).data["results"][0]["invoice_code"].startswith("HD-"), True)
        self.assertIn("results", self.client.get(reverse("receptionist-desk-alerts")).data)
        queue = self.client.post(reverse("receptionist-desk-queue"), {"member_code": "FC-DESK", "request_type": "RENEW_PACKAGE"}, format="json")
        self.assertEqual(queue.status_code, 201)
        self.assertEqual(ReceptionQueueItem.objects.count(), 1)
        self.assertIn("results", self.client.get(reverse("receptionist-desk-activity-logs")).data)

    def test_duplicate_validate_and_confirm_are_rejected_server_side(self):
        shift = self._open_shift()
        AttendanceLog.objects.create(input_value="FC-DESK", member_identifier="FC-DESK", member_name=self.member.full_name, member_code=self.member.member_code, checked_by=self.receptionist, shift=shift, check_in_time=timezone.now(), status="VALID", reject_reason_label="Hội viên hợp lệ")
        preview = self.client.post(reverse("receptionist-desk-checkin-validate"), {"input_value": "FC-DESK"}, format="json")
        self.assertEqual(preview.status_code, 200)
        self.assertFalse(preview.data["can_checkin"])
        self.assertEqual(preview.data["message"], "Đã check-in trong 4 giờ qua")
        before = AttendanceLog.objects.count()
        confirm = self.client.post(reverse("receptionist-desk-checkin-confirm"), {"input_value": "FC-DESK"}, format="json")
        self.assertEqual(confirm.status_code, 400)
        self.assertEqual(confirm.data["result"], "REJECTED")
        self.assertEqual(AttendanceLog.objects.count(), before)


    def test_validate_checkin_returns_aggregated_entitlements(self):
        today = timezone.localdate()
        for _ in range(4):
            Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.GYM_ACCESS, total_qty=180, used_qty=0, remaining_qty=180, unit="ngày", status=EntitlementStatus.ACTIVE, effective_date=today, expiry_date=today + timedelta(days=180))
        Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.PT_SESSION, total_qty=24, used_qty=0, remaining_qty=24, unit="buổi", status=EntitlementStatus.ACTIVE, effective_date=today, expiry_date=today + timedelta(days=30))
        Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.PT_SESSION, total_qty=24, used_qty=1, remaining_qty=23, unit="buổi", status=EntitlementStatus.ACTIVE, effective_date=today, expiry_date=today + timedelta(days=40))
        Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.GROUP_CLASS, total_qty=24, used_qty=0, remaining_qty=24, unit="buổi", status=EntitlementStatus.ACTIVE, effective_date=today, expiry_date=today + timedelta(days=30))
        Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.GROUP_CLASS, total_qty=48, used_qty=0, remaining_qty=48, unit="buổi", status=EntitlementStatus.ACTIVE, effective_date=today, expiry_date=today + timedelta(days=50))
        Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.BODY_METRICS, total_qty=12, used_qty=0, remaining_qty=12, unit="lần", status=EntitlementStatus.ACTIVE, effective_date=today, expiry_date=today + timedelta(days=30))
        Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type=EntitlementType.BODY_METRICS, total_qty=6, used_qty=0, remaining_qty=6, unit="lần", status=EntitlementStatus.ACTIVE, effective_date=today, expiry_date=today + timedelta(days=40))
        res = self.client.post(reverse("receptionist-desk-checkin-validate"), {"input_value": "FC-DESK"}, format="json")
        self.assertEqual(res.status_code, 200)
        summary = {row["type"]: row for row in res.data["entitlements_summary"]}
        self.assertEqual(summary[EntitlementType.GYM_ACCESS]["remaining"], 180)
        self.assertEqual(summary[EntitlementType.GYM_ACCESS]["expiry_date"], today + timedelta(days=180))
        self.assertNotEqual(summary[EntitlementType.GYM_ACCESS]["remaining"], 720)
        self.assertEqual(summary[EntitlementType.PT_SESSION]["remaining"], 47)
        self.assertEqual(summary[EntitlementType.PT_SESSION]["breakdown_count"], 2)
        self.assertEqual(summary[EntitlementType.GROUP_CLASS]["remaining"], 72)
        self.assertEqual(summary[EntitlementType.GROUP_CLASS]["breakdown_count"], 2)
        self.assertEqual(summary[EntitlementType.BODY_METRICS]["remaining"], 18)
        self.assertEqual(summary[EntitlementType.BODY_METRICS]["breakdown_count"], 2)
        self.assertEqual(len([row for row in res.data["entitlements_summary"] if row["type"] == EntitlementType.PT_SESSION]), 1)


    def test_current_package_payload_shows_single_membership_end_date(self):
        res = self.client.post(reverse("receptionist-desk-checkin-validate"), {"input_value": "FC-DESK"}, format="json")
        self.assertEqual(res.status_code, 200)
        package = res.data["current_package"]
        self.assertEqual(package["name"], "Premium 6 tháng")
        self.assertEqual(package["package_display_label"], "Premium 6 tháng")
        self.assertEqual(package["active_membership_count"], 1)
        self.assertEqual(package["latest_membership_end_date"], self.package.end_date)

    def test_current_package_payload_marks_renewed_membership_without_changing_entitlements(self):
        renewed_package = MemberPackage.objects.create(
            member=self.member,
            plan=self.plan,
            start_date=self.package.end_date + timedelta(days=1),
            end_date=self.package.end_date + timedelta(days=180),
            status=MemberPackage.Status.ACTIVE,
        )
        res = self.client.post(reverse("receptionist-desk-checkin-validate"), {"input_value": "FC-DESK"}, format="json")
        self.assertEqual(res.status_code, 200)
        package = res.data["current_package"]
        self.assertEqual(package["name"], "Premium 6 tháng")
        self.assertIn("đã gia hạn", package["package_display_label"])
        self.assertEqual(package["active_membership_count"], 2)
        self.assertEqual(package["latest_membership_end_date"], renewed_package.end_date)

    def test_current_shift_name_is_derived_from_code_when_name_is_mismatched(self):
        from shifts.models import Shift
        Shift.objects.create(code="SHIFT-20260530-C", name="Ca A", opened_by=self.receptionist, opened_at=timezone.now(), scheduled_start_time=time(18, 0), scheduled_end_time=time(22, 0), opening_cash_amount=1000000, status=Shift.Status.OPEN)
        context = self.client.get(reverse("receptionist-desk-context"))
        summary = self.client.get(reverse("receptionist-desk-production-summary"))
        self.assertEqual(context.data["current_shift"]["name"], "Ca C")
        self.assertEqual(summary.data["current_shift_name"], "Ca C")
        self.assertEqual(summary.data["current_shift_time"], "18:00 - 22:00")

    def test_get_desk_endpoints_do_not_mutate_database(self):
        self._open_shift()
        before = AttendanceLog.objects.count()
        self.client.get(reverse("receptionist-desk-context"))
        self.client.get(reverse("receptionist-desk-production-summary"))
        self.client.get(reverse("receptionist-desk-recent-checkins"))
        self.client.get(reverse("receptionist-desk-alerts"))
        self.client.get(reverse("receptionist-desk-transactions"))
        self.client.get(reverse("receptionist-desk-activity-logs"))
        self.assertEqual(AttendanceLog.objects.count(), before)

    def test_desk_hot_paths_do_not_select_new_member_profile_columns(self):
        from attendance.models import ReceptionQueueItem
        from sales.models import InvoiceItem, Payment

        shift = self._open_shift()
        invoice = Invoice.objects.create(member=self.member, total_amount=1800000, paid_amount=1800000, status=Invoice.Status.PAID)
        InvoiceItem.objects.create(invoice=invoice, plan=self.plan, item_type=InvoiceItem.ItemType.PACKAGE, name=self.plan.name, quantity=1, unit_price=1800000, line_total=1800000)
        Payment.objects.create(invoice=invoice, amount=1800000, method=Payment.Method.CASH, shift=shift, shift_label=shift.name)
        ReceptionQueueItem.objects.create(member=self.member, request_type=ReceptionQueueItem.RequestType.RENEW_PACKAGE, created_by=self.receptionist)

        with CaptureQueriesContext(connection) as captured:
            self.assertEqual(self.client.get(reverse("receptionist-desk-alerts")).status_code, 200)
            self.assertEqual(self.client.get(reverse("receptionist-desk-transactions")).status_code, 200)
            self.assertEqual(self.client.get(reverse("receptionist-desk-queue")).status_code, 200)

        sql = "\n".join(query["sql"] for query in captured.captured_queries).lower()
        self.assertNotIn('"date_of_birth"', sql)
        self.assertNotIn('"training_goal"', sql)
        self.assertNotIn('"archive_reason"', sql)

    def test_demo_login_accounts_preserved_if_present(self):
        from sales.models import StaffProfile
        for username, role in [("manager01", "MANAGER"), ("letan01", "RECEPTIONIST"), ("pt01", "PT")]:
            user = self.User.objects.filter(username=username).first()
            if not user:
                continue
            self.assertTrue(user.check_password("123456"))
            staff = StaffProfile.objects.filter(user=user).first()
            if staff:
                self.assertEqual(staff.role, role)
                self.assertEqual(staff.status, StaffProfile.Status.ACTIVE)
