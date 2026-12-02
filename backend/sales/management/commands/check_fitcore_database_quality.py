from __future__ import annotations

from collections import Counter
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db.models import Count, Q, Sum
from django.utils import timezone

from attendance.models import AttendanceLog, QrCheckinToken
from bookings.models import ClassBooking, ClassBookingStatus, GroupClass, GroupClassSession, PTSessionBooking, WaitlistEntry, WaitlistStatus
from entitlements.models import Entitlement, EntitlementType, UsageLedger
from identity.models import UserRole
from sales.models import AuditLog, BodyMetric, CareTicket, CareTicketLog, Invoice, Member, MemberPackage, Payment, Plan, PlanBenefit, StaffProfile, WorkoutPlan
from shifts.models import Shift, ShiftClose


class Command(BaseCommand):
    help = "Check whether the current FitCore database is rich and consistent enough for realistic demo/operation."

    def add_arguments(self, parser):
        parser.add_argument("--strict", action="store_true", help="Exit with code 1 when any critical issue is found.")
        parser.add_argument("--min-members", type=int, default=50, help="Minimum members expected for a realistic seed.")
        parser.add_argument("--min-ledgers", type=int, default=100, help="Minimum usage ledger rows expected.")

    def handle(self, *args, **options):
        errors: list[str] = []
        warnings: list[str] = []
        facts: list[str] = []

        def error(msg: str):
            errors.append(msg)

        def warn(msg: str):
            warnings.append(msg)

        def fact(msg: str):
            facts.append(msg)

        User = get_user_model()
        today = timezone.localdate()

        counts = {
            "users": User.objects.count(),
            "staff": StaffProfile.objects.count(),
            "members": Member.objects.count(),
            "plans": Plan.objects.count(),
            "plan_benefits": PlanBenefit.objects.count(),
            "packages": MemberPackage.objects.count(),
            "invoices": Invoice.objects.count(),
            "payments": Payment.objects.count(),
            "entitlements": Entitlement.objects.count(),
            "usage_ledgers": UsageLedger.objects.count(),
            "attendance_logs": AttendanceLog.objects.count(),
            "shifts": Shift.objects.count(),
            "shift_closes": ShiftClose.objects.count(),
            "pt_bookings": PTSessionBooking.objects.count(),
            "group_classes": GroupClass.objects.count(),
            "class_sessions": GroupClassSession.objects.count(),
            "class_bookings": ClassBooking.objects.count(),
            "waitlist_entries": WaitlistEntry.objects.count(),
            "care_tickets": CareTicket.objects.count(),
            "care_logs": CareTicketLog.objects.count(),
            "audit_logs": AuditLog.objects.count(),
            "workout_plans": WorkoutPlan.objects.count(),
            "body_metrics": BodyMetric.objects.count(),
            "qr_tokens": QrCheckinToken.objects.count(),
        }
        for key, value in counts.items():
            fact(f"{key}: {value}")

        # Demo account / actor coverage.
        expected_demo = {
            "manager01": UserRole.MANAGER,
            "letan01": UserRole.RECEPTIONIST,
            "pt01": UserRole.PT,
            "member01": UserRole.MEMBER,
        }
        for username, role in expected_demo.items():
            user = User.objects.filter(username=username).select_related("profile").first()
            if not user:
                error(f"Missing demo user {username}. Run seed_fitcore_realistic.")
                continue
            actual_role = getattr(getattr(user, "profile", None), "role", None)
            if actual_role != role:
                error(f"Demo user {username} role mismatch: expected {role}, got {actual_role}.")
            if role == UserRole.MEMBER and not hasattr(user, "member_profile"):
                error("member01 is not linked to Member.user.")
            if role != UserRole.MEMBER and not hasattr(user, "staff_profile"):
                error(f"{username} is not linked to StaffProfile.")

        if counts["members"] < options["min_members"]:
            warn(f"Member count is low ({counts['members']}). Recommended >= {options['min_members']} for realistic UI.")
        if counts["usage_ledgers"] < options["min_ledgers"]:
            error(f"UsageLedger count is low ({counts['usage_ledgers']}). Entitlement history is not rich enough.")

        # Staff and member linkage.
        staff_by_role = Counter(StaffProfile.objects.values_list("role", flat=True))
        for role in [StaffProfile.Role.MANAGER, StaffProfile.Role.RECEPTIONIST, StaffProfile.Role.PT]:
            if staff_by_role[role] == 0:
                error(f"No active staff profile for role {role}.")
        assigned_members = Member.objects.exclude(assigned_pt__isnull=True).count()
        if assigned_members == 0:
            warn("No members assigned to PT. PT pages may look empty.")

        # Plan and benefit coverage.
        plan_kinds = Counter(Plan.objects.values_list("plan_kind", flat=True))
        for kind in [Plan.PlanKind.MEMBERSHIP, Plan.PlanKind.PT_PACKAGE, Plan.PlanKind.GROUP_CLASS_PACKAGE, Plan.PlanKind.ADDON]:
            if plan_kinds[kind] == 0:
                warn(f"No plan of kind {kind}.")
        benefit_types = Counter(PlanBenefit.objects.values_list("benefit_type", flat=True))
        for benefit_type in [PlanBenefit.BenefitType.GYM_ACCESS, PlanBenefit.BenefitType.PT_SESSION, PlanBenefit.BenefitType.GROUP_CLASS, PlanBenefit.BenefitType.BODY_METRICS]:
            if benefit_types[benefit_type] == 0:
                warn(f"No PlanBenefit of type {benefit_type}.")

        # Payment/shift consistency.
        cash_without_shift = Payment.objects.filter(method=Payment.Method.CASH, shift__isnull=True, status=Payment.Status.PAID).count()
        non_cash_with_shift = Payment.objects.filter(method__in=[Payment.Method.CARD, Payment.Method.TRANSFER], shift__isnull=False).count()
        if cash_without_shift:
            error(f"{cash_without_shift} paid CASH payment(s) have no shift.")
        if non_cash_with_shift:
            error(f"{non_cash_with_shift} CARD/TRANSFER payment(s) incorrectly have shift.")

        total_balance = Invoice.objects.aggregate(total=Sum("balance_amount"))["total"] or Decimal("0")
        mismatched_invoice_status = Invoice.objects.filter(Q(status=Invoice.Status.PAID, balance_amount__gt=0) | Q(status__in=[Invoice.Status.UNPAID, Invoice.Status.PARTIAL], balance_amount=0)).count()
        if mismatched_invoice_status:
            warn(f"{mismatched_invoice_status} invoice(s) have status/balance mismatch.")
        fact(f"open_invoice_balance: {int(total_balance)}")

        # Entitlement/ledger consistency.
        ent_mismatch = 0
        bad_ledger_balance = 0
        for ent in Entitlement.objects.prefetch_related("ledger_entries"):
            if ent.entitlement_type != EntitlementType.GYM_ACCESS and ent.remaining_qty != max(ent.total_qty - ent.used_qty, 0):
                ent_mismatch += 1
            previous = None
            for ledger in ent.ledger_entries.order_by("created_at", "id"):
                if ledger.balance_after != ledger.balance_before + ledger.delta:
                    bad_ledger_balance += 1
                previous = ledger.balance_after
            if previous is not None and previous != ent.remaining_qty:
                ent_mismatch += 1
        if ent_mismatch:
            error(f"{ent_mismatch} entitlement(s) have remaining/ledger mismatch.")
        if bad_ledger_balance:
            error(f"{bad_ledger_balance} usage ledger row(s) have invalid balance_after.")

        # Schedule data richness.
        upcoming_pt = PTSessionBooking.objects.filter(start_time__date__gte=today).count()
        upcoming_class = GroupClassSession.objects.filter(start_time__date__gte=today).count()
        if upcoming_pt == 0:
            warn("No upcoming PT booking. PT schedule may look empty.")
        if upcoming_class == 0:
            warn("No upcoming class session. Manager/receptionist calendar may look empty.")
        waitlist_waiting = WaitlistEntry.objects.filter(status=WaitlistStatus.WAITING).count()
        if waitlist_waiting == 0:
            warn("No waiting waitlist entries. Waitlist workflow has no demo data.")

        # Care, audit and workout data coverage.
        open_care = CareTicket.objects.filter(status__in=CareTicket.OPEN_STATUSES).count()
        if open_care == 0:
            warn("No open care tickets. Receptionist/manager care pages may look empty.")
        if CareTicketLog.objects.count() < max(1, CareTicket.objects.count() // 2):
            warn("CareTicketLog count is low compared to CareTicket count.")
        if AuditLog.objects.count() == 0:
            warn("AuditLog is empty. Manager audit page will look empty.")
        if WorkoutPlan.objects.count() == 0 or BodyMetric.objects.count() == 0:
            warn("WorkoutPlan/BodyMetric data is empty. PT/member progress pages may look empty.")

        self.stdout.write(self.style.MIGRATE_HEADING("FitCore database quality summary"))
        for line in facts:
            self.stdout.write(f"- {line}")
        if warnings:
            self.stdout.write(self.style.WARNING(f"\nWarnings ({len(warnings)}):"))
            for line in warnings:
                self.stdout.write(f"- {line}")
        if errors:
            self.stdout.write(self.style.ERROR(f"\nCritical issues ({len(errors)}):"))
            for line in errors:
                self.stdout.write(f"- {line}")
            if options["strict"]:
                raise SystemExit(1)
            return
        self.stdout.write(self.style.SUCCESS("\nFitCore database quality check passed."))
