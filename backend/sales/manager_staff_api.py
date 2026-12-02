from django.db.models import Q
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsManager
from shifts.models import Shift

from .models import StaffAuditLog, StaffProfile
from .staff_services import (
    ROLE_LABEL,
    STATUS_LABEL,
    backfill_staff_profiles,
    build_staff_care_context,
    build_staff_pt_context,
    build_staff_receptionist_context,
    create_staff_user_and_profile,
    get_staff_permissions_by_role,
    lock_staff_account,
    reset_staff_password,
    unlock_staff_account,
    update_staff_profile,
)


def _staff_qs():
    return StaffProfile.objects.select_related("user").order_by("-id")


class ManagerStaffSummaryView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        backfill_staff_profiles()
        qs = _staff_qs()
        today = timezone.localdate()
        locked = qs.filter(Q(status="LOCKED") | Q(user__is_active=False)).count()
        on_shift = Shift.objects.filter(opened_at__date=today, status="OPEN").count()
        never_login = qs.filter(user__last_login__isnull=True).count()
        return Response({"total_staff": qs.count(), "receptionists": qs.filter(role="RECEPTIONIST").count(), "pts": qs.filter(role="PT").count(), "managers": qs.filter(role="MANAGER").count(), "locked_accounts": locked, "on_shift_today": on_shift, "accounts_need_attention": locked + never_login})


class ManagerStaffListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        backfill_staff_profiles()
        qs = _staff_qs()
        q = (request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(full_name__icontains=q) | Q(phone__icontains=q) | Q(user__email__icontains=q) | Q(staff_code__icontains=q))
        role = request.query_params.get("role")
        status = request.query_params.get("status")
        branch = request.query_params.get("branch")
        if role and role != "ALL":
            qs = qs.filter(role=role)
        if status and status != "ALL":
            qs = qs.filter(status=status)
        if branch and branch != "ALL":
            qs = qs.filter(branch_name=branch)
        shift_today = request.query_params.get("shift_today")
        if shift_today in {"1", "true", "TRUE"}:
            today = timezone.localdate()
            qs = qs.filter(user__opened_shifts__opened_at__date=today).distinct()
        page = max(int(request.query_params.get("page", 1)), 1)
        ps = max(int(request.query_params.get("page_size", 10)), 1)
        total = qs.count()
        items = qs[(page - 1) * ps : page * ps]
        today = timezone.localdate()
        results = []
        for s in items:
            open_shift = Shift.objects.filter(opened_by=s.user, opened_at__date=today, status="OPEN").first()
            results.append({"id": s.id, "staff_code": s.staff_code, "full_name": s.full_name, "role": s.role, "role_label": ROLE_LABEL.get(s.role, s.role), "title": s.title, "phone": s.phone, "email": s.user.email, "branch_name": s.branch_name, "status": s.status, "status_label": STATUS_LABEL.get(s.status, s.status), "last_login": s.user.last_login, "today_shift_label": getattr(open_shift, "name", None), "is_on_shift_now": bool(open_shift)})
        return Response({"count": total, "page": page, "page_size": ps, "results": results})

    def post(self, request):
        try:
            staff = create_staff_user_and_profile(request.data, actor=request.user)
            return Response({"id": staff.id, "staff_code": staff.staff_code}, status=201)
        except ValueError as ex:
            return Response({"detail": str(ex)}, status=400)


class ManagerStaffDetailUpdateView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk: int):
        s = StaffProfile.objects.select_related("user").get(pk=pk)
        today = timezone.localdate()
        open_shift = Shift.objects.filter(opened_by=s.user, opened_at__date=today, status="OPEN").first()
        return Response({
            "id": s.id,
            "staff_code": s.staff_code,
            "full_name": s.full_name,
            "role": s.role,
            "role_label": ROLE_LABEL.get(s.role, s.role),
            "title": s.title,
            "phone": s.phone,
            "email": s.user.email,
            "branch_name": s.branch_name,
            "status": s.status,
            "status_label": STATUS_LABEL.get(s.status, s.status),
            "hire_date": s.hire_date,
            "basic_info": {"staff_code": s.staff_code, "full_name": s.full_name, "phone": s.phone, "email": s.user.email, "branch_name": s.branch_name, "title": s.title},
            "account": {"username": s.user.username, "email": s.user.email, "is_active": s.user.is_active, "is_locked": s.status == "LOCKED", "last_login": s.user.last_login, "login_note": "Chưa từng đăng nhập" if not s.user.last_login else ""},
            "permissions": get_staff_permissions_by_role(s.role),
            "today_work": {"shift_label": getattr(open_shift, "name", None), "is_on_shift_now": bool(open_shift)},
            "receptionist_context": build_staff_receptionist_context(s),
            "pt_context": build_staff_pt_context(s),
            "care_context": build_staff_care_context(s),
            "recent_audit_logs": [{"action": a.action, "note": a.note, "created_at": a.created_at} for a in s.audit_logs.order_by("-created_at")[:10]],
        })

    def patch(self, request, pk: int):
        s = StaffProfile.objects.select_related("user").get(pk=pk)
        update_staff_profile(s, request.data, actor=request.user)
        return Response({"detail": "Đã cập nhật."})


class ManagerStaffLockView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk: int):
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            return Response({"detail": "Lý do khóa là bắt buộc."}, status=400)
        lock_staff_account(StaffProfile.objects.get(pk=pk), reason=reason, actor=request.user)
        return Response({"detail": "Đã khóa tài khoản."})


class ManagerStaffUnlockView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk: int):
        unlock_staff_account(StaffProfile.objects.get(pk=pk), actor=request.user, note=request.data.get("note", ""))
        return Response({"detail": "Đã mở khóa tài khoản."})


class ManagerStaffResetPasswordView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk: int):
        pwd = request.data.get("temporary_password")
        if not pwd:
            return Response({"detail": "Mật khẩu tạm thời là bắt buộc."}, status=400)
        reset_staff_password(StaffProfile.objects.get(pk=pk), temporary_password=pwd, actor=request.user)
        return Response({"detail": "Đã đặt lại mật khẩu."})


class ManagerStaffAttentionView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        rows = []
        for s in _staff_qs().filter(Q(status="LOCKED") | Q(user__last_login__isnull=True))[:20]:
            rows.append({"staff_code": s.staff_code, "full_name": s.full_name, "reason": "Tài khoản bị khóa" if s.status == "LOCKED" else "Chưa từng đăng nhập", "last_login": s.user.last_login})
        return Response(rows)


class ManagerStaffAuditLogsView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        logs = StaffAuditLog.objects.select_related("actor", "target_staff").order_by("-created_at")[:50]
        return Response({"results": [{"actor": getattr(l.actor, "username", None), "target_staff": l.target_staff.staff_code, "action": l.action, "note": l.note, "created_at": l.created_at} for l in logs]})
