from datetime import timedelta

from django.db.models import Q, Sum
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework import status

from fitcore.permissions import IsManager
from sales.models import AuditLog, MemberPackage

from .models import Entitlement, EntitlementType, UsageLedger
from .serializers import AdjustEntitlementSerializer, EntitlementSerializer, GrantEntitlementSerializer, UsageLedgerSerializer

from .services import EntitlementError, grant_entitlement, manual_adjustment

ENTITLEMENT_LABELS = {
    "GYM_ACCESS": "Vào phòng tập",
    "PT_SESSION": "Buổi PT",
    "GROUP_CLASS": "Lớp nhóm",
    "BODY_METRICS": "Đo chỉ số cơ thể",
}

ACTION_LABELS = {
    "GRANT_FROM_PLAN": "Cấp từ gói tập",
    "INITIAL_GRANT": "Cấp ban đầu",
    "USE_PT_SESSION": "Sử dụng buổi PT",
    "USE_GROUP_CLASS": "Sử dụng lớp nhóm",
    "USE_BODY_METRICS": "Đo chỉ số cơ thể",
    "USE_GUEST_PASS": "Sử dụng vé khách",
    "MANUAL_GRANT": "Cấp thủ công",
    "MANUAL_ADJUSTMENT": "Điều chỉnh thủ công",
    "REFUND_REVERSAL": "Hoàn tác hoàn tiền",
    "FREEZE_HOLD": "Tạm ngưng",
    "UNFREEZE": "Kích hoạt lại",
}


class EntitlementViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsManager]
    queryset = Entitlement.objects.select_related("member_ref", "member_package_ref", "member_package_ref__plan").all()
    serializer_class = EntitlementSerializer
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    ordering_fields = ["created_at", "expiry_date", "remaining_qty"]

    def _is_expired_expr(self):
        today = timezone.localdate()
        return Q(expiry_date__lt=today) | (
            ~Q(entitlement_type=EntitlementType.GYM_ACCESS) & Q(remaining_qty__lte=0)
        )

    def _base_active_qs(self):
        today = timezone.localdate()
        return Entitlement.objects.filter(status="ACTIVE").exclude(self._is_expired_expr()).filter(
            Q(expiry_date__isnull=True) | Q(expiry_date__gte=today)
        )

    def list(self, request: Request, *args, **kwargs):
        qs = self.get_queryset().order_by("-created_at")
        q = request.query_params.get("q", "").strip()
        entitlement_type = request.query_params.get("entitlement_type")
        status = request.query_params.get("status")
        low_balance = request.query_params.get("low_balance")
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")

        if q:
            qs = qs.filter(Q(member_name__icontains=q) | Q(member_code__icontains=q) | Q(member_id__icontains=q))
        if entitlement_type:
            qs = qs.filter(entitlement_type=entitlement_type)
        if status:
            qs = qs.filter(status=status)
        if date_from:
            qs = qs.filter(expiry_date__gte=date_from)
        if date_to:
            qs = qs.filter(expiry_date__lte=date_to)
        if low_balance in ("true", "false"):
            today = timezone.localdate()
            soon = today + timedelta(days=7)
            low_q = Q(remaining_qty__lte=2) | Q(expiry_date__range=[today, soon])
            qs = qs.filter(low_q) if low_balance == "true" else qs.exclude(low_q)

        total = qs.count()
        page = max(int(request.query_params.get("page", 1)), 1)
        page_size = min(max(int(request.query_params.get("page_size", 12)), 1), 100)
        page_qs = qs[(page - 1) * page_size : page * page_size]

        rows = []
        today = timezone.localdate()
        soon = today + timedelta(days=7)
        for item in page_qs:
            package = item.member_package_ref or MemberPackage.objects.filter(member__member_code=item.member_code).select_related("plan").order_by("-end_date").first()
            member = item.member_ref
            is_expired = (item.expiry_date and item.expiry_date < today) or (
                item.entitlement_type != EntitlementType.GYM_ACCESS and item.remaining_qty <= 0
            )
            is_low = item.remaining_qty <= 2 or (item.expiry_date and today <= item.expiry_date <= soon)
            rows.append({
                "id": item.id,
                "member_code": item.member_code,
                "member_name": item.member_name,
                "phone": getattr(member, "phone", "") or "",
                "entitlement_type": item.entitlement_type,
                "entitlement_label": ENTITLEMENT_LABELS.get(item.entitlement_type, item.entitlement_type),
                "total_qty": item.total_qty,
                "used_qty": item.used_qty,
                "remaining_qty": item.remaining_qty,
                "unit": item.unit,
                "status": item.status,
                "status_label": item.get_status_display(),
                "start_date": item.effective_date,
                "expiry_date": item.expiry_date,
                "source_ref": item.source_ref,
                "package_name": package.plan.name if package else None,
                "is_low_balance": bool(is_low),
                "is_expired": bool(is_expired),
            })

        return Response({"count": total, "page": page, "page_size": page_size, "results": rows})

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request: Request):
        today = timezone.localdate()
        soon = today + timedelta(days=7)
        active_qs = self._base_active_qs()
        expired_q = self._is_expired_expr()
        
        aggs = Entitlement.objects.filter(status="ACTIVE").values("entitlement_type").annotate(
            total=Sum("total_qty"), used=Sum("used_qty"), remaining=Sum("remaining_qty")
        )
        agg_dict = {
            "PT_SESSION": {"total": 0, "used": 0, "remaining": 0},
            "GROUP_CLASS": {"total": 0, "used": 0, "remaining": 0},
            "BODY_METRICS": {"total": 0, "used": 0, "remaining": 0},
            "GYM_ACCESS": {"total": 0, "used": 0, "remaining": 0},
        }
        for a in aggs:
            t = a["entitlement_type"]
            if t in agg_dict:
                agg_dict[t] = {"total": a["total"] or 0, "used": a["used"] or 0, "remaining": a["remaining"] or 0}
                
        return Response({
            "active_entitlements_count": active_qs.filter(remaining_qty__gt=0).count(),
            "pt_sessions_remaining": agg_dict["PT_SESSION"]["remaining"],
            "group_class_remaining": agg_dict["GROUP_CLASS"]["remaining"],
            "body_metrics_remaining": agg_dict["BODY_METRICS"]["remaining"],
            "gym_access_active_count": active_qs.filter(entitlement_type=EntitlementType.GYM_ACCESS).count(),
            "low_balance_count": Entitlement.objects.filter(Q(remaining_qty__lte=2) | Q(expiry_date__range=[today, soon])).count(),
            "expired_count": Entitlement.objects.filter(expired_q).count(),
            "pending_adjustment_count": 0,
            "aggregate": agg_dict,
        })

    def retrieve(self, request: Request, *args, **kwargs):
        ent = self.get_object()
        ledger = UsageLedger.objects.filter(entitlement=ent).order_by("-created_at")[:10]
        package = ent.member_package_ref or MemberPackage.objects.filter(member__member_code=ent.member_code).select_related("plan").order_by("-end_date").first()
        member = ent.member_ref
        return Response({
            "entitlement": EntitlementSerializer(ent).data,
            "member": {"member_code": ent.member_code, "member_name": ent.member_name, "phone": getattr(member, "phone", "") or ""},
            "package": {"name": package.plan.name if package else None},
            "recent_ledger": [self._ledger_row(x) for x in ledger],
            "calculated_balance": {"total_qty": ent.total_qty, "used_qty": ent.used_qty, "remaining_qty": ent.remaining_qty},
        })

    def _ledger_row(self, item: UsageLedger):
        return {
            "id": item.id,
            "created_at": item.created_at,
            "action": item.action,
            "action_label": ACTION_LABELS.get(item.action, item.action),
            "delta": item.delta,
            "balance_after": item.balance_after,
            "actor_name": item.actor_name,
            "note": item.reason,
            "source_ref": item.reference_id,
        }

    @action(detail=True, methods=["get"], url_path="ledger")
    def ledger(self, request: Request, pk=None):
        return Response([self._ledger_row(x) for x in UsageLedger.objects.filter(entitlement=self.get_object())])



    @action(detail=True, methods=["post"], url_path="grant")
    def grant(self, request: Request, pk=None):
        serializer = GrantEntitlementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ent = self.get_object()
        actor_name = request.user.get_full_name() or request.user.username
        try:
            ent, ledger = grant_entitlement(
                entitlement=ent,
                qty=serializer.validated_data["qty"],
                actor_name=actor_name,
                reason=serializer.validated_data["reason"],
                reference_type=serializer.validated_data.get("reference_type") or "MANUAL",
                reference_id=serializer.validated_data.get("reference_id") or "",
                created_by=request.user,
            )
        except EntitlementError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        AuditLog.objects.create(
            actor=request.user,
            action=AuditLog.Action.UPDATE,
            object_type="Entitlement",
            object_id=str(ent.id),
            after_data={"delta": ledger.delta, "balance_after": ledger.balance_after, "reason": ledger.reason},
            metadata={"ledger_id": ledger.id, "action": ledger.action, "member_code": ent.member_code},
        )
        return Response({"entitlement": EntitlementSerializer(ent).data, "ledger": self._ledger_row(ledger)})

    @action(detail=True, methods=["post"], url_path="adjust")
    def adjust(self, request: Request, pk=None):
        serializer = AdjustEntitlementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ent = self.get_object()
        actor_name = request.user.get_full_name() or request.user.username
        try:
            ent, ledger = manual_adjustment(
                entitlement=ent,
                delta=serializer.validated_data["delta"],
                actor_name=actor_name,
                reason=serializer.validated_data["reason"],
                reference_type=serializer.validated_data.get("reference_type") or "MANUAL",
                reference_id=serializer.validated_data.get("reference_id") or "",
                created_by=request.user,
            )
        except EntitlementError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        AuditLog.objects.create(
            actor=request.user,
            action=AuditLog.Action.UPDATE,
            object_type="Entitlement",
            object_id=str(ent.id),
            after_data={"delta": ledger.delta, "balance_after": ledger.balance_after, "reason": ledger.reason},
            metadata={"ledger_id": ledger.id, "action": ledger.action, "member_code": ent.member_code},
        )
        return Response({"entitlement": EntitlementSerializer(ent).data, "ledger": self._ledger_row(ledger)})

    @action(detail=False, methods=["get"], url_path="ledger")
    def ledger_all(self, request: Request):
        qs = UsageLedger.objects.select_related("entitlement").order_by("-created_at")
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(
                Q(entitlement__member_code__icontains=q)
                | Q(entitlement__member_name__icontains=q)
                | Q(reference_id__icontains=q)
            )
        if request.query_params.get("entitlement_type"):
            qs = qs.filter(entitlement__entitlement_type=request.query_params["entitlement_type"])
        if request.query_params.get("action"):
            qs = qs.filter(action=request.query_params["action"])
        if request.query_params.get("date_from"):
            qs = qs.filter(created_at__date__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(created_at__date__lte=request.query_params["date_to"])
        rows = []
        for x in qs:
            rows.append({
                "id": x.id, "created_at": x.created_at,
                "member_code": x.entitlement.member_code, "member_name": x.entitlement.member_name,
                "entitlement_type": x.entitlement.entitlement_type,
                "entitlement_label": ENTITLEMENT_LABELS.get(x.entitlement.entitlement_type, x.entitlement.entitlement_type),
                "action": x.action, "action_label": ACTION_LABELS.get(x.action, x.action),
                "delta": x.delta, "balance_after": x.balance_after, "actor_name": x.actor_name,
                "note": x.reason, "source_ref": x.reference_id,
            })
        return Response({"count": len(rows), "results": rows})
