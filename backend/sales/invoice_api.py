from decimal import Decimal

from django.db.models import Q
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from shifts.services import get_current_shift

from .models import Invoice, Payment
from .services import finalize_paid_invoice, get_action_label
from fitcore.permissions import IsReceptionistOrManager

INVOICE_STATUS_LABELS = {"PAID": "Đã thanh toán", "PARTIAL": "Thanh toán một phần", "UNPAID": "Chưa thanh toán"}
PAYMENT_METHOD_LABELS = {"CASH": "Tiền mặt", "TRANSFER": "Chuyển khoản", "CARD": "Thẻ"}


class RecordPaymentInputSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=0, min_value=1)
    method = serializers.ChoiceField(choices=["CASH", "TRANSFER", "CARD"])


class ReceptionistInvoiceListView(APIView):
    permission_classes = [IsReceptionistOrManager]
    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        status_filter = (request.query_params.get("status") or "").strip()
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        invoices = Invoice.objects.select_related("member").prefetch_related("payments").order_by("-created_at")
        if status_filter:
            invoices = invoices.filter(status=status_filter)
        if q:
            invoices = invoices.filter(Q(member__member_code__icontains=q) | Q(member__full_name__icontains=q) | Q(member__phone__icontains=q) | Q(id__icontains=q))
        if date_from:
            invoices = invoices.filter(created_at__date__gte=date_from)
        if date_to:
            invoices = invoices.filter(created_at__date__lte=date_to)

        items = []
        for inv in invoices:
            latest_payment = inv.payments.order_by("-paid_at").first()
            remaining = max(inv.total_amount - inv.paid_amount, 0)
            status_label = "Đã thanh toán" if inv.paid_amount >= inv.total_amount else INVOICE_STATUS_LABELS.get(inv.status, inv.status)
            items.append({
                "id": inv.id,
                "invoice_code": f"INV-{inv.id}",
                "member_code": inv.member.member_code,
                "member_name": inv.member.full_name,
                "member_phone": inv.member.phone,
                "total_amount": inv.total_amount,
                "paid_amount": inv.paid_amount,
                "remaining_amount": remaining,
                "status_label": status_label,
                "created_at": inv.created_at,
                "latest_payment_method_label": PAYMENT_METHOD_LABELS.get(latest_payment.method, "") if latest_payment else "",
            })
        return Response({"items": items})


class ReceptionistInvoiceDetailView(APIView):
    permission_classes = [IsReceptionistOrManager]
    def get(self, request, invoice_id):
        try:
            invoice = Invoice.objects.select_related("member").prefetch_related("payments", "items").get(id=invoice_id)
        except Invoice.DoesNotExist:
            return Response({"detail": "Không tìm thấy hóa đơn."}, status=404)
        remaining = max(invoice.total_amount - invoice.paid_amount, 0)
        status_label = "Đã thanh toán" if invoice.paid_amount >= invoice.total_amount else INVOICE_STATUS_LABELS.get(invoice.status, invoice.status)
        membership_paid_until = invoice.member.packages.filter(
            status="ACTIVE",
            plan__plan_kind="MEMBERSHIP",
            end_date__gte=invoice.created_at.date(),
        ).order_by("-end_date").values_list("end_date", flat=True).first()
        return Response({
            "id": invoice.id,
            "invoice_code": f"INV-{invoice.id}",
            "total_amount": invoice.total_amount,
            "paid_amount": invoice.paid_amount,
            "remaining_amount": remaining,
            "status_label": status_label,
            "created_at": invoice.created_at,
            "member": {"id": invoice.member.id, "member_code": invoice.member.member_code, "full_name": invoice.member.full_name, "phone": invoice.member.phone},
            "membership_paid_until": membership_paid_until,
            "payments": [{"id": p.id, "amount": p.amount, "method_label": PAYMENT_METHOD_LABELS.get(p.method, p.method), "paid_at": p.paid_at} for p in invoice.payments.order_by("-paid_at")],
            "items": [{"id": it.id, "item_type_label": it.get_item_type_display(), "name": it.name, "quantity": it.quantity, "unit_price": it.unit_price, "line_total": it.line_total, "action_label": (it.note or (get_action_label(it.plan) if it.plan else ""))} for it in invoice.items.all().order_by("id")],
        })


class ReceptionistInvoiceRecordPaymentView(APIView):
    permission_classes = [IsReceptionistOrManager]
    def post(self, request, invoice_id):
        serializer = RecordPaymentInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            invoice = Invoice.objects.get(id=invoice_id)
        except Invoice.DoesNotExist:
            return Response({"detail": "Không tìm thấy hóa đơn."}, status=404)
        amount = serializer.validated_data["amount"]
        method = serializer.validated_data["method"]
        remaining_amount = max(Decimal(invoice.total_amount) - Decimal(invoice.paid_amount), Decimal("0"))
        if Decimal(amount) > remaining_amount:
            return Response({"detail": "Số tiền thanh toán vượt quá số tiền còn lại."}, status=status.HTTP_400_BAD_REQUEST)
        shift = None
        shift_label = ""
        if method == "CASH":
            current_shift = get_current_shift(request.user)
            if not current_shift or current_shift.status != "OPEN":
                return Response({"detail": "Chưa có ca thu ngân đang mở."}, status=status.HTTP_400_BAD_REQUEST)
            shift = current_shift
            shift_label = current_shift.name
        Payment.objects.create(invoice=invoice, amount=amount, method=method, shift=shift, shift_label=shift_label)
        invoice.paid_amount = Decimal(invoice.paid_amount) + Decimal(amount)
        invoice.status = "PAID" if invoice.paid_amount >= invoice.total_amount else "PARTIAL"
        invoice.save(update_fields=["paid_amount", "status"])
        if invoice.status == "PAID":
            finalize_paid_invoice(invoice, actor_name="Receptionist")
        return Response({"detail": "Đã ghi nhận thanh toán."}, status=201)
