from datetime import timedelta
from django.db import OperationalError, ProgrammingError
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from attendance.models import AttendanceLog
from entitlements.models import Entitlement
from fitcore.permissions import IsManager
from .models import Member, MemberAuditLog, MemberPackage, MembershipFreezeEndRequest, MembershipFreezeRequest, Plan
from .serializers import MemberBasicUpsertSerializer, MemberSerializer
from .services import calculate_member_debt, get_member_outstanding_invoices
from .views import (
    BOOKING_STATUS_LABELS,
    CHECKIN_LABELS,
    ENTITLEMENT_LABELS,
    INVOICE_STATUS_LABELS,
    PLAN_KIND_LABELS,
    STATUS_LABELS,
    _entitlement_summary,
    _membership_state,
    _next_member_code,
)


class ManagerMemberSummaryView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        today = timezone.localdate()
        month_start = today.replace(day=1)
        members = Member.objects.exclude(status="ARCHIVED")
        total = members.count()
        active = members.filter(status="ACTIVE").count()
        frozen = MembershipFreezeRequest.objects.filter(status=MembershipFreezeRequest.Status.ACTIVE).values("member_id").distinct().count()
        expired = members.filter(status="EXPIRED").count()
        debt_members = sum(1 for m in members if calculate_member_debt(m) > 0)
        expiring_soon = sum(1 for m in members if (p := _membership_state(m)[0]) and p.end_date <= today + timedelta(days=7))
        new_this_month = members.filter(id__isnull=False).count() if month_start else 0
        high_risk = 0
        for m in members:
            debt = calculate_member_debt(m) > 0
            last_checkin = AttendanceLog.objects.filter(Q(member_code=m.member_code) | Q(member_identifier=m.member_code)).order_by("-check_in_time").first()
            no_recent = (not last_checkin) or ((timezone.now() - last_checkin.check_in_time).days >= 7)
            rejected_recent = AttendanceLog.objects.filter(Q(member_code=m.member_code) | Q(member_identifier=m.member_code), status="REJECTED").exists()
            expiring = (p := _membership_state(m)[0]) and p.end_date <= today + timedelta(days=7)
            if debt or no_recent or rejected_recent or expiring:
                high_risk += 1
        return Response({"total_members": total, "active_members": active, "frozen_members": frozen, "expired_members": expired, "debt_members": debt_members, "high_risk_members": high_risk, "new_members_this_month": new_this_month, "expiring_soon_count": expiring_soon})


class ManagerMemberListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        status_filter = (request.query_params.get("status") or "").strip()
        has_debt = request.query_params.get("has_debt")
        expiring_soon = request.query_params.get("expiring_soon")
        page = max(int(request.query_params.get("page", 1)), 1)
        page_size = max(min(int(request.query_params.get("page_size", 10)), 50), 1)

        qs = Member.objects.exclude(status="ARCHIVED").order_by("member_code")
        if q:
            qs = qs.filter(Q(full_name__icontains=q) | Q(phone__icontains=q) | Q(member_code__icontains=q) | Q(email__icontains=q))
        if status_filter and status_filter != "DEBT":
            qs = qs.filter(status=status_filter)

        items = []
        today = timezone.localdate()
        for member in qs:
            debt = calculate_member_debt(member)
            if status_filter == "DEBT" and debt <= 0:
                continue
            if has_debt is not None and (str(has_debt).lower() == "true") != (debt > 0):
                continue
            current_membership, paid_until = _membership_state(member)
            member_expiring_soon = bool(current_membership and current_membership.end_date <= today + timedelta(days=7))
            if expiring_soon is not None and (str(expiring_soon).lower() == "true") != member_expiring_soon:
                continue
            last_checkin = AttendanceLog.objects.filter(Q(member_code=member.member_code) | Q(member_identifier=member.member_code)).order_by("-check_in_time").first()
            rejected = AttendanceLog.objects.filter(Q(member_code=member.member_code) | Q(member_identifier=member.member_code), status="REJECTED").exists()
            no_recent = (not last_checkin) or ((timezone.now() - last_checkin.check_in_time).days >= 7)
            items.append({"id": member.id, "member_code": member.member_code, "full_name": member.full_name, "phone": member.phone, "email": member.email, "gender": member.gender, "birthday": member.birthday, "status": member.status, "status_label": STATUS_LABELS.get(member.status, member.status), "current_package_name": current_membership.plan.name if current_membership else "Chưa có gói đang hoạt động", "membership_start_date": current_membership.start_date if current_membership else None, "membership_end_date": current_membership.end_date if current_membership else None, "paid_until": paid_until, "debt_amount": debt, "entitlement_summary": _entitlement_summary(member.member_code, today), "last_checkin_at": last_checkin.check_in_time if last_checkin else None, "last_checkin_status": last_checkin.status if last_checkin else None, "assigned_pt_name": "", "churn_risk_label": "Cần chú ý" if (debt > 0 or no_recent or rejected or member_expiring_soon) else "Ổn định", "quick_flags": {"has_debt": debt > 0, "expiring_soon": member_expiring_soon, "no_recent_checkin": no_recent, "has_rejected_checkin": rejected}})

        total = len(items)
        start = (page - 1) * page_size
        return Response({"count": total, "page": page, "page_size": page_size, "items": items[start:start + page_size]})

    def post(self, request):
        serializer = MemberBasicUpsertSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payload = serializer.validated_data
        member = Member.objects.create(member_code=_next_member_code(), status="ACTIVE", **payload)
        return Response(MemberSerializer(member).data, status=status.HTTP_201_CREATED)


