from __future__ import annotations

import hashlib
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APITestCase

from attendance.models import AttendanceLog, QrCheckinToken
from bookings.models import (
    ClassBooking,
    ClassBookingStatus,
    ClassSessionStatus,
    GroupClass,
    GroupClassLevel,
    GroupClassSession,
    PTBookingStatus,
    WaitlistEntry,
    WaitlistStatus,
)
from bookings.schedule_services import cancel_pt_booking, create_pt_booking, book_group_class, promote_waitlist
from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, LedgerAction, SourceType, UsageLedger
from identity.models import UserProfile, UserRole
from sales.models import AuditLog, CareTicket, CareTicketLog, Invoice, Member, MemberPackage, Payment, Plan, PlanBenefit, StaffProfile, WorkoutPlan
from shifts.models import Shift, ShiftClose
from shifts.services import close_shift, open_shift, approve_shift_close


User = get_user_model()


class FitCoreTestFactory:
    def make_user(self, username: str, role: str, full_name: str | None = None):
        user = User.objects.create_user(username=username, password="123456")
        UserProfile.objects.create(user=user, role=role, full_name=full_name or username, phone=f"090{user.id:07d}")
        if role in {UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.PT}:
            StaffProfile.objects.create(
                user=user,
                staff_code=f"NV-{role}-{user.id:04d}",
                full_name=full_name or username,
                phone=f"090{user.id:07d}",
                role=role,
                title=dict(StaffProfile.Role.choices).get(role, role),
                branch_name="FitCore Test",
                status=StaffProfile.Status.ACTIVE,
            )
        return user

    def make_member(self, code: str = "FC-T001", phone: str = "0901000001", *, user=None, assigned_pt=None, status="ACTIVE"):
        return Member.objects.create(
            user=user,
            assigned_pt=assigned_pt,
            member_code=code,
            full_name=f"Hội viên {code}",
            phone=phone,
            email=f"{code.lower()}@fitcore.local",
            status=status,
            training_goal="Giảm mỡ và cải thiện thể lực",
        )

    def make_plan(self, *, kind=Plan.PlanKind.MEMBERSHIP, code="PLAN-TEST", name="Premium Test", price=Decimal("1000000"), duration_days=30, benefits=None):
        plan = Plan.objects.create(code=code, name=name, price=price, duration_days=duration_days, status="ACTIVE", plan_kind=kind, is_public=True)
        for benefit_type, qty, unit in benefits or [(PlanBenefit.BenefitType.GYM_ACCESS, 30, "ngày")]:
            PlanBenefit.objects.create(plan=plan, benefit_type=benefit_type, quantity=qty, unit=unit)
        return plan

    def make_active_package(self, member: Member, plan: Plan, *, created_by=None, starts_days_ago=1, ends_days_from_now=30):
        pkg = MemberPackage.objects.create(
            member=member,
            plan=plan,
            start_date=timezone.localdate() - timedelta(days=starts_days_ago),
            end_date=timezone.localdate() + timedelta(days=ends_days_from_now),
            status=MemberPackage.Status.ACTIVE,
            activated_at=timezone.now(),
            created_by=created_by,
        )
        return pkg

    def make_entitlement(self, member: Member, entitlement_type: str, remaining=3, *, package=None, expires_days=30):
        ent = Entitlement.objects.create(
            member_ref=member,
            member_package_ref=package,
            member_id=str(member.id),
            member_name=member.full_name,
            member_code=member.member_code,
            entitlement_type=entitlement_type,
            source_type=SourceType.PLAN,
            source_ref=f"test:{member.member_code}:{entitlement_type}",
            total_qty=remaining,
            used_qty=0,
            remaining_qty=remaining,
            unit="buổi" if entitlement_type != EntitlementType.GYM_ACCESS else "ngày",
            status=EntitlementStatus.ACTIVE,
            effective_date=timezone.localdate() - timedelta(days=1),
            expiry_date=timezone.localdate() + timedelta(days=expires_days),
        )
        UsageLedger.objects.create(
            entitlement=ent,
            action=LedgerAction.INITIAL_GRANT,
            delta=remaining,
            balance_before=0,
            balance_after=remaining,
            actor_name="Test",
            reason="Cấp quyền test",
            reference_type="TEST",
            reference_id=str(ent.id),
        )
        return ent


