from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from attendance.models import AttendanceLog, AttendanceStatus
from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, SourceType
from identity.models import UserProfile, UserRole
from sales.models import Invoice, InvoiceItem, Member, MemberPackage, Plan, PlanBenefit, StaffProfile


class Command(BaseCommand):
    help = "Seed database-backed demo data for Manager Care / Churn Care workflow. Development/demo only."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Allow running this demo seed command when DEBUG=False.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options.get("force"):
            raise CommandError("seed_care_demo is intended for demo/development only. Re-run with --force if you intentionally need it outside DEBUG.")

        today = timezone.localdate()
        now = timezone.now()
        User = get_user_model()

        manager_user = self._ensure_user(User, "care_manager_demo", "care.manager@fitcore.local", UserRole.MANAGER, "Quản lý Care Demo")
        receptionist_user = self._ensure_user(User, "care_reception_demo", "care.reception@fitcore.local", UserRole.RECEPTIONIST, "Lễ tân Care Demo")
        self._ensure_staff(manager_user, "ST-CARE-MGR", "Quản lý Care Demo", StaffProfile.Role.MANAGER)
        self._ensure_staff(receptionist_user, "ST-CARE-CS", "Lễ tân Care Demo", StaffProfile.Role.RECEPTIONIST)

        membership = self._ensure_plan("Care Demo Membership", Decimal("1500000"), 60, Plan.PlanKind.MEMBERSHIP, [("GYM_ACCESS", 60, "ngày")])
        long_membership = self._ensure_plan("Care Demo Long Membership", Decimal("4500000"), 180, Plan.PlanKind.MEMBERSHIP, [("GYM_ACCESS", 180, "ngày"), ("GROUP_CLASS", 12, "buổi")])

        cases = [
            {
                "code": "FC-CARE-001",
                "name": "Nguyễn Ít Tập",
                "phone": "0902000001",
                "plan": membership,
                "start": today - timedelta(days=20),
                "end": today + timedelta(days=40),
                "valid_checkin_days_ago": 31,
                "debt": Decimal("0"),
            },
            {
                "code": "FC-CARE-002",
                "name": "Trần Công Nợ",
                "phone": "0902000002",
                "plan": membership,
                "start": today - timedelta(days=25),
                "end": today + timedelta(days=35),
                "valid_checkin_days_ago": 31,
                "debt": Decimal("350000"),
                "invoice_name": "Care demo công nợ",
            },
            {
                "code": "FC-CARE-003",
                "name": "Lê Sắp Hết Hạn",
                "phone": "0902000003",
                "plan": membership,
                "start": today - timedelta(days=55),
                "end": today + timedelta(days=5),
                "valid_checkin_days_ago": 31,
                "debt": Decimal("0"),
            },
            {
                "code": "FC-CARE-004",
                "name": "Phạm Bị Từ Chối",
                "phone": "0902000004",
                "plan": membership,
                "start": today - timedelta(days=10),
                "end": today + timedelta(days=50),
                "valid_checkin_days_ago": 31,
                "debt": Decimal("0"),
                "rejected_checkins": 3,
            },
            {
                "code": "FC-CARE-005",
                "name": "Võ Bình Thường",
                "phone": "0902000005",
                "plan": long_membership,
                "start": today - timedelta(days=15),
                "end": today + timedelta(days=165),
                "valid_checkin_days_ago": 1,
                "debt": Decimal("0"),
            },
        ]

        for row in cases:
            member = self._ensure_member(row["code"], row["name"], row["phone"], row["debt"])
            self._ensure_package(member, row["plan"], row["start"], row["end"])
            self._ensure_gym_access(member, row["start"], row["end"])
            self._reset_demo_attendance(member.member_code)
            if row.get("valid_checkin_days_ago") is not None:
                self._create_attendance(member, now - timedelta(days=row["valid_checkin_days_ago"]), AttendanceStatus.VALID)
            for index in range(row.get("rejected_checkins", 0)):
                self._create_attendance(member, now - timedelta(days=index + 1), AttendanceStatus.REJECTED, reject_reason="DEBT", reject_reason_label="Còn công nợ")
            if row.get("invoice_name"):
                self._ensure_debt_invoice(member, row["debt"], row["invoice_name"])

        self.stdout.write(self.style.SUCCESS("Seeded care demo data: 5 members, staff, packages, entitlements, attendance and debt signals."))

    def _ensure_user(self, User, username: str, email: str, role: str, full_name: str):
        user, created = User.objects.get_or_create(username=username, defaults={"email": email, "is_active": True})
        if created:
            user.set_password("123456")
        user.email = email
        user.is_active = True
        user.save()
        UserProfile.objects.update_or_create(user=user, defaults={"role": role, "full_name": full_name, "phone": "", "employee_code": username.upper()})
        return user

    def _ensure_staff(self, user, staff_code: str, full_name: str, role: str):
        staff = StaffProfile.objects.filter(staff_code=staff_code).first() or StaffProfile.objects.filter(user=user).first()
        if not staff:
            staff = StaffProfile(user=user, staff_code=staff_code)
        staff.user = user
        staff.staff_code = staff_code
        staff.full_name = full_name
        staff.role = role
        staff.status = StaffProfile.Status.ACTIVE
        staff.title = full_name
        staff.branch_name = "FitCore Demo"
        staff.save()

    def _ensure_plan(self, name: str, price: Decimal, duration_days: int, kind: str, benefits: list[tuple[str, int, str]]):
        plan, _ = Plan.objects.update_or_create(name=name, defaults={"price": price, "duration_days": duration_days, "status": "ACTIVE", "plan_kind": kind})
        plan.benefits.all().delete()
        for benefit_type, quantity, unit in benefits:
            PlanBenefit.objects.create(plan=plan, benefit_type=benefit_type, quantity=quantity, unit=unit)
        return plan

    def _ensure_member(self, code: str, name: str, phone: str, debt: Decimal):
        member, _ = Member.objects.update_or_create(
            member_code=code,
            defaults={"full_name": name, "phone": phone, "status": "ACTIVE", "debt_amount": 0 if debt > 0 else debt, "email": f"{code.lower()}@fitcore.local"},
        )
        return member

    def _ensure_package(self, member: Member, plan: Plan, start_date, end_date):
        MemberPackage.objects.update_or_create(
            member=member,
            plan=plan,
            defaults={"start_date": start_date, "end_date": end_date, "status": MemberPackage.Status.ACTIVE},
        )
        member.current_package_name = plan.name
        member.current_package_end_date = end_date
        member.save(update_fields=["current_package_name", "current_package_end_date"])

    def _ensure_gym_access(self, member: Member, start_date, end_date):
        Entitlement.objects.update_or_create(
            member_code=member.member_code,
            entitlement_type=EntitlementType.GYM_ACCESS,
            source_type=SourceType.PLAN,
            source_ref="care_demo_membership",
            defaults={
                "member_id": str(member.id),
                "member_name": member.full_name,
                "total_qty": 1,
                "used_qty": 0,
                "remaining_qty": 1,
                "unit": "gói",
                "status": EntitlementStatus.ACTIVE,
                "effective_date": start_date,
                "expiry_date": end_date,
                "note": "Seed care demo",
            },
        )

    def _reset_demo_attendance(self, member_code: str):
        AttendanceLog.objects.filter(member_code=member_code).delete()

    def _create_attendance(self, member: Member, checked_at, status: str, reject_reason: str = "", reject_reason_label: str = ""):
        AttendanceLog.objects.create(
            input_value=member.member_code,
            member_identifier=member.member_code,
            member_name=member.full_name,
            member_code=member.member_code,
            check_in_time=checked_at,
            status=status,
            reject_reason=reject_reason,
            reject_reason_label=reject_reason_label,
        )

    def _ensure_debt_invoice(self, member: Member, amount: Decimal, item_name: str):
        item = InvoiceItem.objects.filter(invoice__member=member, name=item_name).select_related("invoice").first()
        invoice = item.invoice if item else Invoice.objects.create(member=member, total_amount=amount, paid_amount=0, status=Invoice.Status.UNPAID)
        invoice.total_amount = amount
        invoice.paid_amount = 0
        invoice.status = Invoice.Status.UNPAID
        invoice.save(update_fields=["total_amount", "paid_amount", "status"])
        if item:
            item.quantity = 1
            item.unit_price = amount
            item.line_total = amount
            item.save(update_fields=["quantity", "unit_price", "line_total"])
        else:
            InvoiceItem.objects.create(invoice=invoice, item_type=InvoiceItem.ItemType.OTHER, name=item_name, quantity=1, unit_price=amount, line_total=amount, note="Seed care demo debt")