class ManagerMemberDetailView(APIView):
    permission_classes = [IsManager]
    def get(self, request, member_code):
        try:
            member = Member.objects.get(member_code=member_code)
        except Member.DoesNotExist:
            return Response({"detail": "Không tìm thấy hội viên."}, status=404)
        today = timezone.localdate()
        current, paid_until = _membership_state(member)
        outstanding = get_member_outstanding_invoices(member)
        checkins = AttendanceLog.objects.filter(Q(member_code=member.member_code) | Q(member_identifier=member.member_code)).order_by("-check_in_time")[:10]
        active_freeze = MembershipFreezeRequest.objects.filter(member=member, status=MembershipFreezeRequest.Status.ACTIVE).order_by("-created_at").first()
        pending_freezes = list(MembershipFreezeRequest.objects.filter(member=member, status=MembershipFreezeRequest.Status.PENDING).order_by("-created_at")[:5])
        freeze_history = list(MembershipFreezeRequest.objects.filter(member=member).exclude(status=MembershipFreezeRequest.Status.PENDING).order_by("-created_at")[:10])
        try:
            pending_end_requests = MembershipFreezeEndRequest.objects.filter(
                freeze_request__member=member,
                status=MembershipFreezeEndRequest.Status.PENDING,
            ).order_by("-created_at")[:5]
        except (OperationalError, ProgrammingError):
            pending_end_requests = []
        return Response({"basic_info": {"full_name": member.full_name, "member_code": member.member_code, "phone": member.phone, "email": member.email, "gender": member.gender, "birthday": member.birthday, "address": member.address, "note": member.note, "status": member.status, "status_label": STATUS_LABELS.get(member.status, member.status), "created_at": None}, "current_membership": None if not current else {"package_name": current.plan.name, "plan_kind": current.plan.plan_kind, "plan_kind_label": PLAN_KIND_LABELS.get(current.plan.plan_kind, current.plan.plan_kind), "start_date": current.start_date, "end_date": current.end_date, "paid_until": paid_until, "remaining_days": (current.end_date - today).days, "status": current.status}, "freeze": {"is_frozen": bool(active_freeze), "active_freeze": None if not active_freeze else {"id": active_freeze.id, "start_date": active_freeze.start_date, "end_date": active_freeze.end_date, "reason": active_freeze.reason, "status_label": "Đang bảo lưu"}, "pending_requests": [{"id": x.id, "start_date": x.start_date, "end_date": x.end_date, "reason": x.reason, "status_label": "Chờ duyệt"} for x in pending_freezes], "pending_end_requests": [{"id": x.id, "freeze_request_id": x.freeze_request_id, "requested_end_date": x.requested_end_date, "note": x.note, "status_label": "Chờ duyệt"} for x in pending_end_requests], "history": [{"id": x.id, "start_date": x.start_date, "end_date": x.end_date, "reason": x.reason, "status": x.status} for x in freeze_history]}, "entitlements": _entitlement_summary(member.member_code, today), "debt": {"debt_amount": calculate_member_debt(member), "outstanding_invoices": [{"invoice_code": f"INV-{x['invoice'].id}", "total_amount": x["invoice"].total_amount, "paid_amount": x["invoice"].paid_amount, "remaining_amount": x["remaining_amount"], "created_at": x["invoice"].created_at, "status_label": INVOICE_STATUS_LABELS.get(x["invoice"].status, x["invoice"].status)} for x in outstanding]}, "invoices": [{"invoice_code": f"INV-{i.id}", "total_amount": i.total_amount, "paid_amount": i.paid_amount, "remaining_amount": max(i.total_amount - i.paid_amount, 0), "status_label": INVOICE_STATUS_LABELS.get(i.status, i.status), "created_at": i.created_at} for i in member.invoices.order_by("-created_at")[:10]], "attendance": {"recent_checkins": [{"checked_at": c.check_in_time, "result": c.status, "status": c.status, "result_label": CHECKIN_LABELS.get(c.status, c.status), "reason_label": c.reject_reason_label or c.note} for c in checkins], "last_checkin_at": checkins[0].check_in_time if checkins else None, "rejected_count_recent": sum(1 for c in checkins if c.status == "REJECTED")}, "bookings": [], "care": [], "quick_actions": {"can_sell_package": True, "can_collect_debt": calculate_member_debt(member) > 0, "can_checkin": member.status == "ACTIVE", "can_view_invoices": True, "can_view_entitlements": True}})

    def patch(self, request, member_code):
        member = Member.objects.get(member_code=member_code)
        serializer = MemberBasicUpsertSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        for k, v in serializer.validated_data.items(): setattr(member, k, v)
        member.save(update_fields=list(serializer.validated_data.keys()))
        return Response({"detail": "Đã cập nhật hồ sơ hội viên."})

class ManagerMemberArchiveView(APIView):
    permission_classes = [IsManager]
    def post(self, request, member_code):
        member = Member.objects.get(member_code=member_code)
        reason = (request.data.get("reason") or "Lưu trữ bởi quản lý").strip()
        active_package = member.packages.filter(status=MemberPackage.Status.ACTIVE, end_date__gte=timezone.localdate()).exists()
        if active_package or calculate_member_debt(member) > 0:
            return Response({"detail": "Không thể lưu trữ hội viên đang có gói hoạt động hoặc công nợ. Vui lòng xử lý nghiệp vụ trước."}, status=400)
        old_values = {"status": member.status, "archive_reason": member.archive_reason}
        member.status = "ARCHIVED"
        member.archived_at = timezone.now()
        member.archived_by = request.user if request.user.is_authenticated else None
        member.archive_reason = reason
        member.save(update_fields=["status", "archived_at", "archived_by", "archive_reason", "updated_at"])
        MemberAuditLog.objects.create(member=member, action=MemberAuditLog.Action.ARCHIVE, actor=request.user if request.user.is_authenticated else None, old_values=old_values, new_values={"status": member.status, "archive_reason": reason}, note=reason)
        return Response({"detail": "Đã lưu trữ hội viên."})
