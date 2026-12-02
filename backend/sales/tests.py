from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connection
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from entitlements.models import Entitlement, UsageLedger
from identity.models import UserProfile, UserRole
from sales.models import Invoice, Member, MemberAuditLog, MemberPackage, Payment, Plan, PlanBenefit, CareTicket, CareTicketLog, ChurnRiskSnapshot, StaffProfile, StaffAuditLog
from sales.care_services import close_care_ticket_success
from sales.services import finalize_paid_invoice
from shifts.models import Shift


class SellPackageApiTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        self.user = get_user_model().objects.create_user(username="letan_sell", password="123456")
        UserProfile.objects.create(user=self.user, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.client.force_authenticate(user=self.user)
        self.client.post("/api/v1/receptionist/shifts/open/", {"name":"Ca A", "opening_cash_amount":"0"}, format="json")
        plan = Plan.objects.get(name="Premium 6 tháng")
        self.client.post("/api/v1/receptionist/sell-package/", {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "CASH"}, format="json")

    def test_get_members(self):
        response = self.client.get(reverse("sell-package-members"))
        self.assertEqual(response.status_code, 200)
        self.assertGreaterEqual(len(response.data["items"]), 3)

    def test_get_plans_with_benefits(self):
        response = self.client.get(reverse("sell-package-plans"))
        self.assertEqual(response.status_code, 200)
        self.assertGreaterEqual(len(response.data["items"]), 3)
        self.assertIn("benefits", response.data["items"][0])

    def test_paid_full_grants_entitlements_and_ledger(self):
        plan = Plan.objects.get(name="Premium 6 tháng")
        response = self.client.post(reverse("sell-package-create"), {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "CASH"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(Invoice.objects.latest("id").status, "PAID")
        self.assertEqual(Payment.objects.latest("id").method, "CASH")
        self.assertEqual(MemberPackage.objects.latest("id").status, "ACTIVE")
        self.assertGreater(Entitlement.objects.count(), 0)
        self.assertEqual(UsageLedger.objects.latest("id").action, "INITIAL_GRANT")

    def test_partial_is_pending_no_entitlement(self):
        plan = Plan.objects.get(name="Premium 6 tháng")
        before = Entitlement.objects.count()
        response = self.client.post(reverse("sell-package-create"), {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": "1000000", "payment_method": "TRANSFER", "sale_mode": "PARTIAL"}, format="json")
        print("DEBUG PARTIAL:", response.data)
        self.assertEqual(Invoice.objects.latest("id").status, "PARTIAL")
        self.assertEqual(MemberPackage.objects.latest("id").status, "PENDING")
        self.assertEqual(before, Entitlement.objects.count())

    def test_renewal_starts_next_day(self):
        plan = Plan.objects.get(name="Basic 1 tháng")
        active = MemberPackage.objects.filter(member__member_code="FC-RENEW", status="ACTIVE").first()
        before_id = MemberPackage.objects.order_by("-id").first().id
        self.client.post(reverse("sell-package-create"), {"member_code": "FC-RENEW", "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "CARD"}, format="json")
        new_pkg = MemberPackage.objects.filter(id__gt=before_id, member__member_code="FC-RENEW").latest("id")
        self.assertEqual(new_pkg.start_date, active.end_date + timedelta(days=1))

    def test_cash_note(self):
        plan = Plan.objects.get(name="Basic 1 tháng")
        response = self.client.post(reverse("sell-package-create"), {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "CASH"}, format="json")
        self.assertEqual(response.data["payment_note"], "Gắn với ca đang mở")

    def test_transfer_card_note(self):
        plan = Plan.objects.get(name="Basic 1 tháng")
        response = self.client.post(reverse("sell-package-create"), {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(response.data["payment_note"], "Không tính vào tiền mặt trong ca")

    def test_invalid_member_returns_400(self):
        plan = Plan.objects.get(name="Basic 1 tháng")
        response = self.client.post(
            reverse("sell-package-create"),
            {"member_code": "FC-NOT-EXIST", "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "CASH"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Không tìm thấy hội viên", response.data["detail"])

    def test_invalid_plan_returns_400(self):
        response = self.client.post(
            reverse("sell-package-create"),
            {"member_code": "FC-VALID", "plan_id": 999999, "paid_amount": "1000000", "payment_method": "CASH"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Không tìm thấy gói tập", response.data["detail"])

    def test_member_with_debt_is_blocked_and_no_invoice_created(self):
        plan = Plan.objects.get(name="Basic 1 tháng")
        before_count = Invoice.objects.count()
        response = self.client.post(
            reverse("sell-package-create"),
            {"member_code": "FC-DEBT", "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "TRANSFER"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["detail"], "Hội viên còn công nợ. Vui lòng thanh toán công nợ trước khi bán/gia hạn gói.")
        self.assertEqual(Invoice.objects.count(), before_count)

    def test_member_with_unpaid_invoice_is_blocked_and_no_invoice_created(self):
        plan = Plan.objects.get(name="Basic 1 tháng")
        member = Member.objects.get(member_code="FC-RENEW")
        Invoice.objects.create(member=member, total_amount=plan.price, paid_amount="0", status=Invoice.Status.UNPAID)
        before_count = Invoice.objects.count()
        response = self.client.post(
            reverse("sell-package-create"),
            {"member_code": member.member_code, "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "TRANSFER"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["detail"], "Hội viên còn công nợ. Vui lòng thanh toán công nợ trước khi bán/gia hạn gói.")
        self.assertEqual(Invoice.objects.count(), before_count)


class DebtPaymentApiTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        self.user = get_user_model().objects.create_user(username="letan_debt", password="123456")
        UserProfile.objects.create(user=self.user, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.client.force_authenticate(user=self.user)

    def test_pay_full_debt_success_cash_with_shift(self):
        self.client.post("/api/v1/receptionist/shifts/open/", {"name": "Ca A", "opening_cash_amount": "0"}, format="json")
        response = self.client.post("/api/v1/receptionist/members/FC-DEBT/pay-debt/", {"amount": "500000", "payment_method": "CASH", "note": "Thanh toán công nợ cũ"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["message"], "Đã ghi nhận thanh toán công nợ.")
        self.assertEqual(response.data["remaining_debt"], 0)
        self.assertEqual(Payment.objects.latest("id").method, "CASH")
        self.assertIsNotNone(Payment.objects.latest("id").shift)

    def test_partial_debt_payment_success(self):
        response = self.client.post("/api/v1/receptionist/members/FC-DEBT/pay-debt/", {"amount": "100000", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["remaining_debt"], 400000)

    def test_amount_greater_than_debt_rejected(self):
        response = self.client.post("/api/v1/receptionist/members/FC-DEBT/pay-debt/", {"amount": "500001", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_amount_non_positive_rejected(self):
        response = self.client.post("/api/v1/receptionist/members/FC-DEBT/pay-debt/", {"amount": "0", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_member_without_debt_rejected(self):
        response = self.client.post("/api/v1/receptionist/members/FC-VALID/pay-debt/", {"amount": "1000", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_cash_without_open_shift_rejected(self):
        response = self.client.post("/api/v1/receptionist/members/FC-DEBT/pay-debt/", {"amount": "100000", "payment_method": "CASH"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_transfer_without_open_shift_success(self):
        response = self.client.post("/api/v1/receptionist/members/FC-DEBT/pay-debt/", {"amount": "100000", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(Payment.objects.latest("id").shift)

    def test_legacy_debt_is_converted_to_opening_invoice(self):
        response = self.client.get("/api/v1/members/FC-DEBT/summary/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(int(response.data["payment_summary"]["total_debt"]), 500000)
        self.assertTrue(any(i["invoice_code"].startswith("INV-") for i in response.data["outstanding_invoices"]))

    def test_get_summary_with_legacy_debt_has_no_write_side_effect(self):
        member = Member.objects.get(member_code="FC-VALID")
        member.debt_amount = 500000
        member.save(update_fields=["debt_amount"])
        before_invoices = member.invoices.count()
        before_debt = int(member.debt_amount)
        response = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(response.status_code, 200)
        member.refresh_from_db()
        self.assertEqual(member.invoices.count(), before_invoices)
        self.assertEqual(int(member.debt_amount), before_debt)
        legacy_row = next((x for x in response.data["outstanding_invoices"] if x["invoice_code"] == "LEGACY-DEBT"), None)
        self.assertIsNotNone(legacy_row)
        self.assertEqual(int(response.data["payment_summary"]["total_debt"]), before_debt)

    def test_get_list_with_legacy_debt_has_no_write_side_effect(self):
        member = Member.objects.get(member_code="FC-VALID")
        member.debt_amount = 500000
        member.save(update_fields=["debt_amount"])
        before_invoices = member.invoices.count()
        self.client.get("/api/v1/members/")
        member.refresh_from_db()
        self.assertEqual(member.invoices.count(), before_invoices)
        self.assertEqual(int(member.debt_amount), 500000)

    def test_partial_invoice_debt_can_be_paid(self):
        member = Member.objects.get(member_code="FC-RENEW")
        inv = Invoice.objects.create(member=member, total_amount="1000000", paid_amount="500000", status=Invoice.Status.PARTIAL)
        res_sum = self.client.get("/api/v1/members/FC-RENEW/summary/")
        self.assertEqual(int(res_sum.data["payment_summary"]["total_debt"]), 500000)
        res_pay = self.client.post("/api/v1/receptionist/members/FC-RENEW/pay-debt/", {"amount": "500000", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(res_pay.status_code, 200)
        inv.refresh_from_db()
        self.assertEqual(inv.status, Invoice.Status.PAID)

    def test_pay_specific_invoice_and_member_detail_debt_state(self):
        member = Member.objects.get(member_code="FC-RENEW")
        selected = Invoice.objects.create(member=member, total_amount="600000", paid_amount="100000", status=Invoice.Status.PARTIAL)
        other = Invoice.objects.create(member=member, total_amount="400000", paid_amount="0", status=Invoice.Status.UNPAID)
        detail = self.client.get("/api/v1/receptionist/members/FC-RENEW/")
        self.assertEqual(detail.status_code, 200)
        self.assertTrue(detail.data["debt"]["can_pay_debt"])
        self.assertTrue(any(x["invoice_id"] == selected.id for x in detail.data["debt"]["unpaid_invoices"]))

        res_pay = self.client.post("/api/v1/receptionist/members/FC-RENEW/pay-debt/", {"invoice_id": selected.id, "amount": "300000", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(res_pay.status_code, 200)
        selected.refresh_from_db(); other.refresh_from_db()
        self.assertEqual(int(selected.paid_amount), 400000)
        self.assertEqual(selected.status, Invoice.Status.PARTIAL)
        self.assertEqual(int(other.paid_amount), 0)

    def test_specific_invoice_overpay_rejected(self):
        member = Member.objects.get(member_code="FC-RENEW")
        invoice = Invoice.objects.create(member=member, total_amount="200000", paid_amount="50000", status=Invoice.Status.PARTIAL)
        response = self.client.post("/api/v1/receptionist/members/FC-RENEW/pay-debt/", {"invoice_id": invoice.id, "amount": "200000", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(response.status_code, 400)
        invoice.refresh_from_db()
        self.assertEqual(int(invoice.paid_amount), 50000)

    def test_allocate_by_oldest_invoice_first(self):
        member = Member.objects.get(member_code="FC-RENEW")
        old = Invoice.objects.create(member=member, total_amount="300000", paid_amount="0", status=Invoice.Status.UNPAID)
        new = Invoice.objects.create(member=member, total_amount="400000", paid_amount="0", status=Invoice.Status.UNPAID)
        res = self.client.post("/api/v1/receptionist/members/FC-RENEW/pay-debt/", {"amount": "500000", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(res.status_code, 200)
        old.refresh_from_db(); new.refresh_from_db()
        self.assertEqual(old.status, Invoice.Status.PAID)
        self.assertEqual(int(new.paid_amount), 200000)

    def test_no_new_debt_invoice_created_when_outstanding_exists(self):
        member = Member.objects.get(member_code="FC-RENEW")
        before = Invoice.objects.count()
        Invoice.objects.create(member=member, total_amount="300000", paid_amount="0", status=Invoice.Status.UNPAID)
        self.client.post("/api/v1/receptionist/members/FC-RENEW/pay-debt/", {"amount": "100000", "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(Invoice.objects.count(), before + 1)

    def test_status_mismatch_but_remaining_positive_still_counted_as_debt(self):
        member = Member.objects.get(member_code="FC-RENEW")
        inv = Invoice.objects.create(member=member, total_amount="900000", paid_amount="300000", status=Invoice.Status.PAID)
        response = self.client.get("/api/v1/members/FC-RENEW/summary/")
        self.assertEqual(response.status_code, 200)
        codes = [x["invoice_code"] for x in response.data["outstanding_invoices"]]
        self.assertIn(f"INV-{inv.id}", codes)

    def test_after_paid_debt_can_sell_package(self):
        plan = Plan.objects.get(name="Premium 6 tháng")
        self.client.post("/api/v1/receptionist/members/FC-DEBT/pay-debt/", {"amount": "500000", "payment_method": "TRANSFER"}, format="json")
        response = self.client.post("/api/v1/receptionist/sell-package/", {"member_code": "FC-DEBT", "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(response.status_code, 200)

    def test_finalize_prefers_package_linked_to_invoice(self):
        member = Member.objects.get(member_code="FC-VALID")
        plan = Plan.objects.get(name="Basic 1 tháng")
        inv_a = Invoice.objects.create(member=member, total_amount=plan.price, paid_amount=plan.price, status=Invoice.Status.PAID)
        inv_b = Invoice.objects.create(member=member, total_amount=plan.price, paid_amount="0", status=Invoice.Status.UNPAID)
        inv_a.items.create(plan=plan, item_type="PACKAGE", name=plan.name, quantity=1, unit_price=plan.price, line_total=plan.price)
        pkg_a = MemberPackage.objects.create(member=member, plan=plan, invoice=inv_a, start_date=timezone.localdate(), end_date=timezone.localdate() + timedelta(days=29), status=MemberPackage.Status.PENDING)
        pkg_b = MemberPackage.objects.create(member=member, plan=plan, invoice=inv_b, start_date=timezone.localdate(), end_date=timezone.localdate() + timedelta(days=29), status=MemberPackage.Status.PENDING)
        finalize_paid_invoice(inv_a)
        pkg_a.refresh_from_db(); pkg_b.refresh_from_db()
        self.assertEqual(pkg_a.status, MemberPackage.Status.ACTIVE)
        self.assertEqual(pkg_b.status, MemberPackage.Status.PENDING)

    def test_finalize_fallback_only_uses_invoice_null(self):
        member = Member.objects.get(member_code="FC-VALID")
        plan = Plan.objects.get(name="Basic 1 tháng")
        inv_target = Invoice.objects.create(member=member, total_amount=plan.price, paid_amount=plan.price, status=Invoice.Status.PAID)
        inv_other = Invoice.objects.create(member=member, total_amount=plan.price, paid_amount="0", status=Invoice.Status.UNPAID)
        inv_target.items.create(plan=plan, item_type="PACKAGE", name=plan.name, quantity=1, unit_price=plan.price, line_total=plan.price)
        pkg_other = MemberPackage.objects.create(member=member, plan=plan, invoice=inv_other, start_date=timezone.localdate(), end_date=timezone.localdate() + timedelta(days=29), status=MemberPackage.Status.PENDING)
        pkg_null = MemberPackage.objects.create(member=member, plan=plan, invoice=None, start_date=timezone.localdate(), end_date=timezone.localdate() + timedelta(days=29), status=MemberPackage.Status.PENDING)
        finalize_paid_invoice(inv_target)
        pkg_other.refresh_from_db(); pkg_null.refresh_from_db()
        self.assertEqual(pkg_other.status, MemberPackage.Status.PENDING)
        self.assertEqual(pkg_null.status, MemberPackage.Status.ACTIVE)

    def test_finalize_idempotent_no_duplicate_entitlements(self):
        member = Member.objects.get(member_code="FC-VALID")


class ManagerOverviewApiTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        receptionist = get_user_model().objects.create_user(username="rcp", password="123456")
        manager = get_user_model().objects.create_user(username="mgr", password="123456")
        UserProfile.objects.create(user=receptionist, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        UserProfile.objects.create(user=manager, role=UserRole.MANAGER, full_name="Quản lý")
        self.receptionist = receptionist
        self.manager = manager

    def test_anonymous_get_overview_401(self):
        response = self.client.get("/api/v1/manager/overview/")
        self.assertEqual(response.status_code, 401)

    def test_receptionist_get_overview_403(self):
        self.client.force_authenticate(user=self.receptionist)
        response = self.client.get("/api/v1/manager/overview/")
        self.assertEqual(response.status_code, 403)

    def test_manager_get_overview_200_and_values(self):
        member = Member.objects.create(member_code="FC-TEST", full_name="Test Member", phone="0999999999", status="ACTIVE")
        Invoice.objects.create(member=member, total_amount=1000000, paid_amount=400000, status=Invoice.Status.PARTIAL)
        Shift.objects.create(code="SHIFT-PEND", name="Ca Test", opened_at=timezone.now(), status=Shift.Status.PENDING_APPROVAL)
        Entitlement.objects.create(
            member_id=str(member.id),
            member_name=member.full_name,
            member_code=member.member_code,
            entitlement_type="PT_SESSION",
            source_type="PLAN",
            total_qty=10,
            used_qty=8,
            remaining_qty=2,
            status="ACTIVE",
            effective_date=timezone.localdate(),
            expiry_date=timezone.localdate() + timedelta(days=1),
        )
        self.client.force_authenticate(user=self.manager)
        response = self.client.get("/api/v1/manager/overview/")
        self.assertEqual(response.status_code, 200)
        self.assertGreaterEqual(response.data["kpis"]["active_members"], 1)
        self.assertGreaterEqual(int(response.data["kpis"]["open_debt_amount"]), 600000)
        self.assertEqual(response.data["kpis"].get("pending_shift_approvals", 0), 1)
        self.assertEqual(response.data["kpis"]["open_care_tickets"], 0)
        self.assertIn("module_status", response.data)
        plan = Plan.objects.get(name="Premium 6 tháng")
        inv = Invoice.objects.create(member=member, total_amount=plan.price, paid_amount=plan.price, status=Invoice.Status.PAID)
        inv.items.create(plan=plan, item_type="PACKAGE", name=plan.name, quantity=1, unit_price=plan.price, line_total=plan.price)
        pkg = MemberPackage.objects.create(member=member, plan=plan, invoice=inv, start_date=timezone.localdate(), end_date=timezone.localdate() + timedelta(days=179), status=MemberPackage.Status.PENDING)
        finalize_paid_invoice(inv)
        first = Entitlement.objects.filter(source_ref=f"member_package:{pkg.id}").count()
        finalize_paid_invoice(inv)
        second = Entitlement.objects.filter(source_ref=f"member_package:{pkg.id}").count()
        self.assertEqual(first, second)


class Member360ApiTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        self.user = get_user_model().objects.create_user(username="letan_member", password="123456")
        UserProfile.objects.create(user=self.user, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.client.force_authenticate(user=self.user)
        self.client.post("/api/v1/receptionist/shifts/open/", {"name":"Ca A", "opening_cash_amount":"0"}, format="json")
        plan = Plan.objects.get(name="Premium 6 tháng")
        self.client.post("/api/v1/receptionist/sell-package/", {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": str(plan.price), "payment_method": "CASH"}, format="json")

    def test_get_members_list(self):
        response = self.client.get("/api/v1/members/")
        self.assertEqual(response.status_code, 200)
        self.assertGreaterEqual(len(response.data["items"]), 1)
        self.assertIn("status_label", response.data["items"][0])

    def test_get_member_summary(self):
        response = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["member"]["member_code"], "FC-VALID")

    def test_paid_member_has_entitlement(self):
        response = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(response.status_code, 200)
        self.assertGreaterEqual(len(response.data["entitlements"]), 1)

    def test_fc_renew_has_package_or_history(self):
        response = self.client.get("/api/v1/members/FC-RENEW/summary/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["current_package"] is None or response.data["current_package"]["name"])

    def test_not_found_member(self):
        response = self.client.get("/api/v1/members/FC-NOT-EXIST/summary/")
        self.assertEqual(response.status_code, 404)

    def test_recent_invoices_has_vn_label(self):
        response = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(response.status_code, 200)
        if response.data["recent_invoices"]:
            self.assertIn(response.data["recent_invoices"][0]["status_label"], ["Thanh toán hoàn tất", "Thanh toán một phần", "Chưa thanh toán"])

    def test_member_summary_entitlements_are_aggregated_and_filter_expired_and_zero_remaining(self):
        member = Member.objects.get(member_code="FC-VALID")
        today = timezone.localdate()
        Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type="PT_SESSION", source_type="PLAN", source_ref="t1", total_qty=5, used_qty=1, remaining_qty=4, unit="buổi", status="ACTIVE", effective_date=today, expiry_date=today + timedelta(days=10))
        Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type="PT_SESSION", source_type="PLAN", source_ref="t2", total_qty=3, used_qty=0, remaining_qty=3, unit="buổi", status="ACTIVE", effective_date=today, expiry_date=today + timedelta(days=20))
        Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type="PT_SESSION", source_type="PLAN", source_ref="expired", total_qty=9, used_qty=0, remaining_qty=9, unit="buổi", status="ACTIVE", effective_date=today - timedelta(days=20), expiry_date=today - timedelta(days=1))
        Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type="PT_SESSION", source_type="PLAN", source_ref="zero", total_qty=2, used_qty=2, remaining_qty=0, unit="buổi", status="ACTIVE", effective_date=today, expiry_date=today + timedelta(days=5))

        response = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(response.status_code, 200)
        pt_rows = [e for e in response.data["entitlements"] if e["display_label"] == "Buổi tập với PT" and e["unit"] == "buổi"]
        self.assertEqual(len(pt_rows), 1)
        row = pt_rows[0]
        self.assertEqual(int(row["remaining_qty"]), 7)
        self.assertEqual(int(row["total_qty"]), 8)
        self.assertEqual(int(row["used_qty"]), 1)
        self.assertEqual(row["status_label"], "Đang hoạt động")



    def test_receptionist_member360_entitlements_are_aggregated(self):
        member = Member.objects.create(member_code="FC-AGG", full_name="Member Aggregate", phone="0909000999", email="agg@example.com", status="ACTIVE")
        today = timezone.localdate()
        Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type="GYM_ACCESS", source_type="PLAN", source_ref="g1", total_qty=30, used_qty=5, remaining_qty=25, unit="ngày", status="ACTIVE", effective_date=today, expiry_date=today + timedelta(days=15))
        Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type="GYM_ACCESS", source_type="PLAN", source_ref="g2", total_qty=20, used_qty=2, remaining_qty=18, unit="ngày", status="ACTIVE", effective_date=today, expiry_date=today + timedelta(days=30))
        Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type="GYM_ACCESS", source_type="PLAN", source_ref="expired", total_qty=9, used_qty=0, remaining_qty=9, unit="ngày", status="ACTIVE", effective_date=today - timedelta(days=20), expiry_date=today - timedelta(days=1))
        Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type="GYM_ACCESS", source_type="PLAN", source_ref="zero", total_qty=5, used_qty=5, remaining_qty=0, unit="ngày", status="ACTIVE", effective_date=today, expiry_date=today + timedelta(days=5))
        Entitlement.objects.create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type="PT_SESSION", source_type="PLAN", source_ref="pt1", total_qty=4, used_qty=1, remaining_qty=3, unit="buổi", status="ACTIVE", effective_date=today, expiry_date=today + timedelta(days=10))

        response = self.client.get("/api/v1/receptionist/members/FC-AGG/")
        self.assertEqual(response.status_code, 200)
        gym_rows = [e for e in response.data["entitlements"] if e["display_label"] == "Vào phòng tập" and e["unit"] == "ngày"]
        self.assertEqual(len(gym_rows), 1)
        self.assertEqual(int(gym_rows[0]["remaining_qty"]), 43)
        self.assertEqual(int(gym_rows[0]["total_qty"]), 50)
        self.assertEqual(int(gym_rows[0]["used_qty"]), 7)
        self.assertEqual(gym_rows[0]["status_label"], "Đang hoạt động")
        pt_rows = [e for e in response.data["entitlements"] if e["display_label"] == "Buổi tập với PT" and e["unit"] == "buổi"]
        self.assertEqual(len(pt_rows), 1)

    def test_current_package_prefers_membership_over_pt_package(self):
        member = Member.objects.get(member_code="FC-VALID")
        today = timezone.localdate()
        premium = Plan.objects.get(name="Premium 6 tháng")
        pt = Plan.objects.get(name="PT Combo")
        MemberPackage.objects.create(member=member, plan=premium, start_date=today, end_date=today + timedelta(days=60), status="ACTIVE")
        MemberPackage.objects.create(member=member, plan=pt, start_date=today, end_date=today + timedelta(days=90), status="ACTIVE")

        summary = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(summary.status_code, 200)
        self.assertIsNotNone(summary.data["current_package"])
        self.assertEqual(summary.data["current_package"]["name"], "Premium 6 tháng")

    def test_current_package_prefers_effective_membership_over_future_membership(self):
        member = Member.objects.get(member_code="FC-VALID")
        member.packages.all().delete()
        today = timezone.localdate()
        premium = Plan.objects.get(name="Premium 6 tháng")
        MemberPackage.objects.create(member=member, plan=premium, start_date=today - timedelta(days=2), end_date=today + timedelta(days=10), status="ACTIVE")
        MemberPackage.objects.create(member=member, plan=premium, start_date=today + timedelta(days=11), end_date=today + timedelta(days=120), status="ACTIVE")

        summary = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(summary.status_code, 200)
        self.assertIsNotNone(summary.data["current_package"])
        self.assertEqual(summary.data["current_package"]["end_date"], today + timedelta(days=10))
        self.assertEqual(summary.data["membership_paid_until"], today + timedelta(days=120))

    def test_current_package_null_when_only_pt_package(self):
        member = Member.objects.get(member_code="FC-VALID")
        member.packages.all().delete()
        today = timezone.localdate()
        pt = Plan.objects.get(name="PT Combo")
        MemberPackage.objects.create(member=member, plan=pt, start_date=today, end_date=today + timedelta(days=30), status="ACTIVE")

        summary = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(summary.status_code, 200)
        self.assertIsNone(summary.data["current_package"])

    def test_member_list_current_package_name_uses_membership_only(self):
        member = Member.objects.get(member_code="FC-VALID")
        member.packages.all().delete()
        today = timezone.localdate()
        pt = Plan.objects.get(name="PT Combo")
        MemberPackage.objects.create(member=member, plan=pt, start_date=today, end_date=today + timedelta(days=30), status="ACTIVE")

        members = self.client.get("/api/v1/members/")
        row = next(r for r in members.data["items"] if r["member_code"] == "FC-VALID")
        self.assertEqual(row["current_package_name"], "Chưa có gói đang hoạt động")


    def test_entitlements_include_pt_combo_benefits_while_current_package_is_membership(self):
        pt = Plan.objects.get(name="PT Combo")
        self.client.post("/api/v1/receptionist/sell-package/", {"member_code": "FC-VALID", "plan_id": pt.id, "paid_amount": str(pt.price), "payment_method": "CARD"}, format="json")

        summary = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(summary.status_code, 200)
        self.assertIsNotNone(summary.data["current_package"])
        self.assertEqual(summary.data["current_package"]["name"], "Premium 6 tháng")
        labels = [e["display_label"] for e in summary.data["entitlements"]]
        self.assertIn("Buổi tập với PT", labels)

    def test_recent_checkins_has_result_label(self):
        response = self.client.get("/api/v1/members/FC-VALID/summary/")
        self.assertEqual(response.status_code, 200)
        if response.data["recent_checkins"]:
            self.assertIn(response.data["recent_checkins"][0]["result_label"], ["Thành công", "Bị từ chối"])


class ReceptionistInvoicesApiTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        self.user = get_user_model().objects.create_user(username="letan_invoice", password="123456")
        UserProfile.objects.create(user=self.user, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.client.force_authenticate(user=self.user)
        self.client.post("/api/v1/receptionist/shifts/open/", {"name": "Ca A", "opening_cash_amount": "0"}, format="json")
        plan = Plan.objects.get(name="Premium 6 tháng")
        self.client.post("/api/v1/receptionist/sell-package/", {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": "1000000", "payment_method": "TRANSFER", "sale_mode": "PARTIAL"}, format="json")
        self.invoice = Invoice.objects.latest("id")

    def test_list_and_detail_clamp_remaining_amount_to_zero(self):
        Invoice.objects.filter(id=self.invoice.id).update(paid_amount="15000000", total_amount="6000000", status="PAID")
        list_res = self.client.get("/api/v1/receptionist/invoices/")
        detail_res = self.client.get(f"/api/v1/receptionist/invoices/{self.invoice.id}/")
        row = next(i for i in list_res.data["items"] if i["id"] == self.invoice.id)
        self.assertEqual(int(row["remaining_amount"]), 0)
        self.assertEqual(int(detail_res.data["remaining_amount"]), 0)
        self.assertEqual(row["status_label"], "Đã thanh toán")

    def test_record_payment_overpay_rejected(self):
        response = self.client.post(f"/api/v1/receptionist/invoices/{self.invoice.id}/record-payment/", {"amount": "6000000", "method": "CARD"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["detail"], "Số tiền thanh toán vượt quá số tiền còn lại.")

    def test_list_date_from_date_to_filters_work(self):
        target_date = timezone.localdate() - timedelta(days=5)
        Invoice.objects.filter(id=self.invoice.id).update(created_at=timezone.now() - timedelta(days=5))

        in_range = self.client.get(f"/api/v1/receptionist/invoices/?date_from={target_date}&date_to={target_date}")
        self.assertTrue(any(item["id"] == self.invoice.id for item in in_range.data["items"]))

        out_of_range = self.client.get(f"/api/v1/receptionist/invoices/?date_from={timezone.localdate()}&date_to={timezone.localdate()}")
        self.assertFalse(any(item["id"] == self.invoice.id for item in out_of_range.data["items"]))


class SellPackageOverpayGuardTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        self.user = get_user_model().objects.create_user(username="letan_overpay", password="123456")
        UserProfile.objects.create(user=self.user, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.client.force_authenticate(user=self.user)
        self.client.post("/api/v1/receptionist/shifts/open/", {"name": "Ca A", "opening_cash_amount": "0"}, format="json")

    def test_sell_package_overpay_returns_400_and_no_invoice(self):
        plan = Plan.objects.get(name="Basic 1 tháng")
        before = Invoice.objects.count()
        response = self.client.post("/api/v1/receptionist/sell-package/", {"member_code": "FC-VALID", "plan_id": plan.id, "paid_amount": str(int(plan.price) + 1), "payment_method": "CASH"}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["detail"], "Số tiền thanh toán vượt quá tổng hóa đơn.")
        self.assertEqual(Invoice.objects.count(), before)

class SellPackageMultiLineTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        self.user = get_user_model().objects.create_user(username="letan_multi", password="123456")
        UserProfile.objects.create(user=self.user, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.client.force_authenticate(user=self.user)
        self.member_code = "FC-VALID"
        self.plan_a = Plan.objects.get(name="Premium 6 tháng")
        self.plan_b = Plan.objects.get(name="PT Combo")

    def test_old_payload_still_works(self):
        self.client.post("/api/v1/receptionist/shifts/open/", {"name": "Ca A", "opening_cash_amount": "0"}, format="json")
        res = self.client.post("/api/v1/receptionist/sell-package/", {"member_code": self.member_code, "plan_id": self.plan_a.id, "paid_amount": str(self.plan_a.price), "payment_method": "CASH"}, format="json")
        self.assertEqual(res.status_code, 200)

    def test_multiline_total_items_paid_status_and_entitlements(self):
        res = self.client.post("/api/v1/receptionist/sell-package/", {"member_code": self.member_code, "line_items": [{"plan_id": self.plan_a.id, "quantity": 1}, {"plan_id": self.plan_b.id, "quantity": 1}], "paid_amount": str(self.plan_a.price + self.plan_b.price), "payment_method": "TRANSFER"}, format="json")
        self.assertEqual(res.status_code, 200)
        inv = Invoice.objects.latest("id")
        self.assertEqual(inv.status, "PAID")
        self.assertEqual(int(inv.total_amount), int(self.plan_a.price + self.plan_b.price))
        self.assertEqual(inv.items.count(), 2)
        self.assertEqual(MemberPackage.objects.filter(member__member_code=self.member_code, id__gt=0).count() > 0, True)
        self.assertGreater(Entitlement.objects.filter(member_code=self.member_code).count(), 0)

    def test_multiline_membership_and_pt_combo_allocate_dates_independently(self):
        today = timezone.localdate()
        member = Member.objects.get(member_code=self.member_code)
        MemberPackage.objects.create(
            member=member,
            plan=self.plan_a,
            start_date=today - timedelta(days=10),
            end_date=today + timedelta(days=20),
            status=MemberPackage.Status.ACTIVE,
        )

        res = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {
                "member_code": self.member_code,
                "line_items": [{"plan_id": self.plan_a.id, "quantity": 1}, {"plan_id": self.plan_b.id, "quantity": 1}],
                "paid_amount": str(self.plan_a.price + self.plan_b.price),
                "payment_method": "TRANSFER",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        created = MemberPackage.objects.filter(member=member).order_by("-id")[:2]
        premium_pkg = next(p for p in created if p.plan.plan_kind == Plan.PlanKind.MEMBERSHIP)
        pt_pkg = next(p for p in created if p.plan.plan_kind == Plan.PlanKind.PT_PACKAGE)
        self.assertEqual(premium_pkg.start_date, today + timedelta(days=21))
        self.assertEqual(pt_pkg.start_date, today)
        self.assertLessEqual(pt_pkg.start_date, premium_pkg.start_date)

    def test_membership_renewal_chains_after_existing_membership(self):
        today = timezone.localdate()
        member = Member.objects.get(member_code=self.member_code)
        existing = MemberPackage.objects.create(
            member=member,
            plan=self.plan_a,
            start_date=today - timedelta(days=5),
            end_date=today + timedelta(days=30),
            status=MemberPackage.Status.ACTIVE,
        )

        res = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member_code, "plan_id": self.plan_a.id, "paid_amount": str(self.plan_a.price), "payment_method": "CARD"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        new_pkg = MemberPackage.objects.filter(member=member).latest("id")
        self.assertEqual(new_pkg.start_date, existing.end_date + timedelta(days=1))

    def test_pt_combo_does_not_change_membership_current_package(self):
        self.client.post("/api/v1/receptionist/shifts/open/", {"name":"Ca A", "opening_cash_amount":"0"}, format="json")
        premium_res = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member_code, "plan_id": self.plan_a.id, "paid_amount": str(self.plan_a.price), "payment_method": "CASH"},
            format="json",
        )
        self.assertEqual(premium_res.status_code, 200)
        res = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member_code, "plan_id": self.plan_b.id, "paid_amount": str(self.plan_b.price), "payment_method": "CARD"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        pt_pkg = MemberPackage.objects.filter(member__member_code=self.member_code, plan=self.plan_b).latest("id")
        self.assertEqual(pt_pkg.start_date, timezone.localdate())

        summary = self.client.get(f"/api/v1/members/{self.member_code}/summary/")
        self.assertEqual(summary.status_code, 200)
        self.assertIsNotNone(summary.data["current_package"])
        self.assertEqual(summary.data["current_package"]["name"], "Premium 6 tháng")

    def test_pt_combo_entitlement_only_pt_session(self):
        res = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member_code, "plan_id": self.plan_b.id, "paid_amount": str(self.plan_b.price), "payment_method": "CARD"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        labels = {e["benefit_type"] for e in res.data["entitlements"]}
        self.assertEqual(labels, {"PT_SESSION"})

    def test_premium_gym_access_unit_is_day(self):
        res = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member_code, "plan_id": self.plan_a.id, "paid_amount": str(self.plan_a.price), "payment_method": "CARD"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        ent = Entitlement.objects.filter(member_code=self.member_code, entitlement_type="GYM_ACCESS").latest("id")
        self.assertEqual(ent.unit, "ngày")

    def test_partial_creates_pending_without_entitlements(self):
        before = Entitlement.objects.count()
        res = self.client.post("/api/v1/receptionist/sell-package/", {"member_code": self.member_code, "line_items": [{"plan_id": self.plan_a.id, "quantity": 1}, {"plan_id": self.plan_b.id, "quantity": 1}], "paid_amount": "1000000", "payment_method": "CARD", "sale_mode": "PARTIAL"}, format="json")
        self.assertEqual(res.status_code, 200)
        inv = Invoice.objects.latest("id")
        self.assertEqual(inv.status, "PARTIAL")
        self.assertTrue(all(p.status == "PENDING" for p in MemberPackage.objects.filter(member__member_code=self.member_code).order_by("-id")[:2]))
        self.assertEqual(before, Entitlement.objects.count())

    def test_overpay_returns_400_no_invoice(self):
        before = Invoice.objects.count()
        res = self.client.post("/api/v1/receptionist/sell-package/", {"member_code": self.member_code, "line_items": [{"plan_id": self.plan_a.id, "quantity": 1}], "paid_amount": str(int(self.plan_a.price) + 1), "payment_method": "CARD"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Invoice.objects.count(), before)

    def test_cash_requires_open_shift_and_assigns_shift(self):
        no_shift = self.client.post("/api/v1/receptionist/sell-package/", {"member_code": self.member_code, "line_items": [{"plan_id": self.plan_a.id, "quantity": 1}], "paid_amount": str(self.plan_a.price), "payment_method": "CASH"}, format="json")
        self.assertEqual(no_shift.status_code, 400)
        self.client.post("/api/v1/receptionist/shifts/open/", {"name": "Ca B", "opening_cash_amount": "0"}, format="json")
        ok = self.client.post("/api/v1/receptionist/sell-package/", {"member_code": self.member_code, "line_items": [{"plan_id": self.plan_a.id, "quantity": 1}], "paid_amount": str(self.plan_a.price), "payment_method": "CASH"}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.assertIsNotNone(Payment.objects.latest("id").shift)

    def test_invoice_detail_has_items_vietnamese_label(self):
        self.client.post("/api/v1/receptionist/sell-package/", {"member_code": self.member_code, "line_items": [{"plan_id": self.plan_a.id, "quantity": 1}, {"plan_id": self.plan_b.id, "quantity": 1}], "paid_amount": "0", "payment_method": "CARD", "sale_mode": "DEBT"}, format="json")
        inv = Invoice.objects.latest("id")
        detail = self.client.get(f"/api/v1/receptionist/invoices/{inv.id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(len(detail.data["items"]), 2)
        self.assertIn("Gói", detail.data["items"][0]["item_type_label"])

class ManagerPlansApiTests(APITestCase):
    def setUp(self):
        from django.contrib.auth.models import User
        from identity.models import UserProfile, UserRole
        self.manager = User.objects.create_user(username='mgr-plans', password='x')
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER)
        self.receptionist = User.objects.create_user(username='rec-plans', password='x')
        UserProfile.objects.create(user=self.receptionist, role=UserRole.RECEPTIONIST)
        self.member = Member.objects.create(member_code='FC-P100', full_name='A', phone='0909999000')
        self.client.force_authenticate(self.manager)

    def test_manager_list_plans_success(self):
        Plan.objects.create(name='M1', price=1000, duration_days=30, status='ACTIVE', plan_kind=Plan.PlanKind.MEMBERSHIP)
        res = self.client.get('/api/v1/manager/plans/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data['items']), 1)

    def test_receptionist_forbidden(self):
        self.client.force_authenticate(self.receptionist)
        res = self.client.get('/api/v1/manager/plans/')
        self.assertEqual(res.status_code, 403)

    def test_create_plan_and_benefit_and_duplicate_name(self):
        payload = {'name':'Plan A','plan_kind':'MEMBERSHIP','price':'1000000','duration_days':30,'description':'d','status':'ACTIVE','benefits':[{'entitlement_type':'GYM_ACCESS','quantity':1,'unit':'ngày'}]}
        ok = self.client.post('/api/v1/manager/plans/', payload, format='json')
        self.assertEqual(ok.status_code, 201)
        self.assertEqual(PlanBenefit.objects.filter(plan_id=ok.data['id']).count(), 1)
        dup = self.client.post('/api/v1/manager/plans/', payload, format='json')
        self.assertEqual(dup.status_code, 400)

    def test_archive_keeps_member_package(self):
        plan = Plan.objects.create(name='To Archive', price=1000, duration_days=30, status='ACTIVE', plan_kind=Plan.PlanKind.MEMBERSHIP)
        MemberPackage.objects.create(member=self.member, plan=plan, start_date=timezone.localdate(), end_date=timezone.localdate()+timedelta(days=30), status=MemberPackage.Status.ACTIVE)
        res = self.client.post(f'/api/v1/manager/plans/{plan.id}/archive/')
        self.assertEqual(res.status_code, 200)
        plan.refresh_from_db()
        self.assertEqual(plan.status, 'ARCHIVED')
        self.assertEqual(MemberPackage.objects.filter(plan=plan).count(), 1)

    def test_archived_hidden_in_sell_package_list(self):
        Plan.objects.create(name='Active Plan', price=1000, duration_days=30, status='ACTIVE', plan_kind=Plan.PlanKind.MEMBERSHIP)
        Plan.objects.create(name='Archived Plan', price=1000, duration_days=30, status='ARCHIVED', plan_kind=Plan.PlanKind.MEMBERSHIP)
        res = self.client.get('/api/v1/receptionist/sell-package/plans/')
        names = [p['name'] for p in res.data['items']]
        self.assertIn('Active Plan', names)
        self.assertNotIn('Archived Plan', names)

class ManagerFinanceApiTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        self.manager = get_user_model().objects.create_user(username="manager_fin", password="123456")
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name="Manager")
        self.receptionist = get_user_model().objects.create_user(username="reception_fin", password="123456")
        UserProfile.objects.create(user=self.receptionist, role=UserRole.RECEPTIONIST, full_name="Le tan")

    def test_permissions(self):
        res = self.client.get('/api/v1/manager/finance/summary/')
        self.assertEqual(res.status_code, 401)
        self.client.force_authenticate(user=self.receptionist)
        self.assertEqual(self.client.get('/api/v1/manager/finance/summary/').status_code, 403)
        self.client.force_authenticate(user=self.manager)
        self.assertEqual(self.client.get('/api/v1/manager/finance/summary/').status_code, 200)

    def test_summary_and_revenue_month(self):
        self.client.force_authenticate(user=self.manager)
        member = Member.objects.first()
        inv = Invoice.objects.create(member=member, total_amount='500000', paid_amount='500000', status=Invoice.Status.PAID)
        Payment.objects.create(invoice=inv, amount='500000', method=Payment.Method.CASH)
        res = self.client.get('/api/v1/manager/finance/summary/')
        self.assertGreaterEqual(int(res.data['revenue_month']), 500000)

    def test_invoice_remaining_non_negative_and_detail_and_filters(self):
        self.client.force_authenticate(user=self.manager)
        member = Member.objects.first()
        inv = Invoice.objects.create(member=member, total_amount='200000', paid_amount='300000', status=Invoice.Status.PAID)
        item = inv.items.create(name='Test', item_type='OTHER', quantity=1, unit_price='200000', line_total='200000')
        pay = Payment.objects.create(invoice=inv, amount='300000', method=Payment.Method.CARD)
        list_res = self.client.get('/api/v1/manager/finance/invoices/')
        row = next(x for x in list_res.data['items'] if x['id'] == inv.id)
        self.assertEqual(int(row['remaining_amount']), 0)
        detail = self.client.get(f'/api/v1/manager/finance/invoices/{inv.id}/').data
        self.assertEqual(detail['items'][0]['id'], item.id)
        self.assertEqual(detail['payments'][0]['id'], pay.id)
        d = timezone.localdate().isoformat()
        self.assertEqual(self.client.get(f'/api/v1/manager/finance/invoices/?date_from={d}&date_to={d}').status_code, 200)

    def test_debt_list_only_unpaid_remaining(self):
        self.client.force_authenticate(user=self.manager)
        member = Member.objects.first()
        paid = Invoice.objects.create(member=member, total_amount='100000', paid_amount='100000', status=Invoice.Status.PAID)
        debt = Invoice.objects.create(member=member, total_amount='200000', paid_amount='50000', status=Invoice.Status.PARTIAL)
        rows = self.client.get('/api/v1/manager/finance/debts/').data['items']
        ids = [x['invoice_id'] for x in rows]
        self.assertIn(debt.id, ids)
        self.assertNotIn(paid.id, ids)

    def test_payments_search_by_invoice_code_and_member_code_and_text(self):
        self.client.force_authenticate(user=self.manager)
        member = Member.objects.first()
        inv = Invoice.objects.create(member=member, total_amount='100000', paid_amount='100000', status=Invoice.Status.PAID)
        Payment.objects.create(invoice=inv, amount='100000', method=Payment.Method.CASH)

        by_inv = self.client.get(f'/api/v1/manager/finance/payments/?q=INV-{inv.id}')
        self.assertEqual(by_inv.status_code, 200)
        self.assertTrue(any(x['invoice_code'] == f'INV-{inv.id}' for x in by_inv.data['items']))

        by_member = self.client.get(f'/api/v1/manager/finance/payments/?q={member.member_code}')
        self.assertEqual(by_member.status_code, 200)

        by_text = self.client.get('/api/v1/manager/finance/payments/?q=khong-co-ket-qua-xyz')
        self.assertEqual(by_text.status_code, 200)
        self.assertEqual(by_text.data['items'], [])

class FreezeWorkflowTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        User = get_user_model()
        self.receptionist = User.objects.create_user(username="freeze_rcp", password="123456")
        self.manager = User.objects.create_user(username="freeze_mgr", password="123456")
        UserProfile.objects.create(user=self.receptionist, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name="Quản lý")
        self.member = Member.objects.get(member_code="FC-VALID")
        self.plan = Plan.objects.get(name="Premium 6 tháng")
        self.pkg = MemberPackage.objects.create(member=self.member, plan=self.plan, start_date=timezone.localdate()-timedelta(days=3), end_date=timezone.localdate()+timedelta(days=30), status=MemberPackage.Status.ACTIVE)
        self.ent = Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type="GYM_ACCESS", source_type="PLAN", source_ref=f"member_package:{self.pkg.id}", total_qty=30, used_qty=1, remaining_qty=29, unit="ngày", status="ACTIVE", effective_date=timezone.localdate(), expiry_date=self.pkg.end_date)

    def test_freeze_workflow_and_permissions(self):
        self.client.force_authenticate(user=self.receptionist)
        create = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"start_date": str(timezone.localdate()), "end_date": str(timezone.localdate()+timedelta(days=2)), "reason": "Đi công tác", "note": "ghi chú"}, format="json")
        self.assertEqual(create.status_code, 201)
        freeze_id = create.data["id"]
        self.assertEqual(self.client.post(f"/api/v1/manager/freeze-requests/{freeze_id}/approve/").status_code, 403)
        self.assertEqual(self.client.post(f"/api/v1/manager/freeze-requests/{freeze_id}/reject/", {"note":"x"}, format="json").status_code, 403)
        self.assertEqual(self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"start_date": "2026-01-03", "end_date": "2026-01-01", "reason": "a"}, format="json").status_code, 400)
        self.assertEqual(self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"start_date": "2026-01-01", "end_date": "2026-01-02", "reason": ""}, format="json").status_code, 400)
        self.assertEqual(self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"start_date": str(timezone.localdate()+timedelta(days=1)), "end_date": str(timezone.localdate()+timedelta(days=1)), "reason": "trùng"}, format="json").status_code, 400)

        self.client.force_authenticate(user=self.manager)
        before_end = self.pkg.end_date
        before_exp = self.ent.expiry_date
        before_remain = self.ent.remaining_qty
        approve = self.client.post(f"/api/v1/manager/freeze-requests/{freeze_id}/approve/")
        self.assertEqual(approve.status_code, 200)
        self.pkg.refresh_from_db(); self.ent.refresh_from_db()
        self.assertEqual(self.pkg.end_date, before_end + timedelta(days=3))
        self.assertEqual(self.ent.expiry_date, before_exp + timedelta(days=3))
        self.assertEqual(self.ent.remaining_qty, before_remain)
        from sales.models import MembershipFreezeRequest
        pending_reject = MembershipFreezeRequest.objects.create(member=self.member, member_package=self.pkg, start_date=timezone.localdate()+timedelta(days=100), end_date=timezone.localdate()+timedelta(days=102), freeze_days=3, reason="b", status=MembershipFreezeRequest.Status.PENDING)
        self.client.force_authenticate(user=self.manager)
        self.assertEqual(self.client.post(f"/api/v1/manager/freeze-requests/{pending_reject.id}/reject/", {"note":"không hợp lệ"}, format="json").status_code, 200)

    def test_checkin_and_get_no_mutate_and_auth(self):
        self.client.force_authenticate(user=self.receptionist)
        freeze = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"start_date": str(timezone.localdate()), "end_date": str(timezone.localdate()+timedelta(days=1)), "reason": "Nghỉ"}, format="json").data
        self.client.force_authenticate(user=self.manager)
        self.client.post(f"/api/v1/manager/freeze-requests/{freeze['id']}/approve/")
        self.client.force_authenticate(user=self.receptionist)
        before = self.ent.remaining_qty
        checkin = self.client.post('/api/v1/receptionist/check-in/', {"input_value": self.member.member_code}, format='json')
        self.assertEqual(checkin.data.get("status"), "REJECTED")
        self.ent.refresh_from_db(); self.assertEqual(self.ent.remaining_qty, before)

        self.client.force_authenticate(user=self.manager)
        c1 = self.client.get('/api/v1/manager/freeze-requests/?status=PENDING&date_from=2026-01-01&date_to=2026-12-31')
        c2 = self.client.get(f"/api/v1/manager/members/{self.member.member_code}/")
        self.assertEqual(c1.status_code, 200); self.assertEqual(c2.status_code, 200)
        self.assertIn("freeze", c2.data)
        self.assertIn("history", c2.data["freeze"])
        from sales.models import MembershipFreezeRequest
        count_before = MembershipFreezeRequest.objects.count()
        self.client.get('/api/v1/manager/freeze-requests/')
        self.client.get(f"/api/v1/manager/members/{self.member.member_code}/")
        self.assertEqual(MembershipFreezeRequest.objects.count(), count_before)

        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get('/api/v1/manager/freeze-requests/').status_code, 401)

    def test_auto_select_membership_when_pt_also_active(self):
        pt = Plan.objects.get(name="PT Combo")
        MemberPackage.objects.create(member=self.member, plan=pt, start_date=timezone.localdate(), end_date=timezone.localdate()+timedelta(days=15), status=MemberPackage.Status.ACTIVE)
        self.client.force_authenticate(user=self.receptionist)
        res = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"start_date": str(timezone.localdate()+timedelta(days=4)), "end_date": str(timezone.localdate()+timedelta(days=5)), "reason": "nghỉ"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["package_name"], self.plan.name)

    def test_member_only_pt_package_rejected(self):
        self.pkg.status = MemberPackage.Status.EXPIRED
        self.pkg.save(update_fields=["status"])
        pt = Plan.objects.get(name="PT Combo")
        MemberPackage.objects.create(member=self.member, plan=pt, start_date=timezone.localdate(), end_date=timezone.localdate()+timedelta(days=15), status=MemberPackage.Status.ACTIVE)
        self.client.force_authenticate(user=self.receptionist)
        res = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"start_date": str(timezone.localdate()+timedelta(days=4)), "end_date": str(timezone.localdate()+timedelta(days=5)), "reason": "nghỉ"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["detail"], "Hội viên chưa có gói hội viên đang hoạt động để bảo lưu.")
        detail = self.client.get(f"/api/v1/receptionist/members/{self.member.member_code}/")
        self.assertFalse(detail.data["freeze"]["can_request_freeze"])
        self.assertEqual(detail.data["freeze"]["freeze_block_reason"], "Hội viên chưa có gói hội viên đang hoạt động để bảo lưu.")

    def test_pt_package_id_rejected_and_detail_has_freezable_packages(self):
        pt = Plan.objects.get(name="PT Combo")
        pt_pkg = MemberPackage.objects.create(member=self.member, plan=pt, start_date=timezone.localdate(), end_date=timezone.localdate()+timedelta(days=15), status=MemberPackage.Status.ACTIVE)
        self.client.force_authenticate(user=self.receptionist)
        res = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"member_package_id": pt_pkg.id, "start_date": str(timezone.localdate()+timedelta(days=6)), "end_date": str(timezone.localdate()+timedelta(days=7)), "reason": "nghỉ"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["detail"], "Chỉ có thể bảo lưu gói hội viên.")
        detail = self.client.get(f"/api/v1/receptionist/members/{self.member.member_code}/")
        self.assertEqual(detail.status_code, 200)
        freezable = detail.data["freezable_packages"]
        self.assertTrue(any(p["id"] == self.pkg.id for p in freezable))
        self.assertFalse(any(p["id"] == pt_pkg.id for p in freezable))

    def test_receptionist_member_detail_has_freeze_action_state(self):
        self.client.force_authenticate(user=self.receptionist)
        detail = self.client.get(f"/api/v1/receptionist/members/{self.member.member_code}/")
        self.assertEqual(detail.status_code, 200)
        self.assertTrue(detail.data["freeze"]["can_request_freeze"])
        self.assertIsNone(detail.data["freeze"]["freeze_block_reason"])
        self.assertTrue(any(p["id"] == self.pkg.id for p in detail.data["freeze"]["freezable_packages"]))
        self.assertTrue(detail.data["quick_action_flags"]["can_request_freeze"])

        create = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"start_date": str(timezone.localdate()+timedelta(days=8)), "end_date": str(timezone.localdate()+timedelta(days=9)), "reason": "Nghỉ ngắn ngày"}, format="json")
        self.assertEqual(create.status_code, 201)
        detail_after = self.client.get(f"/api/v1/receptionist/members/{self.member.member_code}/")
        self.assertFalse(detail_after.data["freeze"]["can_request_freeze"])
        self.assertEqual(detail_after.data["freeze"]["freeze_block_reason"], "Đã có yêu cầu bảo lưu chờ duyệt.")
        self.assertIsNotNone(detail_after.data["freeze"]["pending_freeze_request"])

class FreezeEarlyEndWorkflowTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        User = get_user_model()
        self.receptionist = User.objects.create_user(username="early_rcp", password="123456")
        self.manager = User.objects.create_user(username="early_mgr", password="123456")
        UserProfile.objects.create(user=self.receptionist, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name="Quản lý")
        self.member = Member.objects.get(member_code="FC-VALID")
        self.plan = Plan.objects.get(name="Premium 6 tháng")
        self.pkg = MemberPackage.objects.create(member=self.member, plan=self.plan, start_date=timezone.localdate()-timedelta(days=5), end_date=timezone.localdate()+timedelta(days=30), status=MemberPackage.Status.ACTIVE)
        self.ent = Entitlement.objects.create(member_id=str(self.member.id), member_name=self.member.full_name, member_code=self.member.member_code, entitlement_type="GYM_ACCESS", source_type="PLAN", source_ref=f"member_package:{self.pkg.id}", total_qty=30, used_qty=0, remaining_qty=30, unit="ngày", status="ACTIVE", effective_date=timezone.localdate(), expiry_date=self.pkg.end_date)
        self.client.force_authenticate(user=self.receptionist)
        freeze = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/", {"start_date": str(timezone.localdate()), "end_date": str(timezone.localdate()+timedelta(days=9)), "reason": "Nghỉ"}, format="json")
        self.freeze_id = freeze.data["id"]
        self.client.force_authenticate(user=self.manager)
        self.client.post(f"/api/v1/manager/freeze-requests/{self.freeze_id}/approve/")
        self.pkg.refresh_from_db(); self.ent.refresh_from_db()

    def test_end_request_validations_and_permissions(self):
        self.client.force_authenticate(user=self.receptionist)
        ok = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/{self.freeze_id}/end-requests/", {"requested_end_date": str(timezone.localdate()+timedelta(days=2)), "note": "Quay lại"}, format="json")
        self.assertEqual(ok.status_code, 201)
        dup = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/{self.freeze_id}/end-requests/", {"requested_end_date": str(timezone.localdate()+timedelta(days=2)), "note": "Quay lại"}, format="json")
        self.assertEqual(dup.status_code, 400)
        self.assertEqual(self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/{self.freeze_id}/end-requests/", {"requested_end_date": str(timezone.localdate()-timedelta(days=1))}, format="json").status_code, 400)
        self.assertEqual(self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/{self.freeze_id}/end-requests/", {"requested_end_date": str(timezone.localdate()+timedelta(days=40))}, format="json").status_code, 400)
        self.assertEqual(self.client.post(f"/api/v1/manager/freeze-end-requests/{ok.data['id']}/approve/").status_code, 403)

    def test_approve_reject_and_checkin_effects(self):
        self.client.force_authenticate(user=self.receptionist)
        created = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/{self.freeze_id}/end-requests/", {"requested_end_date": str(timezone.localdate()+timedelta(days=2)), "note": "Quay lại"}, format="json")
        end_id = created.data["id"]
        self.client.force_authenticate(user=self.manager)
        before_pkg_end = self.pkg.end_date
        before_expiry = self.ent.expiry_date
        approve = self.client.post(f"/api/v1/manager/freeze-end-requests/{end_id}/approve/")
        print("DEBUG FREEZE END:", approve.data)
        self.assertEqual(approve.status_code, 200)
        self.pkg.refresh_from_db(); self.ent.refresh_from_db()
        self.assertEqual(self.pkg.status, MemberPackage.Status.ACTIVE)
        self.assertLessEqual(self.pkg.end_date, before_pkg_end)
        self.assertLess(self.ent.expiry_date, before_expiry)
        self.assertEqual(self.ent.remaining_qty, 30)
        self.client.force_authenticate(user=self.receptionist)
        checkin = self.client.post('/api/v1/receptionist/check-in/', {"input_value": self.member.member_code}, format='json')
        self.assertEqual(checkin.data.get("status"), "VALID")

    def test_reject_requires_note_and_get_no_mutate(self):
        self.client.force_authenticate(user=self.receptionist)
        created = self.client.post(f"/api/v1/receptionist/members/{self.member.member_code}/freeze-requests/{self.freeze_id}/end-requests/", {"requested_end_date": str(timezone.localdate()+timedelta(days=2)), "note": "Quay lại"}, format="json")
        end_id = created.data["id"]
        self.client.force_authenticate(user=self.manager)
        self.assertEqual(self.client.post(f"/api/v1/manager/freeze-end-requests/{end_id}/reject/", {"note": ""}, format="json").status_code, 400)
        before_pkg_end = self.pkg.end_date
        before_expiry = self.ent.expiry_date
        self.assertEqual(self.client.post(f"/api/v1/manager/freeze-end-requests/{end_id}/reject/", {"note": "Không hợp lệ"}, format="json").status_code, 200)
        self.pkg.refresh_from_db(); self.ent.refresh_from_db()
        self.assertEqual(self.pkg.end_date, before_pkg_end)
        self.assertEqual(self.ent.expiry_date, before_expiry)
        c1 = self.client.get('/api/v1/manager/freeze-end-requests/?status=PENDING')
        c2 = self.client.get(f'/api/v1/receptionist/members/{self.member.member_code}/')
        self.assertEqual(c1.status_code, 200); self.assertEqual(c2.status_code, 200)
        self.assertIn('pending_end_requests', c2.data['freeze'])
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get('/api/v1/manager/freeze-end-requests/').status_code, 401)

class ManagerCareApiTests(APITestCase):
    def setUp(self):
        call_command("seed_sales_demo")
        User = get_user_model()
        self.manager = User.objects.create_user(username="mgr_care", password="123456")
        self.reception = User.objects.create_user(username="rcp_care", password="123456")
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name="Manager")
        UserProfile.objects.create(user=self.reception, role=UserRole.RECEPTIONIST, full_name="Reception")
        self.member = Member.objects.get(member_code="FC-VALID")

    def test_summary_permissions_and_200(self):
        self.assertEqual(self.client.get('/api/v1/manager/care/summary/').status_code, 401)
        self.client.force_authenticate(self.reception)
        self.assertEqual(self.client.get('/api/v1/manager/care/summary/').status_code, 403)
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get('/api/v1/manager/care/summary/').status_code, 200)

    def test_create_no_duplicate_and_filters(self):
        self.client.force_authenticate(self.manager)
        payload={"member_code": self.member.member_code, "reason":"DEBT", "risk_level":"HIGH", "note":"n"}
        r=self.client.post('/api/v1/manager/care/tickets/', payload, format='json')
        self.assertEqual(r.status_code, 201)
        r2=self.client.post('/api/v1/manager/care/tickets/', payload, format='json')
        self.assertEqual(r2.status_code, 400)
        lst=self.client.get('/api/v1/manager/care/tickets/', {'q': self.member.member_code, 'risk_level': 'HIGH'})
        self.assertEqual(lst.status_code, 200)
        self.assertGreaterEqual(lst.data['count'], 1)

    def test_detail_contact_patch_and_no_mutate_get(self):
        self.client.force_authenticate(self.manager)
        t=self.client.post('/api/v1/manager/care/tickets/', {"member_code": self.member.member_code, "reason":"LOW_ATTENDANCE", "risk_level":"MEDIUM"}, format='json').data
        before_logs = CareTicketLog.objects.count()
        d=self.client.get(f"/api/v1/manager/care/tickets/{t['id']}/")
        self.assertEqual(d.status_code, 200)
        self.assertEqual(CareTicketLog.objects.count(), before_logs)
        c=self.client.post(f"/api/v1/manager/care/tickets/{t['id']}/contact/", {"note":"called"}, format='json')
        self.assertEqual(c.status_code, 200)
        contacted_ticket = CareTicket.objects.get(id=t['id'])
        self.assertEqual(contacted_ticket.status, CareTicket.Status.IN_PROGRESS)
        self.assertIsNotNone(contacted_ticket.last_contacted_at)
        self.assertTrue(contacted_ticket.logs.filter(action=CareTicketLog.Action.CONTACTED).exists())
        p=self.client.patch(f"/api/v1/manager/care/tickets/{t['id']}/", {"status":"SUCCESSFUL","result_note":"ok"}, format='json')
        self.assertEqual(p.status_code, 200)
        self.assertIsNotNone(CareTicket.objects.get(id=t['id']).closed_at)

    def test_close_success_and_failed_endpoints_write_resolution_logs(self):
        self.client.force_authenticate(self.manager)
        ok = self.client.post('/api/v1/manager/care/tickets/', {"member_code": self.member.member_code, "reason":"EXPIRING_PACKAGE"}, format='json')
        success = self.client.post(f"/api/v1/manager/care/tickets/{ok.data['id']}/close-success/", {"resolution_note":"Đã gia hạn"}, format='json')
        self.assertEqual(success.status_code, 200)
        ticket = CareTicket.objects.get(id=ok.data['id'])
        self.assertEqual(ticket.status, CareTicket.Status.SUCCESSFUL)
        self.assertIsNotNone(ticket.resolved_at)
        self.assertTrue(ticket.logs.filter(action=CareTicketLog.Action.SUCCESS).exists())
        summary = self.client.get('/api/v1/manager/care/summary/')
        self.assertGreaterEqual(summary.data['successful_tickets'], 1)
        self.assertGreater(summary.data['success_rate'], 0)

        other = Member.objects.get(member_code="FC-RENEW")
        failed_ticket = self.client.post('/api/v1/manager/care/tickets/', {"member_code": other.member_code, "reason":"OTHER"}, format='json')
        failed = self.client.post(f"/api/v1/manager/care/tickets/{failed_ticket.data['id']}/close-failed/", {"resolution_note":"Chưa liên hệ được"}, format='json')
        self.assertEqual(failed.status_code, 200)
        ticket = CareTicket.objects.get(id=failed_ticket.data['id'])
        self.assertEqual(ticket.status, CareTicket.Status.FAILED)
        self.assertIsNotNone(ticket.resolved_at)
        self.assertTrue(ticket.logs.filter(action=CareTicketLog.Action.FAILED).exists())

    def test_overdue_ticket_is_marked_from_due_at(self):
        self.client.force_authenticate(self.manager)
        ticket = CareTicket.objects.create(member=self.member, ticket_code='CT-OVER', status=CareTicket.Status.NEW, reason=CareTicket.Reason.OTHER, due_at=timezone.now()-timedelta(days=1))
        response = self.client.get('/api/v1/manager/care/summary/')
        self.assertEqual(response.status_code, 200)
        ticket.refresh_from_db()
        self.assertEqual(ticket.status, CareTicket.Status.OVERDUE)
        listing = self.client.get('/api/v1/manager/care/tickets/', {'status': CareTicket.Status.OVERDUE})
        self.assertTrue(any(row['id'] == ticket.id and row['status_label'] == 'Quá hạn' for row in listing.data['results']))

    def test_risk_score_increases_with_no_checkin_debt_and_expiring_package(self):
        from attendance.models import AttendanceLog, AttendanceStatus
        from sales.care_services import calculate_member_churn_signals, calculate_risk_score
        AttendanceLog.objects.create(input_value=self.member.member_code, member_code=self.member.member_code, member_name=self.member.full_name, check_in_time=timezone.now()-timedelta(days=20), status=AttendanceStatus.VALID)
        member = self.member
        member.debt_amount = 200000
        member.save(update_fields=['debt_amount'])
        pkg = member.packages.order_by('-id').first()
        if not pkg:
            plan = Plan.objects.create(name='Care Test Plan', price=100000, duration_days=30, plan_kind=Plan.PlanKind.MEMBERSHIP)
            pkg = MemberPackage.objects.create(member=member, plan=plan, start_date=timezone.localdate()-timedelta(days=20), end_date=timezone.localdate()+timedelta(days=3), status=MemberPackage.Status.ACTIVE)
        else:
            pkg.end_date = timezone.localdate() + timedelta(days=3)
            pkg.status = MemberPackage.Status.ACTIVE
            pkg.save(update_fields=['end_date', 'status'])
        signals = calculate_member_churn_signals(member)
        score = calculate_risk_score(signals)
        self.assertGreaterEqual(score, 65)
        self.assertTrue(signals['has_debt'])
        self.assertLessEqual(signals['package_expiring_days'], 7)

    def test_scan_risk_creates_snapshot_and_skips_duplicate_ticket(self):
        from attendance.models import AttendanceLog, AttendanceStatus
        from sales.models import ChurnRiskSnapshot
        member = self.member
        member.debt_amount = 999000
        member.save(update_fields=['debt_amount'])
        AttendanceLog.objects.create(input_value=member.member_code, member_code=member.member_code, member_name=member.full_name, check_in_time=timezone.now()-timedelta(days=35), status=AttendanceStatus.VALID)
        self.client.force_authenticate(self.manager)
        first = self.client.post('/api/v1/manager/care/scan-risk/')
        second = self.client.post('/api/v1/manager/care/scan-risk/')
        self.assertEqual(first.status_code, 200)
        self.assertGreaterEqual(ChurnRiskSnapshot.objects.filter(member=member).count(), 1)
        self.assertGreaterEqual(first.data['created_tickets'], 1)
        self.assertGreaterEqual(second.data['skipped_duplicates'], 1)

    def test_detail_returns_cross_module_context(self):
        self.client.force_authenticate(self.manager)
        created = self.client.post('/api/v1/manager/care/tickets/', {"member_code": self.member.member_code, "reason":"LOW_ATTENDANCE"}, format='json')
        detail = self.client.get(f"/api/v1/manager/care/tickets/{created.data['id']}/")
        self.assertEqual(detail.status_code, 200)
        for key in ['member', 'package_context', 'debt_amount', 'attendance_context', 'entitlements', 'freeze', 'risk_signals', 'timeline_logs']:
            self.assertIn(key, detail.data)

    def test_analytics_and_activity_endpoints_are_read_only(self):
        self.client.force_authenticate(self.manager)
        created = self.client.post('/api/v1/manager/care/tickets/', {"member_code": self.member.member_code, "reason":"FREEZE"}, format='json')
        before_tickets = CareTicket.objects.count()
        before_logs = CareTicketLog.objects.count()
        urls = ['/api/v1/manager/care/reason-stats/', '/api/v1/manager/care/retention-stats/', '/api/v1/manager/care/activity-logs/', '/api/v1/manager/care/risk-members/', f"/api/v1/manager/care/tickets/{created.data['id']}/"]
        for url in urls:
            self.assertEqual(self.client.get(url).status_code, 200)
        self.assertEqual(CareTicket.objects.count(), before_tickets)
        self.assertEqual(CareTicketLog.objects.count(), before_logs)


class CareDemoSeedAndScanTests(APITestCase):
    def setUp(self):
        call_command("seed_care_demo", force=True)
        self.manager = get_user_model().objects.get(username="care_manager_demo")
        self.client.force_authenticate(self.manager)

    def test_seed_care_demo_is_idempotent(self):
        before_members = Member.objects.filter(member_code__startswith="FC-CARE-").count()
        before_staff = StaffProfile.objects.filter(staff_code__startswith="ST-CARE-").count()
        call_command("seed_care_demo", force=True)
        self.assertEqual(Member.objects.filter(member_code__startswith="FC-CARE-").count(), before_members)
        self.assertEqual(StaffProfile.objects.filter(staff_code__startswith="ST-CARE-").count(), before_staff)

    @override_settings(DEBUG=False)
    def test_seed_care_demo_requires_force_when_debug_false(self):
        with self.assertRaises(CommandError):
            call_command("seed_care_demo")
        call_command("seed_care_demo", force=True)

    def test_scan_creates_snapshots_and_tickets_for_real_care_signals(self):
        response = self.client.post('/api/v1/manager/care/scan-risk/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['scanned_members'], 5)
        self.assertEqual(response.data['snapshots_created'], 5)
        self.assertGreaterEqual(response.data['created_tickets'], 4)
        self.assertIn('message', response.data)
        self.assertEqual(ChurnRiskSnapshot.objects.filter(member__member_code__startswith='FC-CARE-').count(), 5)

    def test_scan_reason_selection_for_seed_cases_and_normal_member_skipped(self):
        self.client.post('/api/v1/manager/care/scan-risk/')
        reasons = dict(CareTicket.objects.filter(member__member_code__startswith='FC-CARE-', status__in=CareTicket.OPEN_STATUSES).values_list('member__member_code', 'reason'))
        print("DEBUG REASONS:", reasons)
        self.assertEqual(reasons['FC-CARE-001'], CareTicket.Reason.NO_CHECKIN)
        self.assertEqual(reasons['FC-CARE-002'], CareTicket.Reason.DEBT)
        self.assertEqual(reasons['FC-CARE-003'], CareTicket.Reason.PACKAGE_EXPIRING)
        self.assertEqual(reasons['FC-CARE-004'], CareTicket.Reason.REJECTED_CHECKIN)
        self.assertNotIn('FC-CARE-005', reasons)

    def test_scan_does_not_create_duplicate_open_ticket(self):
        first = self.client.post('/api/v1/manager/care/scan-risk/')
        second = self.client.post('/api/v1/manager/care/scan-risk/')
        self.assertGreaterEqual(first.data['created_tickets'], 4)
        self.assertEqual(second.data['created_tickets'], 0)
        self.assertGreaterEqual(second.data['skipped_duplicates'], 4)

    def test_scan_skips_recently_closed_same_member_reason(self):
        self.client.post('/api/v1/manager/care/scan-risk/')
        ticket = CareTicket.objects.get(member__member_code='FC-CARE-003', reason=CareTicket.Reason.PACKAGE_EXPIRING)
        close_care_ticket_success(ticket, actor=self.manager, note='Đã chăm sóc xong')
        second = self.client.post('/api/v1/manager/care/scan-risk/')
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.data['created_tickets'], 0)
        self.assertGreaterEqual(second.data['skipped_recently_closed'], 1)
        self.assertEqual(CareTicket.objects.filter(member__member_code='FC-CARE-003', reason=CareTicket.Reason.PACKAGE_EXPIRING).count(), 1)

    def test_reason_stats_activity_logs_and_detail_use_real_db_data(self):
        self.client.post('/api/v1/manager/care/scan-risk/')
        stats = self.client.get('/api/v1/manager/care/reason-stats/')
        logs = self.client.get('/api/v1/manager/care/activity-logs/')
        tickets = self.client.get('/api/v1/manager/care/tickets/')
        self.assertEqual(stats.status_code, 200)
        self.assertEqual(logs.status_code, 200)
        self.assertEqual(tickets.status_code, 200)
        self.assertGreaterEqual(len(stats.data['results']), 3)
        self.assertGreaterEqual(len(logs.data['results']), 4)
        ticket_id = tickets.data['results'][0]['id']
        before_tickets = CareTicket.objects.count()
        before_logs = CareTicketLog.objects.count()
        detail = self.client.get(f'/api/v1/manager/care/tickets/{ticket_id}/')
        summary = self.client.get('/api/v1/manager/care/summary/')
        self.assertGreater(summary.data['open_tickets'], 0)
        self.assertGreater(summary.data['high_risk_members'], 0)
        for key in ['member', 'package_context', 'debt_amount', 'attendance_context', 'entitlements', 'freeze', 'risk_signals', 'timeline_logs']:
            self.assertIn(key, detail.data)
        self.assertEqual(CareTicket.objects.count(), before_tickets)
        self.assertEqual(CareTicketLog.objects.count(), before_logs)

class ManagerStaffApiTests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.manager = User.objects.create_user(username='mgr_staff', email='mgr_staff@fit.local', password='123456')
        self.reception = User.objects.create_user(username='rcp_staff', email='rcp_staff@fit.local', password='123456')
        self.pt_user = User.objects.create_user(username='pt_staff', email='pt_staff@fit.local', password='123456')
        self.member_user = User.objects.create_user(username='mem_staff', email='mem_staff@fit.local', password='123456')
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name='Manager')
        UserProfile.objects.create(user=self.reception, role=UserRole.RECEPTIONIST, full_name='Reception', phone='0900000001')
        UserProfile.objects.create(user=self.pt_user, role=UserRole.PT, full_name='PT One', phone='0900000002')
        UserProfile.objects.create(user=self.member_user, role=UserRole.MEMBER, full_name='Member One')

    def _auth_manager(self):
        self.client.force_authenticate(self.manager)

    def test_permissions_summary(self):
        self.assertEqual(self.client.get('/api/v1/manager/staff/summary/').status_code, 401)
        self.client.force_authenticate(self.reception)
        self.assertEqual(self.client.get('/api/v1/manager/staff/summary/').status_code, 403)
        self._auth_manager()
        self.assertEqual(self.client.get('/api/v1/manager/staff/summary/').status_code, 200)

    def test_backfill_staff_and_skip_member(self):
        self._auth_manager()
        self.client.get('/api/v1/manager/staff/summary/')
        roles = set(StaffProfile.objects.values_list('role', flat=True))
        self.assertIn('MANAGER', roles)
        self.assertIn('RECEPTIONIST', roles)
        self.assertIn('PT', roles)
        self.assertFalse(StaffProfile.objects.filter(user=self.member_user).exists())

    def test_summary_list_filters_detail_and_care_context(self):
        self._auth_manager()
        self.client.get('/api/v1/manager/staff/summary/')
        mgr_staff = StaffProfile.objects.get(user=self.manager)
        rcp_staff = StaffProfile.objects.get(user=self.reception)
        summary = self.client.get('/api/v1/manager/staff/summary/')
        self.assertEqual(summary.data['total_staff'], StaffProfile.objects.count())
        self.assertEqual(summary.data['managers'], StaffProfile.objects.filter(role='MANAGER').count())
        by_name = self.client.get('/api/v1/manager/staff/', {'q': 'rcp_staff'})
        by_phone = self.client.get('/api/v1/manager/staff/', {'q': '0900000001'})
        by_code = self.client.get('/api/v1/manager/staff/', {'q': rcp_staff.staff_code})
        by_email = self.client.get('/api/v1/manager/staff/', {'q': self.reception.email})
        self.assertGreaterEqual(by_name.data['count'], 1)
        self.assertGreaterEqual(by_phone.data['count'], 1)
        self.assertGreaterEqual(by_code.data['count'], 1)
        self.assertGreaterEqual(by_email.data['count'], 1)
        self.assertEqual(self.client.get('/api/v1/manager/staff/', {'role': 'MANAGER'}).data['count'], 1)
        self.assertEqual(self.client.get('/api/v1/manager/staff/', {'status': 'ACTIVE'}).status_code, 200)
        member = Member.objects.create(member_code='FC-TEST-01', full_name='M1', phone='0911111111', email='m1@fit.local')
        CareTicket.objects.create(member=member, ticket_code='CARE-10001', status=CareTicket.Status.NEW, assigned_to=self.manager)
        CareTicket.objects.create(member=member, ticket_code='CARE-10002', status=CareTicket.Status.OVERDUE, assigned_to=self.manager)
        CareTicket.objects.create(member=member, ticket_code='CARE-10003', status=CareTicket.Status.SUCCESSFUL, assigned_to=self.manager)
        detail = self.client.get(f'/api/v1/manager/staff/{mgr_staff.id}/')
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data['account']['username'], self.manager.username)
        self.assertEqual(detail.data['account']['email'], self.manager.email)
        self.assertEqual(detail.data['permissions'][0]['code'], 'MANAGER')
        self.assertEqual(detail.data['care_context']['assigned_tickets'], 3)
        self.assertEqual(detail.data['care_context']['open_tickets'], 2)
        self.assertEqual(detail.data['care_context']['overdue_tickets'], 1)
        self.assertEqual(detail.data['care_context']['successful_tickets'], 1)

    def test_create_update_lock_unlock_reset_and_audit(self):
        self._auth_manager()
        self.client.get('/api/v1/manager/staff/summary/')
        create_res = self.client.post('/api/v1/manager/staff/', {'full_name': 'A Staff', 'email': 'a_staff@fit.local', 'phone': '0909', 'role': 'PT', 'temporary_password': '123456'}, format='json')
        self.assertEqual(create_res.status_code, 201)
        sid = create_res.data['id']
        staff = StaffProfile.objects.get(pk=sid)
        self.assertTrue(staff.user.check_password('123456'))
        self.assertEqual(self.client.post('/api/v1/manager/staff/', {'full_name': 'Dup', 'email': 'a_staff@fit.local', 'role': 'PT', 'temporary_password': '123456'}, format='json').status_code, 400)
        self.assertEqual(self.client.post('/api/v1/manager/staff/', {'full_name': 'No', 'email': 'm_staff@fit.local', 'role': 'MEMBER', 'temporary_password': '123456'}, format='json').status_code, 400)
        patch = self.client.patch(f'/api/v1/manager/staff/{sid}/', {'role': 'RECEPTIONIST', 'status': 'ACTIVE'}, format='json')
        self.assertEqual(patch.status_code, 200)
        staff.refresh_from_db()
        staff.user.profile.refresh_from_db()
        self.assertEqual(staff.role, 'RECEPTIONIST')
        self.assertEqual(staff.user.profile.role, 'RECEPTIONIST')
        self.assertEqual(self.client.post(f'/api/v1/manager/staff/{sid}/lock/', {'reason': 'x'}, format='json').status_code, 200)
        staff.refresh_from_db(); staff.user.refresh_from_db()
        self.assertEqual(staff.status, 'LOCKED')
        self.assertFalse(staff.user.is_active)
        self.assertEqual(self.client.post(f'/api/v1/manager/staff/{sid}/unlock/', {'note': 'ok'}, format='json').status_code, 200)
        staff.refresh_from_db(); staff.user.refresh_from_db()
        self.assertEqual(staff.status, 'ACTIVE')
        self.assertTrue(staff.user.is_active)
        self.assertEqual(self.client.post(f'/api/v1/manager/staff/{sid}/reset-password/', {'temporary_password': '654321'}, format='json').status_code, 200)
        staff.user.refresh_from_db()
        self.assertTrue(staff.user.check_password('654321'))
        actions = list(StaffAuditLog.objects.filter(target_staff=staff).values_list('action', flat=True))
        for action in ['CREATE', 'ROLE_CHANGE', 'LOCK', 'UNLOCK', 'RESET_PASSWORD']:
            self.assertIn(action, actions)

    def test_attention_audit_and_get_no_mutation(self):
        self._auth_manager()
        self.client.get('/api/v1/manager/staff/summary/')
        staff = StaffProfile.objects.get(user=self.reception)
        self.client.post(f'/api/v1/manager/staff/{staff.id}/lock/', {'reason': 'manual'}, format='json')
        before_log_count = StaffAuditLog.objects.count()
        before_staff_count = StaffProfile.objects.count()
        self.assertEqual(self.client.get('/api/v1/manager/staff/summary/').status_code, 200)
        self.assertEqual(self.client.get('/api/v1/manager/staff/').status_code, 200)
        self.assertEqual(self.client.get(f'/api/v1/manager/staff/{staff.id}/').status_code, 200)
        attention = self.client.get('/api/v1/manager/staff/attention/')
        self.assertEqual(attention.status_code, 200)
        self.assertTrue(any(r['staff_code'] == staff.staff_code for r in attention.data))
        logs = self.client.get('/api/v1/manager/staff/audit-logs/')
        self.assertEqual(logs.status_code, 200)
        self.assertGreaterEqual(len(logs.data['results']), 1)
        self.assertEqual(StaffAuditLog.objects.count(), before_log_count)
        self.assertEqual(StaffProfile.objects.count(), before_staff_count)

class ReceptionistMembersProductionApiTests(APITestCase):
    def setUp(self):
        self.user_model = get_user_model()
        self.receptionist = self.user_model.objects.create_user(username="receptionist_members", password="123456")
        UserProfile.objects.create(user=self.receptionist, role=UserRole.RECEPTIONIST, full_name="Lễ tân")
        self.manager = self.user_model.objects.create_user(username="manager_members", password="123456")
        UserProfile.objects.create(user=self.manager, role=UserRole.MANAGER, full_name="Quản lý")
        self.pt = self.user_model.objects.create_user(username="pt_members", password="123456")
        UserProfile.objects.create(user=self.pt, role=UserRole.PT, full_name="PT")
        self.plan = Plan.objects.create(name="Gói kiểm thử", price=1000000, duration_days=30, status="ACTIVE")
        PlanBenefit.objects.create(plan=self.plan, benefit_type=PlanBenefit.BenefitType.GYM_ACCESS, quantity=30, unit="ngày")
        for idx in range(12):
            Member.objects.create(member_code=f"FC-9{idx:05d}", full_name=f"Nguyễn Test {idx}", phone=f"090900{idx:04d}", email=f"test{idx}@fitcore.vn", status="ACTIVE")
        self.client.force_authenticate(user=self.receptionist)

    def test_list_members_paginated_and_searches_basic_fields(self):
        response = self.client.get("/api/v1/receptionist/members/?page=1&page_size=5&q=0909000001")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["page_size"], 5)
        self.assertIn("results", response.data)
        self.assertEqual(response.data["results"][0]["phone"], "0909000001")

    def test_create_duplicate_update_archive_audit_and_manager_consistency(self):
        create = self.client.post("/api/v1/receptionist/members/", {"full_name": "Trần Tạo Mới", "phone": "0912345678", "email": "new@fitcore.vn", "training_goal": "Tăng cơ"}, format="json")
        self.assertEqual(create.status_code, 201)
        code = create.data["member_code"]
        self.assertTrue(code.startswith("FC-"))
        member = Member.objects.get(member_code=code)
        self.assertTrue(MemberAuditLog.objects.filter(member=member, action="CREATE", actor=self.receptionist).exists())

        duplicate = self.client.post("/api/v1/receptionist/members/", {"full_name": "Trùng SĐT", "phone": "0912345678"}, format="json")
        self.assertEqual(duplicate.status_code, 400)
        self.assertIn("Số điện thoại đã thuộc về hội viên khác", str(duplicate.data))

        patch = self.client.patch(f"/api/v1/receptionist/members/{code}/", {"address": "123 FitCore", "health_note": "Không"}, format="json")
        self.assertEqual(patch.status_code, 200)
        member.refresh_from_db()
        self.assertEqual(member.address, "123 FitCore")
        self.assertTrue(MemberAuditLog.objects.filter(member=member, action="UPDATE", actor=self.receptionist).exists())

        self.client.force_authenticate(user=self.manager)
        manager_detail = self.client.get(f"/api/v1/manager/members/{code}/")
        self.assertEqual(manager_detail.status_code, 200)
        self.assertEqual(manager_detail.data["basic_info"]["address"], "123 FitCore")
        self.client.force_authenticate(user=self.receptionist)

        archive = self.client.post(f"/api/v1/receptionist/members/{code}/archive/", {"reason": "Hồ sơ tạo nhầm"}, format="json")
        self.assertEqual(archive.status_code, 200)
        member.refresh_from_db()
        self.assertEqual(member.status, "ARCHIVED")
        self.assertIsNotNone(member.archived_at)
        self.assertEqual(Member.objects.filter(id=member.id).count(), 1)
        self.assertTrue(MemberAuditLog.objects.filter(member=member, action="ARCHIVE", actor=self.receptionist).exists())
        default_list = self.client.get("/api/v1/receptionist/members/?q=0912345678")
        self.assertEqual(default_list.data["count"], 0)
        archived_list = self.client.get("/api/v1/receptionist/members/?status=ARCHIVED&q=0912345678")
        self.assertEqual(archived_list.data["count"], 1)

    def test_archive_blocked_for_active_package_or_debt_and_sales_rejects_archived(self):
        active = Member.objects.create(member_code="FC-ACTIVEPKG", full_name="Có gói", phone="0988000001", status="ACTIVE")
        MemberPackage.objects.create(member=active, plan=self.plan, start_date=timezone.localdate(), end_date=timezone.localdate() + timedelta(days=20), status=MemberPackage.Status.ACTIVE)
        blocked = self.client.post("/api/v1/receptionist/members/FC-ACTIVEPKG/archive/", {"reason": "Test"}, format="json")
        self.assertEqual(blocked.status_code, 400)

        archived = Member.objects.create(member_code="FC-ARCHSALES", full_name="Đã lưu", phone="0988000002", status="ARCHIVED")
        sale = self.client.post("/api/v1/receptionist/sell-package/", {"member_code": archived.member_code, "plan_id": self.plan.id, "paid_amount": "0", "payment_method": "TRANSFER", "sale_mode": "DEBT"}, format="json")
        self.assertEqual(sale.status_code, 400)
        self.assertIn("lưu trữ", sale.data["detail"])

    def test_permissions_anonymous_401_and_pt_403(self):
        self.client.force_authenticate(user=None)
        anon = self.client.get("/api/v1/receptionist/members/")
        self.assertEqual(anon.status_code, 401)
        self.client.force_authenticate(user=self.pt)
        forbidden = self.client.get("/api/v1/receptionist/members/")
        self.assertEqual(forbidden.status_code, 403)


class ReceptionistMemberSchemaConsistencyTests(APITestCase):
    def setUp(self):
        self.user_model = get_user_model()
        self.receptionist = self.user_model.objects.create_user(username="schema_receptionist", password="123456")
        UserProfile.objects.create(user=self.receptionist, role=UserRole.RECEPTIONIST, full_name="Lễ tân schema")
        self.client.force_authenticate(user=self.receptionist)

    def test_sales_member_table_contains_receptionist_profile_columns_after_migrate(self):
        with connection.cursor() as cursor:
            columns = {column.name for column in connection.introspection.get_table_description(cursor, Member._meta.db_table)}
        required = {
            "date_of_birth",
            "training_goal",
            "health_note",
            "emergency_contact_name",
            "emergency_contact_phone",
            "source",
            "archived_at",
            "archived_by_id",
            "archive_reason",
        }
        self.assertTrue(required.issubset(columns), f"Missing Member columns: {sorted(required - columns)}")

    def test_list_and_detail_do_not_crash_when_optional_profile_fields_are_blank(self):
        member = Member.objects.create(member_code="FC-SCHEMA-BLANK", full_name="Hội viên cũ", phone="0999000001", status="ACTIVE")
        list_response = self.client.get("/api/v1/receptionist/members/?page=1&page_size=10&q=FC-SCHEMA-BLANK")
        self.assertEqual(list_response.status_code, 200)
        self.assertEqual(list_response.data["results"][0]["date_of_birth"], None)

        detail_response = self.client.get(f"/api/v1/receptionist/members/{member.member_code}/")
        self.assertEqual(detail_response.status_code, 200)
        self.assertEqual(detail_response.data["basic_info"]["date_of_birth"], None)
        self.assertEqual(detail_response.data["basic_info"]["training_goal"], "")

    def test_create_and_update_member_with_date_of_birth(self):
        create = self.client.post(
            "/api/v1/receptionist/members/",
            {"full_name": "Ngày Sinh", "phone": "0999000002", "date_of_birth": "1995-05-20", "source": "WALK_IN"},
            format="json",
        )
        self.assertEqual(create.status_code, 201)
        member = Member.objects.get(member_code=create.data["member_code"])
        self.assertEqual(str(member.date_of_birth), "1995-05-20")
        self.assertEqual(str(member.birthday), "1995-05-20")

        patch = self.client.patch(f"/api/v1/receptionist/members/{member.member_code}/", {"date_of_birth": "1996-06-21"}, format="json")
        self.assertEqual(patch.status_code, 200)
        member.refresh_from_db()
        self.assertEqual(str(member.date_of_birth), "1996-06-21")
        self.assertEqual(str(member.birthday), "1996-06-21")

    def test_get_list_detail_and_audit_logs_do_not_mutate_database(self):
        member = Member.objects.create(member_code="FC-SCHEMA-GET", full_name="GET Safe", phone="0999000003", status="ACTIVE")
        before_members = Member.objects.count()
        before_audits = MemberAuditLog.objects.count()
        self.assertEqual(self.client.get("/api/v1/receptionist/members/?page=1&page_size=10").status_code, 200)
        self.assertEqual(self.client.get(f"/api/v1/receptionist/members/{member.member_code}/").status_code, 200)
        self.assertEqual(self.client.get(f"/api/v1/receptionist/members/{member.member_code}/audit-logs/").status_code, 200)
        self.assertEqual(Member.objects.count(), before_members)
        self.assertEqual(MemberAuditLog.objects.count(), before_audits)

    @override_settings(DEBUG=True)
    def test_receptionist_members_demo_seed_runs_after_migrate(self):
        call_command("seed_receptionist_members_demo")
        self.assertTrue(Member.objects.filter(member_code="FC-RM-ACTIVE", date_of_birth__isnull=False).exists())
        self.assertTrue(Member.objects.filter(member_code="FC-RM-ARCHIVED", status="ARCHIVED").exists())
