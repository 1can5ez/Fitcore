from decimal import Decimal

from django.db.models import Count, DecimalField, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsManager, IsReceptionist
from sales.models import Payment

from .models import Shift, ShiftClose
from .serializers import (
    PaymentInShiftSerializer,
    PendingApprovalItemSerializer,
    ShiftApprovalInputSerializer,
    ShiftCloseHistorySerializer,
    ShiftCloseInputSerializer,
    ShiftCloseSummarySerializer,
    ShiftOpenInputSerializer,
    ShiftRejectInputSerializer,
    ShiftSummarySerializer,
)
from .services import approve_shift_close, calculate_expected_cash, close_shift, get_current_shift, open_shift, reject_shift_close


def _parse_date_range(request):
    date_from = request.query_params.get("date_from")
    date_to = request.query_params.get("date_to")
    return date_from, date_to


class CurrentShiftView(APIView):
    permission_classes = [IsReceptionist]

    def get(self, request):
        shift = get_current_shift(request.user)
        if not shift:
            return Response({"detail": "Chưa có ca đang mở."}, status=404)
        cash_payments = Payment.objects.select_related("invoice__member", "collected_by").filter(shift=shift, method=Payment.Method.CASH, status=Payment.Status.PAID).order_by("-paid_at")
        return Response({
            "shift": ShiftSummarySerializer(shift).data,
            "expected_cash_amount": calculate_expected_cash(shift),
            "cash_payment_count": cash_payments.count(),
            "cash_payment_total": cash_payments.aggregate(total=Coalesce(Sum("amount"), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)))["total"],
            "cash_payments": PaymentInShiftSerializer(cash_payments, many=True).data,
        })


class OpenShiftView(APIView):
    permission_classes = [IsReceptionist]

    def post(self, request):
        serializer = ShiftOpenInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            shift = open_shift(
                name=data["name"],
                opening_cash_amount=data["opening_cash_amount"],
                scheduled_start_time=data.get("scheduled_start_time"),
                scheduled_end_time=data.get("scheduled_end_time"),
                user=request.user,
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response({"shift": ShiftSummarySerializer(shift).data}, status=201)


class CloseShiftView(APIView):
    permission_classes = [IsReceptionist]

    def post(self, request):
        serializer = ShiftCloseInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        shift = get_object_or_404(Shift, id=serializer.validated_data["shift_id"])
        try:
            result = close_shift(
                shift=shift,
                counted_cash_amount=serializer.validated_data["counted_cash_amount"],
                variance_reason=serializer.validated_data.get("variance_reason", ""),
                user=request.user,
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response({"close_summary": ShiftCloseSummarySerializer(result).data})


class CloseSummaryView(APIView):
    permission_classes = [IsReceptionist]

    def get(self, request, id):
        try:
            shift = Shift.objects.get(id=id)
            close_record = shift.close_record
        except (Shift.DoesNotExist, Exception):
            return Response({"detail": "Chưa có biên bản đóng ca."}, status=404)
        if shift.opened_by_id != request.user.id:
            return Response({"detail": "Bạn chỉ được xem ca của mình."}, status=403)
        return Response({"shift": ShiftSummarySerializer(shift).data, "close_summary": ShiftCloseSummarySerializer(close_record).data})


class ManagerShiftOverviewView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        today = timezone.localdate()
        month_start = today.replace(day=1)
        date_from, date_to = _parse_date_range(request)
        close_qs = ShiftClose.objects.select_related("shift", "closed_by", "approved_by")
        if date_from:
            close_qs = close_qs.filter(closed_at__date__gte=date_from)
        if date_to:
            close_qs = close_qs.filter(closed_at__date__lte=date_to)

        payment_qs = Payment.objects.filter(method=Payment.Method.CASH, status=Payment.Status.PAID)
        if date_from:
            payment_qs = payment_qs.filter(paid_at__date__gte=date_from)
        if date_to:
            payment_qs = payment_qs.filter(paid_at__date__lte=date_to)

        close_totals = close_qs.aggregate(
            total_expected=Coalesce(Sum("expected_cash_amount"), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)),
            total_counted=Coalesce(Sum("counted_cash_amount"), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)),
            total_variance=Coalesce(Sum("variance_amount"), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)),
            pending=Count("id", filter=Q(status=ShiftClose.Status.PENDING_APPROVAL)),
            approved=Count("id", filter=Q(status=ShiftClose.Status.APPROVED)),
            rejected=Count("id", filter=Q(status=ShiftClose.Status.REJECTED)),
            balanced=Count("id", filter=Q(status=ShiftClose.Status.BALANCED)),
        )
        cash_total = payment_qs.aggregate(total=Coalesce(Sum("amount"), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)))["total"]
        cash_today = Payment.objects.filter(method=Payment.Method.CASH, status=Payment.Status.PAID, paid_at__date=today).aggregate(total=Coalesce(Sum("amount"), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)))["total"]
        cash_month = Payment.objects.filter(method=Payment.Method.CASH, status=Payment.Status.PAID, paid_at__date__gte=month_start).aggregate(total=Coalesce(Sum("amount"), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)))["total"]
        return Response({
            "open_shifts": Shift.objects.filter(status=Shift.Status.OPEN).count(),
            "pending_approvals": close_totals["pending"],
            "approved_closes": close_totals["approved"],
            "rejected_closes": close_totals["rejected"],
            "balanced_closes": close_totals["balanced"],
            "total_expected_cash": close_totals["total_expected"],
            "total_counted_cash": close_totals["total_counted"],
            "total_variance": close_totals["total_variance"],
            "cash_total_in_range": cash_total,
            "cash_today": cash_today,
            "cash_month": cash_month,
        })


