from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsManager, IsReceptionistOrManager
from .models import Member, MemberPackage, MembershipFreezeRequest
from .services import (
    FREEZE_STATUS_LABELS,
    approve_freeze_request,
    create_freeze_request,
    get_member_freezable_membership_packages,
    reject_freeze_request,
)


class FreezeRequestInputSerializer(serializers.Serializer):
    member_package_id = serializers.IntegerField(required=False)
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    reason = serializers.CharField()
    note = serializers.CharField(required=False, allow_blank=True, default="")


class FreezeRejectSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, default="")


def _to_dict(item: MembershipFreezeRequest):
    return {
        "id": item.id,
        "member_code": item.member.member_code,
        "member_name": item.member.full_name,
        "phone": item.member.phone,
        "package_name": item.member_package.plan.name,
        "start_date": item.start_date,
        "end_date": item.end_date,
        "freeze_days": item.freeze_days,
        "reason": item.reason,
        "note": item.note,
        "status": item.status,
        "status_label": FREEZE_STATUS_LABELS.get(item.status, item.status),
        "requested_by_name": getattr(getattr(item.requested_by, "profile", None), "full_name", "") if item.requested_by_id else "",
        "approved_by_name": getattr(getattr(item.approved_by, "profile", None), "full_name", "") if item.approved_by_id else "",
        "created_at": item.created_at,
    }


class ReceptionistMemberFreezeRequestView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request, member_code):
        member = Member.objects.get(member_code=member_code)
        items = MembershipFreezeRequest.objects.filter(member=member).select_related("member_package__plan", "requested_by__profile", "approved_by__profile").order_by("-created_at")
        return Response({"items": [_to_dict(i) for i in items]})

    def post(self, request, member_code):
        member = Member.objects.get(member_code=member_code)
        serializer = FreezeRequestInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        freezable = get_member_freezable_membership_packages(member)
        if not freezable.exists():
            return Response({"detail": "Hội viên chưa có gói hội viên đang hoạt động để bảo lưu."}, status=400)
        package_id = data.get("member_package_id")
        if not package_id and freezable.count() > 1:
            return Response({"detail": "Vui lòng chọn gói cần bảo lưu."}, status=400)
        package = freezable.first()
        if package_id:
            package = MemberPackage.objects.select_related("plan").filter(id=package_id).first()
            if not package:
                return Response({"detail": "Không tìm thấy gói hợp lệ để bảo lưu."}, status=400)
            if package.member_id != member.id:
                return Response({"detail": "Gói được chọn không thuộc hội viên này."}, status=400)
            if package.plan.plan_kind != "MEMBERSHIP":
                return Response({"detail": "Chỉ có thể bảo lưu gói hội viên."}, status=400)
            if package.status != MemberPackage.Status.ACTIVE:
                return Response({"detail": "Chỉ có thể bảo lưu gói đang hoạt động."}, status=400)
        try:
            fr = create_freeze_request(member=member, member_package=package, start_date=data["start_date"], end_date=data["end_date"], reason=data["reason"], note=data.get("note", ""), actor=request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(_to_dict(fr), status=status.HTTP_201_CREATED)


class ManagerFreezeRequestListView(APIView):
    permission_classes = [IsManager]
    def get(self, request):
        qs = MembershipFreezeRequest.objects.select_related("member", "member_package__plan", "requested_by__profile", "approved_by__profile").order_by("-created_at")
        q = (request.query_params.get("q") or "").strip()
        s = (request.query_params.get("status") or "").strip()
        date_from = (request.query_params.get("date_from") or "").strip()
        date_to = (request.query_params.get("date_to") or "").strip()
        if q:
            qs = qs.filter(Q(member__full_name__icontains=q) | Q(member__member_code__icontains=q) | Q(member__phone__icontains=q))
        if s:
            qs = qs.filter(status=s)
        if date_from:
            qs = qs.filter(start_date__gte=date_from)
        if date_to:
            qs = qs.filter(start_date__lte=date_to)
        return Response({"items": [_to_dict(x) for x in qs]})


class ManagerFreezeApproveView(APIView):
    permission_classes = [IsManager]
    def post(self, request, freeze_id):
        fr = MembershipFreezeRequest.objects.select_related("member", "member_package").get(id=freeze_id)
        try:
            fr = approve_freeze_request(freeze_request=fr, actor=request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(_to_dict(fr))


class ManagerFreezeRejectView(APIView):
    permission_classes = [IsManager]
    def post(self, request, freeze_id):
        fr = MembershipFreezeRequest.objects.get(id=freeze_id)
        serializer = FreezeRejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            fr = reject_freeze_request(freeze_request=fr, actor=request.user, note=serializer.validated_data.get("note", ""))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(_to_dict(fr))
