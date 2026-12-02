from django.db import OperationalError, ProgrammingError
from django.db.models import Q
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsManager, IsReceptionistOrManager
from .models import Member, MembershipFreezeEndRequest, MembershipFreezeRequest
from .services import FREEZE_END_STATUS_LABELS, approve_freeze_end_request, create_freeze_end_request, reject_freeze_end_request


class EndRequestInputSerializer(serializers.Serializer):
    requested_end_date = serializers.DateField()
    note = serializers.CharField(required=False, allow_blank=True, default="")


def _row(item: MembershipFreezeEndRequest):
    fr = item.freeze_request
    actual_preview = (item.requested_end_date - fr.start_date).days + 1
    unused_preview = max(fr.freeze_days - actual_preview, 0)
    return {
        "id": item.id,
        "freeze_request_id": fr.id,
        "member_code": fr.member.member_code,
        "member_name": fr.member.full_name,
        "package_name": fr.member_package.plan.name,
        "freeze_start_date": fr.start_date,
        "original_end_date": fr.end_date,
        "requested_end_date": item.requested_end_date,
        "planned_freeze_days": fr.freeze_days,
        "actual_freeze_days_preview": actual_preview,
        "unused_days_preview": unused_preview,
        "note": item.note,
        "requested_by_name": getattr(getattr(item.requested_by, "profile", None), "full_name", "") if item.requested_by_id else "",
        "created_at": item.created_at,
        "status": item.status,
        "status_label": FREEZE_END_STATUS_LABELS.get(item.status, item.status),
    }


class ReceptionistFreezeEndRequestView(APIView):
    permission_classes = [IsReceptionistOrManager]
    def get(self, request, member_code, freeze_id):
        items = MembershipFreezeEndRequest.objects.filter(freeze_request_id=freeze_id, freeze_request__member__member_code=member_code).select_related("freeze_request__member_package__plan", "freeze_request__member", "requested_by__profile").order_by("-created_at")
        return Response({"items": [_row(i) for i in items]})

    def post(self, request, member_code, freeze_id):
        fr = MembershipFreezeRequest.objects.select_related("member", "member_package__plan").filter(id=freeze_id, member__member_code=member_code).first()
        if not fr:
            return Response({"detail": "Không tìm thấy yêu cầu bảo lưu."}, status=404)
        serializer = EndRequestInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            end_req = create_freeze_end_request(freeze_request=fr, requested_end_date=serializer.validated_data["requested_end_date"], note=serializer.validated_data.get("note", ""), actor=request.user)
            end_req = approve_freeze_end_request(end_request=end_req, actor=request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(_row(end_req), status=status.HTTP_201_CREATED)


class ManagerFreezeEndRequestListView(APIView):
    permission_classes = [IsManager]
    def get(self, request):
        try:
            qs = MembershipFreezeEndRequest.objects.select_related("freeze_request__member", "freeze_request__member_package__plan", "requested_by__profile").order_by("-created_at")
        except (OperationalError, ProgrammingError):
            return Response({"items": [], "detail": "Thiếu migration dữ liệu bảo lưu mở lại. Vui lòng chạy migrate."})
        q = (request.query_params.get("q") or "").strip()
        st = (request.query_params.get("status") or "").strip()
        if q:
            qs = qs.filter(Q(freeze_request__member__full_name__icontains=q) | Q(freeze_request__member__member_code__icontains=q) | Q(freeze_request__member__phone__icontains=q))
        if st:
            qs = qs.filter(status=st)
        try:
            return Response({"items": [_row(x) for x in qs]})
        except (OperationalError, ProgrammingError):
            return Response({"items": [], "detail": "Thiếu migration dữ liệu bảo lưu mở lại. Vui lòng chạy migrate."})


class ManagerFreezeEndApproveView(APIView):
    permission_classes = [IsManager]
    def post(self, request, end_request_id):
        end_req = MembershipFreezeEndRequest.objects.select_related("freeze_request__member", "freeze_request__member_package").get(id=end_request_id)
        try:
            end_req = approve_freeze_end_request(end_request=end_req, actor=request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(_row(end_req))


class ManagerFreezeEndRejectView(APIView):
    permission_classes = [IsManager]
    def post(self, request, end_request_id):
        end_req = MembershipFreezeEndRequest.objects.get(id=end_request_id)
        note = request.data.get("note", "") if isinstance(request.data, dict) else ""
        try:
            end_req = reject_freeze_end_request(end_request=end_req, actor=request.user, note=note)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(_row(end_req))
