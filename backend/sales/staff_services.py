from __future__ import annotations

from datetime import date
from typing import Any

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from identity.models import UserProfile
from shifts.models import Shift

from .models import CareTicket, Member, StaffAuditLog, StaffProfile

STAFF_ROLES = ["MANAGER", "RECEPTIONIST", "PT"]
ROLE_LABEL = {"MANAGER": "Quản lý", "RECEPTIONIST": "Lễ tân", "PT": "Huấn luyện viên"}
STATUS_LABEL = {"ACTIVE": "Đang hoạt động", "LOCKED": "Đã khóa", "INACTIVE": "Tạm ngưng", "ON_LEAVE": "Nghỉ phép"}


def generate_staff_code() -> str:
    last = StaffProfile.objects.order_by("-id").first()
    seq = 1
    if last and last.staff_code.startswith("NV-"):
        try:
            seq = int(last.staff_code.split("-")[1]) + 1
        except Exception:
            seq = StaffProfile.objects.count() + 1
    return f"NV-{seq:04d}"


def write_staff_audit_log(target_staff: StaffProfile, action: str, actor=None, before=None, after=None, note: str = ""):
    return StaffAuditLog.objects.create(actor=actor, target_staff=target_staff, action=action, before=before or {}, after=after or {}, note=note or "")


def _build_full_name(user) -> str:
    full_name = f"{(user.first_name or '').strip()} {(user.last_name or '').strip()}".strip()
    return full_name or user.username or user.email


@transaction.atomic
def backfill_staff_profiles(actor=None) -> int:
    User = get_user_model()
    created = 0
    for user in User.objects.filter(profile__role__in=STAFF_ROLES).select_related("profile"):
        if hasattr(user, "staff_profile"):
            continue
        staff = StaffProfile.objects.create(
            user=user,
            staff_code=generate_staff_code(),
            full_name=_build_full_name(user),
            role=user.profile.role,
            status=StaffProfile.Status.ACTIVE if user.is_active else StaffProfile.Status.LOCKED,
            title=ROLE_LABEL.get(user.profile.role, ""),
            phone=user.profile.phone or "",
            branch_name="",
        )
        write_staff_audit_log(staff, "BACKFILL", actor=actor, after={"role": staff.role, "status": staff.status})
        created += 1
    return created


def create_staff_user_and_profile(data: dict[str, Any], actor=None) -> StaffProfile:
    User = get_user_model()
    email = (data.get("email") or "").strip()
    role = data.get("role")
    if role not in STAFF_ROLES:
        raise ValueError("Vai trò không hợp lệ.")
    if not email:
        raise ValueError("Email là bắt buộc.")
    if User.objects.filter(email__iexact=email).exists():
        raise ValueError("Email đã tồn tại.")
    pwd = data.get("temporary_password")
    if not pwd:
        raise ValueError("Mật khẩu tạm thời là bắt buộc.")
    username = email.split("@")[0]
    base = username
    idx = 1
    while User.objects.filter(username=username).exists():
        idx += 1
        username = f"{base}{idx}"
    user = User.objects.create_user(username=username, email=email, password=pwd, is_active=True)
    UserProfile.objects.create(user=user, role=role, full_name=data.get("full_name", "").strip(), phone=data.get("phone", ""))
    staff = StaffProfile.objects.create(
        user=user,
        staff_code=generate_staff_code(),
        full_name=data.get("full_name", "").strip(),
        phone=data.get("phone", ""),
        role=role,
        title=data.get("title", ""),
        branch_name=data.get("branch_name", ""),
        status=StaffProfile.Status.ACTIVE,
        hire_date=data.get("hire_date") or None,
    )
    write_staff_audit_log(staff, "CREATE", actor=actor, after={"role": staff.role})
    return staff


