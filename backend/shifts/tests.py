from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APITestCase

from identity.models import UserProfile, UserRole
from sales.models import Plan
from shifts.models import Shift, ShiftClose


class ShiftApiTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        self.user = get_user_model().objects.create_user(username="receptionist01", password="123456")
        self.manager = get_user_model().objects.create_user(username="manager01", password="123456")
        UserProfile.objects.create(user=self.user, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name="Quản lý")
        self.client.force_authenticate(user=self.user)

    def open_shift(self):
        return self.client.post("/api/v1/receptionist/shifts/open/", {"name": "Ca A", "opening_cash_amount": "1000000", "scheduled_start_time": "06:00", "scheduled_end_time": "14:00"}, format="json")

    def _create_pending_close(self):
        self.open_shift()
        plan = Plan.objects.first()
        self.client.post("/api/v1/receptionist/sell-package/", {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": "500000", "payment_method": "CASH", "sale_mode": "PARTIAL"}, format="json")
        shift = Shift.objects.get(status="OPEN")
        self.client.post("/api/v1/receptionist/shifts/close/", {"shift_id": shift.id, "counted_cash_amount": "1300000", "variance_reason": "Đếm thiếu tiền mặt"}, format="json")
        shift.refresh_from_db()
        return shift.close_record

    def test_open_shift_success(self):
        res = self.open_shift()
        self.assertEqual(res.status_code, 201)

    def test_pending_approvals_returns_pending_only(self):
        self._create_pending_close()
        self.client.force_authenticate(user=self.manager)
        res = self.client.get("/api/v1/manager/shifts/pending-approvals/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data["items"]), 1)
        self.assertEqual(res.data["items"][0]["status_label"], "Chờ quản lý duyệt")

    def test_approval_detail_returns_summary_and_cash_payments(self):
        close_record = self._create_pending_close()
        self.client.force_authenticate(user=self.manager)
        res = self.client.get(f"/api/v1/manager/shifts/{close_record.shift.id}/approval-detail/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("close_summary", res.data)
        self.assertIn("cash_payments", res.data)

    def test_approve_pending_success(self):
        close_record = self._create_pending_close()
        self.client.force_authenticate(user=self.manager)
        res = self.client.post(f"/api/v1/manager/shifts/{close_record.id}/approve/", {"manager_note": "Đã kiểm tra và xác nhận."}, format="json")
        self.assertEqual(res.status_code, 200)
        close_record.refresh_from_db()
        close_record.shift.refresh_from_db()
        self.assertEqual(close_record.status, ShiftClose.Status.APPROVED)
        self.assertEqual(close_record.shift.status, Shift.Status.CLOSED)
        self.assertEqual(close_record.approved_by_id, self.manager.id)
        self.assertIsNotNone(close_record.approved_at)

    def test_reject_pending_requires_note(self):
        close_record = self._create_pending_close()
        self.client.force_authenticate(user=self.manager)
        res = self.client.post(f"/api/v1/manager/shifts/{close_record.id}/reject/", {"manager_note": ""}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_reject_pending_success(self):
        close_record = self._create_pending_close()
        self.client.force_authenticate(user=self.manager)
        res = self.client.post(f"/api/v1/manager/shifts/{close_record.id}/reject/", {"manager_note": "Cần kiểm tra lại phiếu thu."}, format="json")
        self.assertEqual(res.status_code, 200)
        close_record.refresh_from_db()
        close_record.shift.refresh_from_db()
        self.assertEqual(close_record.status, ShiftClose.Status.REJECTED)
        self.assertEqual(close_record.shift.status, Shift.Status.PENDING_APPROVAL)

    def test_cannot_approve_or_reject_non_pending(self):
        self.open_shift()
        shift = Shift.objects.get(status="OPEN")
        self.client.post("/api/v1/receptionist/shifts/close/", {"shift_id": shift.id, "counted_cash_amount": "1000000", "variance_reason": ""}, format="json")
        close_record = shift.close_record
        self.client.force_authenticate(user=self.manager)
        approve_res = self.client.post(f"/api/v1/manager/shifts/{close_record.id}/approve/", {"manager_note": "ok"}, format="json")
        reject_res = self.client.post(f"/api/v1/manager/shifts/{close_record.id}/reject/", {"manager_note": "Không hợp lệ"}, format="json")
        self.assertEqual(approve_res.status_code, 400)
        self.assertEqual(reject_res.status_code, 400)

    def test_current_shift_expected_cash(self):
        self.open_shift()
        plan = Plan.objects.first()
        self.client.post("/api/v1/receptionist/sell-package/", {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": "500000", "payment_method": "CASH", "sale_mode": "PARTIAL"}, format="json")
        res = self.client.get("/api/v1/receptionist/shifts/current/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Decimal(res.data["expected_cash_amount"]), Decimal("1500000"))


class ShiftPermissionTests(APITestCase):
    def setUp(self):
        self.receptionist = get_user_model().objects.create_user(username="r_guard", password="123456")
        UserProfile.objects.create(user=self.receptionist, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.manager = get_user_model().objects.create_user(username="m_guard", password="123456")
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name="Quản lý")

    def test_anonymous_blocked_receptionist_api(self):
        res = self.client.get("/api/v1/receptionist/members/")
        self.assertEqual(res.status_code, 401)

    def test_receptionist_blocked_manager_approve(self):
        self.client.force_authenticate(user=self.receptionist)
        res = self.client.post("/api/v1/manager/shifts/1/approve/", {"manager_note": "ok"}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_manager_can_access_manager_apis(self):
        self.client.force_authenticate(user=self.manager)
        res = self.client.get("/api/v1/manager/shifts/pending-approvals/")
        self.assertEqual(res.status_code, 200)