class SellPackageAndFinanceFlowTests(APITestCase, FitCoreTestFactory):
    def setUp(self):
        self.receptionist = self.make_user("letan_test", UserRole.RECEPTIONIST, "Lễ tân Test")
        self.manager = self.make_user("manager_test", UserRole.MANAGER, "Quản lý Test")
        self.member = self.make_member("FC-SALE", "0902000001")
        self.plan = self.make_plan(
            code="MEM-TEST",
            name="Membership Test",
            benefits=[
                (PlanBenefit.BenefitType.GYM_ACCESS, 30, "ngày"),
                (PlanBenefit.BenefitType.PT_SESSION, 2, "buổi"),
                (PlanBenefit.BenefitType.GROUP_CLASS, 3, "lượt"),
            ],
        )
        self.client.force_authenticate(user=self.receptionist)

    def test_full_paid_transfer_sale_creates_package_entitlements_ledger_and_audit(self):
        response = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member.member_code, "plan_id": self.plan.id, "paid_amount": str(self.plan.price), "payment_method": Payment.Method.TRANSFER},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        invoice = Invoice.objects.get(id=response.data["invoice_id"])
        payment = Payment.objects.get(id=response.data["payment_id"])
        self.assertEqual(invoice.status, Invoice.Status.PAID)
        self.assertEqual(int(invoice.balance_amount), 0)
        self.assertEqual(payment.status, Payment.Status.PAID)
        self.assertIsNone(payment.shift_id)
        packages = MemberPackage.objects.filter(invoice=invoice, status=MemberPackage.Status.ACTIVE)
        self.assertEqual(packages.count(), 1)
        self.assertEqual(Entitlement.objects.filter(member_package_ref=packages.first()).count(), 3)
        self.assertEqual(UsageLedger.objects.filter(entitlement__member_package_ref=packages.first(), action=LedgerAction.INITIAL_GRANT).count(), 3)
        self.assertTrue(AuditLog.objects.filter(action=AuditLog.Action.SALE_PACKAGE, object_id=invoice.invoice_code).exists())

    def test_partial_sale_is_rejected_and_does_not_create_invoice(self):
        before = Invoice.objects.count()
        response = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member.member_code, "plan_id": self.plan.id, "paid_amount": "1", "payment_method": Payment.Method.TRANSFER},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Invoice.objects.count(), before)

    def test_partial_sale_creates_debt_and_waits_for_full_payment_to_grant_entitlements(self):
        response = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member.member_code, "plan_id": self.plan.id, "paid_amount": "250000", "payment_method": Payment.Method.TRANSFER, "sale_mode": "PARTIAL"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        invoice = Invoice.objects.get(id=response.data["invoice_id"])
        self.assertEqual(invoice.status, Invoice.Status.PARTIAL)
        self.assertEqual(int(invoice.balance_amount), int(self.plan.price) - 250000)
        self.assertEqual(MemberPackage.objects.filter(invoice=invoice, status=MemberPackage.Status.PENDING).count(), 1)
        self.assertEqual(Entitlement.objects.filter(member_code=self.member.member_code).count(), 0)

        pay = self.client.post(
            f"/api/v1/receptionist/members/{self.member.member_code}/pay-debt/",
            {"invoice_id": invoice.id, "amount": str(invoice.balance_amount), "payment_method": Payment.Method.TRANSFER},
            format="json",
        )
        self.assertEqual(pay.status_code, 200, pay.data)
        invoice.refresh_from_db()
        self.assertEqual(invoice.status, Invoice.Status.PAID)
        self.assertEqual(MemberPackage.objects.filter(invoice=invoice, status=MemberPackage.Status.ACTIVE).count(), 1)
        self.assertEqual(Entitlement.objects.filter(member_code=self.member.member_code).count(), 3)

    def test_cash_sale_requires_open_shift_and_shift_close_reconciles_cash(self):
        no_shift = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member.member_code, "plan_id": self.plan.id, "paid_amount": str(self.plan.price), "payment_method": Payment.Method.CASH},
            format="json",
        )
        self.assertEqual(no_shift.status_code, 400)

        shift = open_shift(user=self.receptionist, name="Ca test", opening_cash_amount=Decimal("100000"))
        response = self.client.post(
            "/api/v1/receptionist/sell-package/",
            {"member_code": self.member.member_code, "plan_id": self.plan.id, "paid_amount": str(self.plan.price), "payment_method": Payment.Method.CASH},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.data)
        payment = Payment.objects.get(id=response.data["payment_id"])
        self.assertEqual(payment.shift_id, shift.id)

        close_record = close_shift(shift=shift, counted_cash_amount=Decimal("1100000"), variance_reason="", user=self.receptionist)
        self.assertEqual(close_record.status, ShiftClose.Status.BALANCED)
        self.assertEqual(int(close_record.expected_cash_amount), 1100000)

    def test_shift_variance_requires_reason_and_manager_approval(self):
        shift = open_shift(user=self.receptionist, name="Ca lệch", opening_cash_amount=Decimal("100000"))
        with self.assertRaises(ValueError):
            close_shift(shift=shift, counted_cash_amount=Decimal("90000"), variance_reason="", user=self.receptionist)
        close_record = close_shift(shift=shift, counted_cash_amount=Decimal("90000"), variance_reason="Thiếu 10k", user=self.receptionist)
        self.assertEqual(close_record.status, ShiftClose.Status.PENDING_APPROVAL)
        approve_shift_close(close_record=close_record, manager_note="Đã kiểm", user=self.manager)
        close_record.refresh_from_db()
        self.assertEqual(close_record.status, ShiftClose.Status.APPROVED)
        self.assertEqual(close_record.approved_by_id, self.manager.id)


