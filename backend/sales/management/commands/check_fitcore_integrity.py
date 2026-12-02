from __future__ import annotations

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand

from fitcore.roles import get_user_role
from identity.models import UserRole
from sales.models import CareTicket, Member, Payment, StaffProfile
from bookings.models import GroupClassSession, PTSessionBooking


class Command(BaseCommand):
    help = "Check cross-module FitCore data consistency for the 4 actor model."

    def add_arguments(self, parser):
        parser.add_argument("--strict", action="store_true", help="Exit with code 1 when any issue is found.")

    def handle(self, *args, **options):
        issues: list[tuple[str, str]] = []
        User = get_user_model()

        def add(code: str, message: str):
            issues.append((code, message))

        # Account/profile consistency.
        for user in User.objects.select_related("profile").filter(profile__role=UserRole.MEMBER):
            if not hasattr(user, "member_profile"):
                add("MEMBER_USER_WITHOUT_MEMBER", f"User {user.username} has MEMBER role but no Member.user link.")

        for user in User.objects.select_related("profile").filter(profile__role__in=[UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.PT]):
            if not hasattr(user, "staff_profile"):
                add("STAFF_USER_WITHOUT_STAFF_PROFILE", f"User {user.username} has staff role {user.profile.role} but no StaffProfile.")

        for staff in StaffProfile.objects.select_related("user", "user__profile"):
            profile_role = get_user_role(staff.user)
            if profile_role != staff.role:
                add("STAFF_ROLE_MISMATCH", f"Staff {staff.staff_code} has StaffProfile.role={staff.role}, UserProfile.role={profile_role}.")

        # Member/PT assignment consistency.
        for member in Member.objects.select_related("assigned_pt", "assigned_pt__profile").exclude(assigned_pt__isnull=True):
            if get_user_role(member.assigned_pt) != UserRole.PT:
                add("MEMBER_ASSIGNED_PT_INVALID", f"Member {member.member_code} assigned_pt is not PT.")

        # Payment/shift consistency.
        for payment in Payment.objects.select_related("invoice", "shift"):
            if payment.method == Payment.Method.CASH and payment.shift_id is None:
                add("CASH_PAYMENT_WITHOUT_SHIFT", f"Payment #{payment.id} is CASH but has no shift.")
            if payment.method in {Payment.Method.CARD, Payment.Method.TRANSFER} and payment.shift_id is not None:
                add("NON_CASH_PAYMENT_WITH_SHIFT", f"Payment #{payment.id} is {payment.method} but has shift {payment.shift_id}.")

        # Scheduling actor consistency.
        for booking in PTSessionBooking.objects.select_related("trainer", "trainer__profile"):
            if get_user_role(booking.trainer) != UserRole.PT:
                add("PT_BOOKING_TRAINER_INVALID", f"PT booking {booking.booking_code} trainer is not PT.")

        for session in GroupClassSession.objects.select_related("instructor", "instructor__profile"):
            if get_user_role(session.instructor) != UserRole.PT:
                add("CLASS_INSTRUCTOR_INVALID", f"Class session {session.session_code} instructor is not PT.")

        # Care assignment consistency.
        for ticket in CareTicket.objects.select_related("assigned_to", "assigned_to__profile").exclude(assigned_to__isnull=True):
            if not ticket.assigned_to.is_active:
                add("CARE_ASSIGNEE_INACTIVE", f"Care ticket {ticket.ticket_code} assigned_to inactive user {ticket.assigned_to.username}.")
            if get_user_role(ticket.assigned_to) not in {UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.PT}:
                add("CARE_ASSIGNEE_NOT_STAFF", f"Care ticket {ticket.ticket_code} assigned_to non-staff user {ticket.assigned_to.username}.")

        if not issues:
            self.stdout.write(self.style.SUCCESS("FitCore integrity check passed. No issues found."))
            return

        self.stdout.write(self.style.WARNING(f"FitCore integrity check found {len(issues)} issue(s):"))
        for code, message in issues:
            self.stdout.write(f"- [{code}] {message}")

        if options["strict"]:
            raise SystemExit(1)
