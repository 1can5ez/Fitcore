from __future__ import annotations

from django.core.exceptions import PermissionDenied
from django.db.models import QuerySet

from fitcore.roles import is_manager, is_member, is_pt

from .models import Member


class FitCoreAccessError(PermissionDenied):
    pass


def get_member_for_user(user) -> Member | None:
    """Return the Member profile linked to a MEMBER account."""
    if not user or not getattr(user, "is_authenticated", False):
        return None
    return Member.objects.filter(user=user).first()


def get_assigned_members_for_pt(user) -> QuerySet[Member]:
    """Members assigned to a PT through Member.assigned_pt."""
    if not user or not getattr(user, "is_authenticated", False):
        return Member.objects.none()
    return Member.objects.filter(assigned_pt=user).order_by("full_name", "member_code")


def assert_member_owner(user, member: Member) -> Member:
    """Allow manager or the linked member account to access a Member."""
    if is_manager(user) or getattr(member, "user_id", None) == getattr(user, "id", None):
        return member
    raise FitCoreAccessError("Bạn chỉ được xem dữ liệu hội viên của chính mình.")


def assert_assigned_pt(user, member: Member) -> Member:
    """Allow manager or assigned PT to access a Member."""
    if is_manager(user) or getattr(member, "assigned_pt_id", None) == getattr(user, "id", None):
        return member
    raise FitCoreAccessError("PT chỉ được xem học viên được phân công.")


def visible_members_for_user(user) -> QuerySet[Member]:
    """Central selector for role-based member visibility."""
    if is_manager(user):
        return Member.objects.all()
    if is_pt(user):
        return get_assigned_members_for_pt(user)
    if is_member(user):
        return Member.objects.filter(user=user)
    return Member.objects.none()
