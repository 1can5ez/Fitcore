from datetime import datetime

from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from entitlements.models import Entitlement, EntitlementStatus
from sales.models import Member

from .models import Booking, ServiceSlot, SlotStatus
from .serializers import BookingCreateSerializer, BookingListSerializer, CancelSerializer, EligibilityEntSerializer, MemberListSerializer, SlotSerializer
from .services import cancel_booking, create_booking
from fitcore.permissions import IsReceptionistOrManager


class ReceptionistBookingViewSet(ViewSet):
    permission_classes = [IsReceptionistOrManager]
    def members(self, request):
        return Response(MemberListSerializer(Member.objects.all().order_by("full_name"), many=True).data)

    def slots(self, request):
        qs = ServiceSlot.objects.filter(status=SlotStatus.OPEN).order_by("scheduled_start")
        slot_type = request.query_params.get("type")
        date_str = request.query_params.get("date")
        if slot_type:
            qs = qs.filter(slot_type=slot_type)
        if date_str:
            d = datetime.strptime(date_str, "%Y-%m-%d").date()
            qs = qs.filter(scheduled_start__date=d)
        return Response(SlotSerializer(qs, many=True).data)

    def eligibility(self, request):
        member_code = request.query_params.get("member_code", "")
        member = Member.objects.filter(member_code=member_code).first()
        if not member:
            return Response({"detail": "Không tìm thấy hội viên."}, status=404)
        ents = Entitlement.objects.filter(member_code=member_code, status=EntitlementStatus.ACTIVE, expiry_date__gte=timezone.localdate()).order_by("expiry_date")
        ent_data = EligibilityEntSerializer(ents, many=True).data
        can_pt = any(e["type_label"] == "Buổi tập với PT" and e["remaining_qty"] > 0 for e in ent_data)
        can_group = any(e["type_label"] == "Lớp nhóm" and e["remaining_qty"] > 0 for e in ent_data)
        warnings = [] if (can_pt or can_group) else ["Hội viên không còn quyền lợi phù hợp."]
        return Response({"member": MemberListSerializer(member).data, "entitlements": ent_data, "can_book_pt": can_pt, "can_book_group_class": can_group, "warnings": warnings})

    def list(self, request):
        qs = Booking.objects.filter(scheduled_start__gte=timezone.now()).order_by("scheduled_start")
        return Response(BookingListSerializer(qs, many=True).data)

    def create(self, request):
        ser = BookingCreateSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            booking, ent = create_booking(actor=request.user if request.user.is_authenticated else None, **{**ser.validated_data, "note": ser.validated_data.get("note", "")})
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) and exc.detail else str(exc.detail)
            return Response({"detail": detail}, status=400)
        return Response({"booking": BookingListSerializer(booking).data, "entitlement_after": EligibilityEntSerializer(ent).data, "message": "Đặt lịch thành công."}, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        booking = Booking.objects.filter(id=pk).first()
        if not booking:
            return Response({"detail": "Không tìm thấy lịch."}, status=404)
        ser = CancelSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        try:
            booking, ent = cancel_booking(booking=booking, cancel_reason=ser.validated_data.get("cancel_reason", ""), actor=request.user if request.user.is_authenticated else None)
        except ValidationError as exc:
            detail = exc.detail[0] if isinstance(exc.detail, list) and exc.detail else str(exc.detail)
            return Response({"detail": detail}, status=400)
        return Response({"booking": BookingListSerializer(booking).data, "entitlement_after": EligibilityEntSerializer(ent).data, "message": "Hủy lịch thành công."})