class QRCheckinAndPortalFlowTests(APITestCase, FitCoreTestFactory):
    def setUp(self):
        self.receptionist = self.make_user("letan_qr", UserRole.RECEPTIONIST, "Lễ tân QR")
        self.member_user = self.make_user("member_qr", UserRole.MEMBER, "Hội viên QR")
        self.member = self.make_member("FC-QR", "0903000001", user=self.member_user)
        self.plan = self.make_plan(code="MEM-QR", name="Membership QR", benefits=[(PlanBenefit.BenefitType.GYM_ACCESS, 30, "ngày")])
        pkg = self.make_active_package(self.member, self.plan, created_by=self.receptionist)
        self.make_entitlement(self.member, EntitlementType.GYM_ACCESS, remaining=30, package=pkg)

    def test_member_qr_token_can_be_confirmed_once_by_receptionist(self):
        self.client.force_authenticate(user=self.member_user)
        token_response = self.client.post("/api/v1/member/qr-token/", {}, format="json")
        self.assertEqual(token_response.status_code, 201, token_response.data)
        token = token_response.data["checkinPayload"]

        self.client.force_authenticate(user=self.receptionist)
        confirm = self.client.post("/api/v1/receptionist/desk/checkin/confirm/", {"input_value": token}, format="json")
        self.assertIn(confirm.status_code, {200, 201}, confirm.data)
        self.assertEqual(str(confirm.data.get("status") or confirm.data.get("result")), "VALID")
        self.assertEqual(AttendanceLog.objects.filter(member_code=self.member.member_code, status="VALID").count(), 1)
        self.assertIsNotNone(QrCheckinToken.objects.get(member=self.member).used_at)

        reused = self.client.post("/api/v1/receptionist/desk/checkin/confirm/", {"input_value": token}, format="json")
        self.assertIn(reused.status_code, {200, 400}, reused.data)
        self.assertEqual(reused.data.get("status") or reused.data.get("result"), "REJECTED")
        self.assertEqual(reused.data.get("reject_reason") or reused.data.get("reason"), "QR_EXPIRED")

    def test_expired_qr_token_is_rejected(self):
        raw = f"FCQR.{self.member.member_code}.expired-token"
        QrCheckinToken.objects.create(
            member=self.member,
            token_hash=hashlib.sha256(raw.encode("utf-8")).hexdigest(),
            issued_at=timezone.now() - timedelta(minutes=2),
            expires_at=timezone.now() - timedelta(seconds=1),
        )
        self.client.force_authenticate(user=self.receptionist)
        response = self.client.post("/api/v1/receptionist/desk/checkin/confirm/", {"input_value": raw}, format="json")
        self.assertIn(response.status_code, {200, 400}, response.data)
        self.assertEqual(response.data.get("status") or response.data.get("result"), "REJECTED")
        self.assertEqual(response.data.get("reject_reason") or response.data.get("reason"), "QR_EXPIRED")


