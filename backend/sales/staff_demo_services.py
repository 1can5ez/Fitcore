from __future__ import annotations

from dataclasses import dataclass

from django.contrib.auth import get_user_model
from django.db import transaction

from identity.models import UserProfile, UserRole

from .models import StaffProfile


DEMO_STAFF_PASSWORD = "123456"


@dataclass(frozen=True)
class DemoStaffAccount:
    username: str
    email: str
    role: str
    staff_code: str
    full_name: str


DEMO_STAFF_ACCOUNTS: tuple[DemoStaffAccount, ...] = (
    DemoStaffAccount("manager01", "manager01@fitcore.local", UserRole.MANAGER, "NV-MANAGER01", "Quản lý Demo"),
    DemoStaffAccount("letan01", "letan01@fitcore.local", UserRole.RECEPTIONIST, "NV-LETAN01", "Lễ tân Demo"),
    DemoStaffAccount("pt01", "pt01@fitcore.local", UserRole.PT, "NV-PT01", "PT Demo"),
)


def _status(created: bool, repaired: bool) -> str:
    if created:
        return "created"
    if repaired:
        return "repaired"
    return "ok"


@transaction.atomic
def ensure_demo_staff_accounts(*, reset_password: bool = False) -> dict[str, str]:
    """Ensure documented local/demo staff accounts without deleting users.

    Passwords are reset only when ``reset_password=True``. Demo seed commands can
    call this helper with the default to repair roles/status while preserving any
    locally customized passwords.
    """

    User = get_user_model()
    results: dict[str, str] = {}
    for account in DEMO_STAFF_ACCOUNTS:
        repaired = False
        user, created = User.objects.get_or_create(
            username=account.username,
            defaults={"email": account.email, "is_active": True},
        )
        if created:
            user.set_password(DEMO_STAFF_PASSWORD)
        elif reset_password and not user.check_password(DEMO_STAFF_PASSWORD):
            user.set_password(DEMO_STAFF_PASSWORD)
            repaired = True

        if user.email != account.email:
            user.email = account.email
            repaired = True
        if not user.is_active:
            user.is_active = True
            repaired = True
        user.save()

        profile, profile_created = UserProfile.objects.get_or_create(
            user=user,
            defaults={
                "role": account.role,
                "full_name": account.full_name,
                "employee_code": account.staff_code,
            },
        )
        if profile_created:
            repaired = True
        profile_updates = []
        for field, value in {"role": account.role, "full_name": account.full_name, "employee_code": account.staff_code}.items():
            if getattr(profile, field) != value:
                setattr(profile, field, value)
                profile_updates.append(field)
        if profile_updates:
            profile.save(update_fields=profile_updates)
            repaired = True

        staff = StaffProfile.objects.filter(user=user).first()
        if staff is None:
            staff = StaffProfile.objects.filter(staff_code=account.staff_code).first()
            if staff is not None and staff.user_id != user.id:
                staff.user = user
                repaired = True
        if staff is None:
            StaffProfile.objects.create(
                user=user,
                staff_code=account.staff_code,
                full_name=account.full_name,
                role=account.role,
                status=StaffProfile.Status.ACTIVE,
                branch_name="Cơ sở chính",
            )
            repaired = True
        else:
            staff_updates = []
            desired = {
                "staff_code": account.staff_code,
                "full_name": account.full_name,
                "role": account.role,
                "status": StaffProfile.Status.ACTIVE,
                "branch_name": staff.branch_name or "Cơ sở chính",
                "locked_at": None,
                "locked_reason": "",
            }
            for field, value in desired.items():
                if getattr(staff, field) != value:
                    setattr(staff, field, value)
                    staff_updates.append(field)
            if staff_updates:
                staff.save(update_fields=staff_updates + ["updated_at"])
                repaired = True

        results[account.username] = _status(created, repaired)
    return results