def update_staff_profile(staff: StaffProfile, payload: dict[str, Any], actor=None) -> StaffProfile:
    before = {
        "role": staff.role,
        "status": staff.status,
        "full_name": staff.full_name,
        "phone": staff.phone,
    }
    for f in ["full_name", "phone", "title", "branch_name", "status", "hire_date", "note"]:
        if f in payload:
            setattr(staff, f, payload.get(f))
    action = "UPDATE"
    profile_update_fields: list[str] = []
    if "role" in payload and payload["role"] in STAFF_ROLES and payload["role"] != staff.role:
        staff.role = payload["role"]
        staff.user.profile.role = staff.role
        profile_update_fields.append("role")
        action = "ROLE_CHANGE"
    if "full_name" in payload:
        staff.user.profile.full_name = staff.full_name
        profile_update_fields.append("full_name")
    if "phone" in payload:
        staff.user.profile.phone = staff.phone or ""
        profile_update_fields.append("phone")
    if profile_update_fields:
        staff.user.profile.save(update_fields=sorted(set(profile_update_fields)))
    staff.save()
    if staff.status == StaffProfile.Status.LOCKED:
        staff.user.is_active = False
        staff.user.save(update_fields=["is_active"])
    elif staff.status == StaffProfile.Status.ACTIVE:
        staff.user.is_active = True
        staff.user.save(update_fields=["is_active"])
    write_staff_audit_log(
        staff,
        action,
        actor=actor,
        before=before,
        after={"role": staff.role, "status": staff.status, "full_name": staff.full_name, "phone": staff.phone},
    )
    return staff


def lock_staff_account(staff: StaffProfile, reason: str, actor=None):
    staff.status = StaffProfile.Status.LOCKED
    staff.locked_at = timezone.now()
    staff.locked_reason = reason
    staff.save(update_fields=["status", "locked_at", "locked_reason", "updated_at"])
    staff.user.is_active = False
    staff.user.save(update_fields=["is_active"])
    write_staff_audit_log(staff, "LOCK", actor=actor, note=reason)


def unlock_staff_account(staff: StaffProfile, actor=None, note: str = ""):
    staff.status = StaffProfile.Status.ACTIVE
    staff.locked_at = None
    staff.locked_reason = ""
    staff.save(update_fields=["status", "locked_at", "locked_reason", "updated_at"])
    staff.user.is_active = True
    staff.user.save(update_fields=["is_active"])
    write_staff_audit_log(staff, "UNLOCK", actor=actor, note=note)


def reset_staff_password(staff: StaffProfile, temporary_password: str, actor=None):
    staff.user.set_password(temporary_password)
    staff.user.save(update_fields=["password"])
    write_staff_audit_log(staff, "RESET_PASSWORD", actor=actor)


def get_staff_permissions_by_role(role: str) -> list[dict[str, Any]]:
    return [{"code": role, "label": "Quyền theo vai trò", "enabled": True}]


def build_staff_care_context(staff: StaffProfile) -> dict[str, int]:
    qs = CareTicket.objects.filter(assigned_to=staff.user)
    return {
        "assigned_tickets": qs.count(),
        "open_tickets": qs.filter(status__in=["NEW", "IN_PROGRESS", "OVERDUE"]).count(),
        "overdue_tickets": qs.filter(status="OVERDUE").count(),
        "successful_tickets": qs.filter(status="SUCCESSFUL").count(),
    }


def build_staff_receptionist_context(staff: StaffProfile) -> dict[str, Any]:
    today = timezone.localdate()
    shift = Shift.objects.filter(opened_by=staff.user, opened_at__date=today).order_by("-opened_at").first()
    return {"shift_today": bool(shift), "open_shift": getattr(shift, "name", None), "shift_status": getattr(shift, "status", None), "payments_today": 0, "invoices_today": 0, "checkins_today": 0}


def build_staff_pt_context(staff: StaffProfile) -> dict[str, Any]:
    if staff.role != StaffProfile.Role.PT:
        return {"assigned_members": 0, "pt_sessions_today": 0, "group_classes_today": 0, "upcoming_sessions": []}

    today = timezone.localdate()
    assigned_members = Member.objects.filter(assigned_pt=staff.user).count()

    # Local imports avoid coupling staff services to scheduling models at import time.
    from bookings.models import GroupClassSession, PTSessionBooking

    pt_sessions_today = PTSessionBooking.objects.filter(trainer=staff.user, start_time__date=today).count()
    group_classes_today = GroupClassSession.objects.filter(instructor=staff.user, start_time__date=today).count()
    upcoming_sessions = [
        {
            "booking_code": b.booking_code,
            "member_name": b.member.full_name,
            "start_time": b.start_time,
            "status": b.status,
        }
        for b in PTSessionBooking.objects.select_related("member")
        .filter(trainer=staff.user, start_time__gte=timezone.now())
        .order_by("start_time")[:5]
    ]
    return {
        "assigned_members": assigned_members,
        "pt_sessions_today": pt_sessions_today,
        "group_classes_today": group_classes_today,
        "upcoming_sessions": upcoming_sessions,
    }