class BookingEntitlementFlowTests(TestCase, FitCoreTestFactory):
    def setUp(self):
        self.receptionist = self.make_user("letan_booking", UserRole.RECEPTIONIST, "Lễ tân Booking")
        self.trainer = self.make_user("pt_booking", UserRole.PT, "PT Booking")
        self.member = self.make_member("FC-BOOK", "0904000001", assigned_pt=self.trainer)
        self.membership = self.make_plan(code="MEM-BOOK", name="Membership Booking")
        self.package = self.make_active_package(self.member, self.membership, created_by=self.receptionist)
        self.pt_entitlement = self.make_entitlement(self.member, EntitlementType.PT_SESSION, remaining=2, package=self.package)
        self.class_entitlement = self.make_entitlement(self.member, EntitlementType.GROUP_CLASS, remaining=2, package=self.package)

    def test_pt_booking_consumes_session_and_timely_cancel_refunds(self):
        start = timezone.now() + timedelta(days=3)
        booking = create_pt_booking(self.member, self.trainer, start, start + timedelta(hours=1), self.receptionist)
        self.pt_entitlement.refresh_from_db()
        self.assertEqual(booking.status, PTBookingStatus.PENDING)
        self.assertEqual(self.pt_entitlement.remaining_qty, 1)
        self.assertEqual(booking.usage_ledger.action, LedgerAction.USE_PT_SESSION)

        cancel_pt_booking(booking, self.receptionist, "Hội viên xin đổi lịch trước 24h")
        self.pt_entitlement.refresh_from_db()
        booking.refresh_from_db()
        self.assertEqual(booking.status, PTBookingStatus.CANCELLED)
        self.assertEqual(self.pt_entitlement.remaining_qty, 2)
        self.assertTrue(UsageLedger.objects.filter(entitlement=self.pt_entitlement, action=LedgerAction.REFUND_REVERSAL).exists())

    def test_freeze_status_does_not_block_pt_or_class_booking_when_entitlement_exists(self):
        self.member.status = Member.Status.FROZEN
        self.member.save(update_fields=["status"])
        start = timezone.now() + timedelta(days=4)
        with self.assertRaises(Exception):
            create_pt_booking(self.member, self.trainer, start, start + timedelta(hours=1), self.receptionist)

        # Freeze gói membership được mô hình hóa bằng MemberPackage/FROZEN, không phải Member.status.
        # Khi hồ sơ hội viên vẫn ACTIVE và chỉ package bị FROZEN, booking quyền lợi độc lập vẫn được phép.
        self.member.status = Member.Status.ACTIVE
        self.member.save(update_fields=["status"])
        self.package.status = MemberPackage.Status.FROZEN
        self.package.freeze_start_date = timezone.localdate()
        self.package.save(update_fields=["status", "freeze_start_date"])
        booking = create_pt_booking(self.member, self.trainer, start, start + timedelta(hours=1), self.receptionist)
        self.assertIsNotNone(booking.id)

    def test_class_full_goes_to_waitlist_without_consuming_until_promoted(self):
        group = GroupClass.objects.create(name="Yoga Test", level=GroupClassLevel.ALL, default_capacity=1, duration_minutes=60)
        start = timezone.now() + timedelta(days=5)
        session = GroupClassSession.objects.create(
            session_code="CL-TEST-001",
            group_class=group,
            instructor=self.trainer,
            start_time=start,
            end_time=start + timedelta(hours=1),
            capacity=1,
            status=ClassSessionStatus.CONFIRMED,
        )
        first = book_group_class(session, self.member, self.receptionist)
        self.class_entitlement.refresh_from_db()
        self.assertEqual(first.status, ClassBookingStatus.BOOKED)
        self.assertEqual(self.class_entitlement.remaining_qty, 1)

        member2 = self.make_member("FC-WAIT", "0904000002")
        ent2 = self.make_entitlement(member2, EntitlementType.GROUP_CLASS, remaining=1, package=self.package)
        wait_booking = book_group_class(session, member2, self.receptionist)
        ent2.refresh_from_db()
        self.assertEqual(wait_booking.status, ClassBookingStatus.WAITLISTED)
        self.assertIsNone(wait_booking.usage_ledger_id)
        self.assertEqual(ent2.remaining_qty, 1)

        first.status = ClassBookingStatus.CANCELLED
        first.save(update_fields=["status"])
        wait_entry = WaitlistEntry.objects.get(session=session, member=member2, status=WaitlistStatus.WAITING)
        promoted = promote_waitlist(wait_entry, self.receptionist)
        ent2.refresh_from_db()
        wait_entry.refresh_from_db()
        self.assertEqual(promoted.status, ClassBookingStatus.BOOKED)
        self.assertEqual(wait_entry.status, WaitlistStatus.PROMOTED)
        self.assertEqual(ent2.remaining_qty, 0)


