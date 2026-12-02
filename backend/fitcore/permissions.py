from __future__ import annotations

from rest_framework.exceptions import NotAuthenticated, PermissionDenied
from rest_framework.permissions import BasePermission

from identity.models import UserRole

DENIED_MESSAGE = "Bạn không có quyền thực hiện thao tác này."
UNAUTH_MESSAGE = "Vui lòng đăng nhập để tiếp tục."


def _get_user_role(user) -> str | None:
    profile = getattr(user, "profile", None)
    return getattr(profile, "role", None)


class IsAuthenticatedUser(BasePermission):
    def has_permission(self, request, view) -> bool:
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            raise NotAuthenticated(detail=UNAUTH_MESSAGE)
        return True


class _RolePermission(IsAuthenticatedUser):
    allowed_roles: tuple[str, ...] = tuple()

    def has_permission(self, request, view) -> bool:
        super().has_permission(request, view)
        user = request.user
        if user.is_superuser:
            return True
        if _get_user_role(user) in self.allowed_roles:
            return True
        raise PermissionDenied(detail=DENIED_MESSAGE)


class IsReceptionist(_RolePermission):
    allowed_roles = (UserRole.RECEPTIONIST,)


class IsManager(_RolePermission):
    allowed_roles = (UserRole.MANAGER,)


class IsReceptionistOrManager(_RolePermission):
    allowed_roles = (UserRole.RECEPTIONIST, UserRole.MANAGER)