class ShiftHistoryView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = ShiftClose.objects.select_related("shift", "shift__opened_by", "closed_by", "approved_by").order_by("-closed_at", "-id")
        status = (request.query_params.get("status") or "").strip()
        q = (request.query_params.get("q") or "").strip()
        date_from, date_to = _parse_date_range(request)
        if status:
            qs = qs.filter(status=status)
        if q:
            qs = qs.filter(Q(shift__code__icontains=q) | Q(shift__name__icontains=q) | Q(closed_by__username__icontains=q) | Q(shift__opened_by__username__icontains=q))
        if date_from:
            qs = qs.filter(closed_at__date__gte=date_from)
        if date_to:
            qs = qs.filter(closed_at__date__lte=date_to)

        try:
            page = max(int(request.query_params.get("page") or 1), 1)
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = int(request.query_params.get("page_size") or 12)
        except (TypeError, ValueError):
            page_size = 12
        page_size = min(max(page_size, 1), 50)
        total = qs.count()
        start = (page - 1) * page_size
        end = start + page_size
        return Response({
            "count": total,
            "page": page,
            "page_size": page_size,
            "items": ShiftCloseHistorySerializer(qs[start:end], many=True).data,
        })


class PendingApprovalsView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        rows = ShiftClose.objects.select_related("shift", "shift__opened_by", "closed_by").filter(status=ShiftClose.Status.PENDING_APPROVAL).order_by("-closed_at")
        return Response({"items": PendingApprovalItemSerializer(rows, many=True).data})


class ApprovalDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, id):
        shift = get_object_or_404(Shift.objects.select_related("close_record", "opened_by", "close_record__closed_by"), id=id)
        if not hasattr(shift, "close_record"):
            return Response({"detail": "Chưa có biên bản đóng ca."}, status=404)

        cash_payments = Payment.objects.select_related("invoice__member", "collected_by").filter(shift=shift, method=Payment.Method.CASH, status=Payment.Status.PAID).order_by("-paid_at")
        return Response({
            "shift": ShiftSummarySerializer(shift).data,
            "close_summary": ShiftCloseSummarySerializer(shift.close_record).data,
            "cash_payments": PaymentInShiftSerializer(cash_payments, many=True).data,
        })


class ApproveShiftCloseView(APIView):
    permission_classes = [IsManager]

    def post(self, request, id):
        serializer = ShiftApprovalInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        close_record = get_object_or_404(ShiftClose.objects.select_related("shift"), id=id)
        try:
            updated = approve_shift_close(close_record=close_record, manager_note=serializer.validated_data.get("manager_note", ""), user=request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response({"message": "Đã duyệt biên bản đóng ca thành công.", "close_summary": ShiftCloseSummarySerializer(updated).data})


class RejectShiftCloseView(APIView):
    permission_classes = [IsManager]

    def post(self, request, id):
        serializer = ShiftRejectInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        close_record = get_object_or_404(ShiftClose.objects.select_related("shift"), id=id)
        try:
            updated = reject_shift_close(close_record=close_record, manager_note=serializer.validated_data["manager_note"], user=request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response({"message": "Đã từ chối biên bản đóng ca.", "close_summary": ShiftCloseSummarySerializer(updated).data})