class CareAndRBACFlowTests(APITestCase, FitCoreTestFactory):
    def setUp(self):
        self.manager = self.make_user("manager_care_flow", UserRole.MANAGER, "Manager Care")
        self.receptionist = self.make_user("letan_care_flow", UserRole.RECEPTIONIST, "Lễ tân Care")
        self.pt = self.make_user("pt_care_flow", UserRole.PT, "PT Care")
        self.member_user = self.make_user("member_care_flow", UserRole.MEMBER, "Member Care")
        self.member = self.make_member("FC-CARE", "0905000001", user=self.member_user, assigned_pt=self.pt)
        self.ticket = CareTicket.objects.create(
            ticket_code="CARE-TEST-001",
            member=self.member,
            reason=CareTicket.Reason.PACKAGE_EXPIRING,
            risk_level=CareTicket.RiskLevel.MEDIUM,
            priority="MEDIUM",
            status=CareTicket.Status.NEW,
            assigned_to=self.receptionist,
            created_by=self.manager,
            due_date=timezone.localdate(),
        )

    def test_receptionist_care_progress_log_success_updates_same_ticket_for_manager(self):
        self.client.force_authenticate(user=self.receptionist)
        log_response = self.client.post(f"/api/v1/receptionist/care/tickets/{self.ticket.id}/log/", {"channel": "PHONE", "note": "Đã gọi hội viên"}, format="json")
        self.assertEqual(log_response.status_code, 200, log_response.data)
        success = self.client.post(f"/api/v1/receptionist/care/tickets/{self.ticket.id}/success/", {"resolution_note": "Hội viên đồng ý gia hạn"}, format="json")
        self.assertEqual(success.status_code, 200, success.data)
        self.ticket.refresh_from_db()
        self.assertEqual(self.ticket.status, CareTicket.Status.SUCCESSFUL)
        self.assertTrue(CareTicketLog.objects.filter(ticket=self.ticket, actor=self.receptionist).exists())

        self.client.force_authenticate(user=self.manager)
        detail = self.client.get(f"/api/v1/manager/care/tickets/{self.ticket.id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["status"], CareTicket.Status.SUCCESSFUL)

    def test_actor_boundaries_for_member_pt_receptionist_manager(self):
        cases = [
            (self.manager, "/api/v1/manager/dashboard/", 200),
            (self.receptionist, "/api/v1/manager/dashboard/", 403),
            (self.pt, "/api/v1/pt/students/", 200),
            (self.member_user, "/api/v1/pt/students/", 403),
            (self.member_user, "/api/v1/member/home/", 200),
            (self.receptionist, "/api/v1/member/home/", 403),
        ]
        for user, path, expected in cases:
            self.client.force_authenticate(user=user)
            response = self.client.get(path)
            self.assertEqual(response.status_code, expected, f"{user.username} → {path}")


class PTWorkoutPlanPortalTests(APITestCase, FitCoreTestFactory):
    def setUp(self):
        self.pt = self.make_user("pt_workout_flow", UserRole.PT, "PT Workout")
        self.other_pt = self.make_user("pt_other_flow", UserRole.PT, "PT Other")
        self.member = self.make_member("FC-PTPLAN", "0906000001", assigned_pt=self.pt)

    def test_pt_can_create_structured_workout_plan_from_text_and_delete_it(self):
        self.client.force_authenticate(user=self.pt)
        payload = {
            "title": "Giảm mỡ 12 tuần",
            "goal": "Giảm mỡ, cải thiện sức bền",
            "startDate": timezone.localdate().isoformat(),
            "planText": "Ngày 1 — Cardio\n- Treadmill: 15 phút\n- Squat: 4 x 10\nNgày 2 — Strength\n- Bench Press: 4 x 8",
            "note": "Theo dõi đau gối trái.",
        }
        response = self.client.post(f"/api/v1/pt/students/{self.member.member_code}/workout-plans/", payload, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(response.data["memberCode"], self.member.member_code)
        self.assertIn("Ngày 1", response.data["planText"])
        self.assertGreaterEqual(response.data["exerciseCount"], 3)

        plan_id = response.data["id"]
        detail = self.client.get(f"/api/v1/pt/workout-plans/{plan_id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["note"], "Theo dõi đau gối trái.")

        delete_response = self.client.delete(f"/api/v1/pt/workout-plans/{plan_id}/")
        self.assertEqual(delete_response.status_code, 200, delete_response.data)
        self.assertFalse(WorkoutPlan.objects.filter(id=plan_id).exists())

    def test_pt_cannot_create_plan_for_unassigned_member(self):
        self.client.force_authenticate(user=self.other_pt)
        response = self.client.post(
            f"/api/v1/pt/students/{self.member.member_code}/workout-plans/",
            {"title": "Không hợp lệ", "goal": "Test"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)
