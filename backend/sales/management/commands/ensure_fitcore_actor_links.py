from __future__ import annotations

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from identity.models import UserProfile, UserRole
from sales.models import Member, Payment, StaffProfile
from sales.staff_services import backfill_staff_profiles


class Command(BaseCommand):
    help = "Ensure the 4 FitCore actors are linked through UserProfile, StaffProfile and Member."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Allow running when DEBUG=False.")
        parser.add_argument("--fix-payments", action="store_true", help="Detach shift from non-cash payments.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options.get("force"):
            raise CommandError("ensure_fitcore_actor_links chỉ chạy khi DEBUG=True hoặc truyền --force.")

        User = get_user_model()
        created_or_updated = []

        def ensure_user(username: str, role: str, full_name: str, email: str, *, employee_code: str = "", member_code: str = ""):
            user, _ = User.objects.get_or_create(username=username, defaults={"email": email})
            user.email = email
            user.is_active = True
            user.set_password("123456")
            user.save()
            UserProfile.objects.update_or_create(
                user=user,
                defaults={
                    "role": role,
                    "full_name": full_name,
                    "phone": getattr(getattr(user, "profile", None), "phone", "") or "",
                    "employee_code": employee_code,
                    "member_code": member_code,
                },
            )
            created_or_updated.append(username)
            return user

        manager = ensure_user("manager01", UserRole.MANAGER, "Quản lý Demo", "manager01@fitcore.local", employee_code="NV-MANAGER01")
        receptionist = ensure_user("letan01", UserRole.RECEPTIONIST, "Lễ tân Demo", "letan01@fitcore.local", employee_code="NV-LETAN01")
        pt = ensure_user("pt01", UserRole.PT, "PT Demo", "pt01@fitcore.local", employee_code="NV-PT01")
        member_user = ensure_user("member01", UserRole.MEMBER, "Hội viên Demo", "member01@fitcore.local", member_code="FC-000001")

        backfill_staff_profiles(actor=manager)

        role_to_title = {UserRole.MANAGER: "Quản lý", UserRole.RECEPTIONIST: "Lễ tân", UserRole.PT: "Huấn luyện viên"}
        for user in (manager, receptionist, pt):
            StaffProfile.objects.update_or_create(
                user=user,
                defaults={
                    "staff_code": user.profile.employee_code or user.username.upper(),
                    "full_name": user.profile.full_name,
                    "phone": user.profile.phone or "",
                    "role": user.profile.role,
                    "title": role_to_title.get(user.profile.role, ""),
                    "branch_name": "FitCore Main",
                    "status": StaffProfile.Status.ACTIVE,
                },
            )

        member, _ = Member.objects.update_or_create(
            member_code="FC-000001",
            defaults={
                "user": member_user,
                "assigned_pt": pt,
                "full_name": "Hội viên Demo",
                "phone": "0901000001",
                "email": "member01@fitcore.local",
                "status": Member.Status.ACTIVE,
                "source": Member.Source.WALK_IN,
                "training_goal": "Tăng sức bền, cải thiện vóc dáng",
                "health_note": "Không có ghi chú sức khỏe đặc biệt",
            },
        )
        if member.user_id != member_user.id or member.assigned_pt_id != pt.id:
            member.user = member_user
            member.assigned_pt = pt
            member.save(update_fields=["user", "assigned_pt", "updated_at"])

        # Assign existing active members without PT to the demo PT so PT pages have real scope.
        assigned_count = Member.objects.filter(assigned_pt__isnull=True, status=Member.Status.ACTIVE).exclude(id=member.id).update(assigned_pt=pt)

        fixed_payments = 0
        if options.get("fix_payments"):
            fixed_payments = Payment.objects.filter(method__in=[Payment.Method.CARD, Payment.Method.TRANSFER], shift__isnull=False).update(shift=None, shift_label="")

        self.stdout.write(self.style.SUCCESS("FitCore actor links are ready."))
        self.stdout.write(f"Accounts ensured: {', '.join(created_or_updated)}")
        self.stdout.write(f"Member linked: member01 -> {member.member_code}; assigned_pt -> pt01")
        self.stdout.write(f"Existing active members assigned to pt01: {assigned_count}")
        if options.get("fix_payments"):
            self.stdout.write(f"Non-cash payments detached from shifts: {fixed_payments}")
