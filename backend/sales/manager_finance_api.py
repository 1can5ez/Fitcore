from decimal import Decimal

from django.db.models import Count, DecimalField, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsManager
from .models import Invoice, Payment

INVOICE_STATUS_LABELS = {"PAID": "Thanh toán hoàn tất", "PARTIAL": "Thanh toán một phần", "UNPAID": "Chưa thanh toán"}
PAYMENT_METHOD_LABELS = {"CASH": "Tiền mặt", "CARD": "Thẻ", "TRANSFER": "Chuyển khoản"}


def _parse_date_range(request):
    date_from = request.query_params.get("date_from")
    date_to = request.query_params.get("date_to")
    return date_from, date_to


def _parse_invoice_id_from_query(q: str):
    raw = (q or "").strip()
    if not raw:
        return None
    normalized = raw.upper()
    if normalized.startswith("INV-"):
        normalized = normalized[4:]
    return int(normalized) if normalized.isdigit() else None


def _invoice_queryset(request):
    qs = Invoice.objects.select_related("member").prefetch_related("items", "payments").order_by("-created_at")
    q = (request.query_params.get("q") or "").strip()
    status = (request.query_params.get("status") or "").strip()
    date_from, date_to = _parse_date_range(request)
    if q:
        invoice_id = _parse_invoice_id_from_query(q)
        query = Q(member__member_code__icontains=q) | Q(member__full_name__icontains=q) | Q(member__phone__icontains=q)
        if invoice_id is not None:
            query = query | Q(id=invoice_id)
        qs = qs.filter(query)
    if status:
        qs = qs.filter(status=status)
    if date_from:
        qs = qs.filter(created_at__date__gte=date_from)
    if date_to:
        qs = qs.filter(created_at__date__lte=date_to)
    return qs


def _remaining(invoice):
    return max(Decimal(invoice.total_amount) - Decimal(invoice.paid_amount), Decimal("0"))


class ManagerFinanceSummaryView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        now = timezone.localtime()
        today = now.date()
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        revenue_today = Payment.objects.filter(paid_at__date=today).aggregate(total=Coalesce(Sum("amount"), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)))['total']
        revenue_month = Payment.objects.filter(paid_at__gte=month_start).aggregate(total=Coalesce(Sum("amount"), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)))['total']
        status_counts = Invoice.objects.aggregate(
            paid=Count("id", filter=Q(status=Invoice.Status.PAID)),
            partial=Count("id", filter=Q(status=Invoice.Status.PARTIAL)),
            unpaid=Count("id", filter=Q(status=Invoice.Status.UNPAID)),
        )
        open_debt_amount = sum(_remaining(i) for i in Invoice.objects.only("total_amount", "paid_amount"))
        method_totals = Payment.objects.aggregate(
            cash_total=Coalesce(Sum("amount", filter=Q(method=Payment.Method.CASH)), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)),
            card_total=Coalesce(Sum("amount", filter=Q(method=Payment.Method.CARD)), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)),
            transfer_total=Coalesce(Sum("amount", filter=Q(method=Payment.Method.TRANSFER)), Value(Decimal("0")), output_field=DecimalField(max_digits=12, decimal_places=0)),
        )
        return Response({
            "revenue_today": revenue_today,
            "revenue_month": revenue_month,
            "paid_invoices_count": status_counts["paid"],
            "partial_invoices_count": status_counts["partial"],
            "unpaid_invoices_count": status_counts["unpaid"],
            "open_debt_amount": open_debt_amount,
            **method_totals,
        })


class ManagerFinanceInvoiceListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        items = []
        for invoice in _invoice_queryset(request):
            items.append({
                "id": invoice.id,
                "invoice_code": invoice.invoice_code or f"INV-{invoice.id}",
                "member_code": invoice.member.member_code,
                "member_name": invoice.member.full_name,
                "created_at": invoice.created_at,
                "total_amount": invoice.total_amount,
                "paid_amount": invoice.paid_amount,
                "remaining_amount": _remaining(invoice),
                "status": invoice.status,
                "status_label": INVOICE_STATUS_LABELS.get(invoice.status, invoice.status),
                "item_count": invoice.items.count(),
            })
        return Response({"items": items})


class ManagerFinanceInvoiceDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, invoice_id):
        invoice = Invoice.objects.select_related("member").prefetch_related("items", "payments").get(id=invoice_id)
        return Response({
            "invoice": {
                "id": invoice.id,
                "invoice_code": invoice.invoice_code or f"INV-{invoice.id}",
                "created_at": invoice.created_at,
                "total_amount": invoice.total_amount,
                "paid_amount": invoice.paid_amount,
                "remaining_amount": _remaining(invoice),
                "status": invoice.status,
                "status_label": INVOICE_STATUS_LABELS.get(invoice.status, invoice.status),
            },
            "member": {
                "member_code": invoice.member.member_code,
                "member_name": invoice.member.full_name,
                "phone": invoice.member.phone,
            },
            "items": [{"id": i.id, "name": i.name, "item_type": i.item_type, "quantity": i.quantity, "unit_price": i.unit_price, "line_total": i.line_total} for i in invoice.items.all()],
            "payments": [{"id": p.id, "payment_code": p.payment_code or f"PAY-{p.id}", "amount": p.amount, "payment_method": p.method, "payment_method_label": PAYMENT_METHOD_LABELS.get(p.method, p.method), "paid_at": p.paid_at, "shift_id": p.shift_id, "shift_label": p.shift_label, "collected_by": getattr(getattr(p, "collected_by", None), "username", "")} for p in invoice.payments.all().order_by("-paid_at")],
        })


class ManagerFinancePaymentListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        qs = Payment.objects.select_related("invoice__member").order_by("-paid_at")
        q = (request.query_params.get("q") or "").strip()
        method = (request.query_params.get("payment_method") or "").strip()
        date_from, date_to = _parse_date_range(request)
        if q:
            invoice_id = _parse_invoice_id_from_query(q)
            query = Q(invoice__member__member_code__icontains=q) | Q(invoice__member__full_name__icontains=q) | Q(invoice__member__phone__icontains=q)
            if invoice_id is not None:
                query = query | Q(invoice_id=invoice_id)
            qs = qs.filter(query)
        if method:
            qs = qs.filter(method=method)
        if date_from:
            qs = qs.filter(paid_at__date__gte=date_from)
        if date_to:
            qs = qs.filter(paid_at__date__lte=date_to)
        items = [{
            "id": p.id,
            "payment_code": p.payment_code or f"PAY-{p.id}",
            "invoice_id": p.invoice_id,
            "invoice_code": p.invoice.invoice_code or f"INV-{p.invoice_id}",
            "member_code": p.invoice.member.member_code,
            "member_name": p.invoice.member.full_name,
            "amount": p.amount,
            "payment_method": p.method,
            "payment_method_label": PAYMENT_METHOD_LABELS.get(p.method, p.method),
            "status": p.status,
            "status_label": "Đã ghi nhận" if p.status == Payment.Status.PAID else p.status,
            "created_at": p.paid_at,
            "paid_at": p.paid_at,
            "shift_id": p.shift_id,
            "shift_label": p.shift_label,
            "collected_by": getattr(getattr(p, "collected_by", None), "username", ""),
            "transaction_ref": p.transaction_ref,
        } for p in qs]
        return Response({"items": items})


class ManagerFinanceDebtListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        items = []
        today = timezone.localdate()
        for i in _invoice_queryset(request):
            remaining = _remaining(i)
            if remaining <= 0:
                continue
            days_open = (today - timezone.localtime(i.created_at).date()).days
            items.append({
                "invoice_id": i.id,
                "invoice_code": i.invoice_code or f"INV-{i.id}",
                "member_code": i.member.member_code,
                "member_name": i.member.full_name,
                "phone": i.member.phone,
                "total_amount": i.total_amount,
                "paid_amount": i.paid_amount,
                "remaining_amount": remaining,
                "created_at": i.created_at,
                "days_open": days_open,
                "status_label": INVOICE_STATUS_LABELS.get(i.status, i.status),
            })
        return Response({"items": items})
