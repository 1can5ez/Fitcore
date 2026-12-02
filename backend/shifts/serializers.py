from rest_framework import serializers

from sales.models import Payment

from .models import Shift, ShiftClose
from .services import SHIFT_CLOSE_STATUS_LABELS, SHIFT_STATUS_LABELS


class ShiftOpenInputSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    opening_cash_amount = serializers.DecimalField(max_digits=12, decimal_places=0)
    scheduled_start_time = serializers.TimeField(required=False, allow_null=True)
    scheduled_end_time = serializers.TimeField(required=False, allow_null=True)


class ShiftCloseInputSerializer(serializers.Serializer):
    shift_id = serializers.IntegerField()
    counted_cash_amount = serializers.DecimalField(max_digits=12, decimal_places=0)
    variance_reason = serializers.CharField(required=False, allow_blank=True)


class ShiftApprovalInputSerializer(serializers.Serializer):
    manager_note = serializers.CharField(required=False, allow_blank=True)


class ShiftRejectInputSerializer(serializers.Serializer):
    manager_note = serializers.CharField(required=True, allow_blank=False)


class PaymentInShiftSerializer(serializers.ModelSerializer):
    invoice_id = serializers.IntegerField(source="invoice.id")
    invoice_code = serializers.SerializerMethodField()
    member_code = serializers.CharField(source="invoice.member.member_code", default="")
    member_name = serializers.CharField(source="invoice.member.full_name", default="")
    payment_code = serializers.CharField(default="")
    collected_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Payment
        fields = [
            "id", "payment_code", "invoice_id", "invoice_code", "member_code", "member_name",
            "amount", "method", "status", "paid_at", "collected_by_name",
        ]

    def get_invoice_code(self, obj):
        return obj.invoice.invoice_code or f"INV-{obj.invoice_id}"

    def get_collected_by_name(self, obj):
        user = obj.collected_by
        if not user:
            return ""
        return getattr(getattr(user, "profile", None), "full_name", "") or user.get_full_name() or user.username


class ShiftSummarySerializer(serializers.ModelSerializer):
    status_label = serializers.SerializerMethodField()
    opened_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Shift
        fields = [
            "id", "code", "name", "opened_at", "opening_cash_amount", "scheduled_start_time",
            "scheduled_end_time", "status", "status_label", "opened_by_name",
        ]

    def get_status_label(self, obj):
        return SHIFT_STATUS_LABELS.get(obj.status, obj.status)

    def get_opened_by_name(self, obj):
        user = obj.opened_by
        if not user:
            return ""
        return getattr(getattr(user, "profile", None), "full_name", "") or user.get_full_name() or user.username


class ShiftCloseSummarySerializer(serializers.ModelSerializer):
    status_label = serializers.SerializerMethodField()
    shift_status_label = serializers.SerializerMethodField()
    closed_by_name = serializers.SerializerMethodField()
    approved_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ShiftClose
        fields = [
            "id", "closed_at", "expected_cash_amount", "counted_cash_amount", "variance_amount",
            "variance_reason", "status", "status_label", "manager_note", "approved_at",
            "shift_status_label", "closed_by_name", "approved_by_name",
        ]

    def get_status_label(self, obj):
        return SHIFT_CLOSE_STATUS_LABELS.get(obj.status, obj.status)

    def get_shift_status_label(self, obj):
        return SHIFT_STATUS_LABELS.get(obj.shift.status, obj.shift.status)

    def get_closed_by_name(self, obj):
        user = obj.closed_by
        if not user:
            return ""
        return getattr(getattr(user, "profile", None), "full_name", "") or user.get_full_name() or user.username

    def get_approved_by_name(self, obj):
        user = obj.approved_by
        if not user:
            return ""
        return getattr(getattr(user, "profile", None), "full_name", "") or user.get_full_name() or user.username


class PendingApprovalItemSerializer(serializers.ModelSerializer):
    shift_id = serializers.IntegerField(source="shift.id")
    shift_code = serializers.CharField(source="shift.code")
    shift_name = serializers.CharField(source="shift.name")
    opened_by_name = serializers.SerializerMethodField()
    closed_by_name = serializers.SerializerMethodField()
    status_label = serializers.SerializerMethodField()

    class Meta:
        model = ShiftClose
        fields = [
            "id", "shift_id", "shift_code", "shift_name", "closed_at", "opened_by_name", "closed_by_name",
            "expected_cash_amount", "counted_cash_amount", "variance_amount", "variance_reason", "status", "status_label",
        ]

    def get_opened_by_name(self, obj):
        user = obj.shift.opened_by
        if not user:
            return ""
        return getattr(getattr(user, "profile", None), "full_name", "") or user.get_full_name() or user.username

    def get_closed_by_name(self, obj):
        user = obj.closed_by
        if not user:
            return ""
        return getattr(getattr(user, "profile", None), "full_name", "") or user.get_full_name() or user.username

    def get_status_label(self, obj):
        return SHIFT_CLOSE_STATUS_LABELS.get(obj.status, obj.status)


class ShiftCloseHistorySerializer(serializers.ModelSerializer):
    shift_id = serializers.IntegerField(source="shift.id")
    shift_code = serializers.CharField(source="shift.code")
    shift_name = serializers.CharField(source="shift.name")
    opened_at = serializers.DateTimeField(source="shift.opened_at")
    opened_by_name = serializers.SerializerMethodField()
    closed_by_name = serializers.SerializerMethodField()
    approved_by_name = serializers.SerializerMethodField()
    status_label = serializers.SerializerMethodField()

    class Meta:
        model = ShiftClose
        fields = [
            "id", "shift_id", "shift_code", "shift_name", "opened_at", "closed_at", "opened_by_name",
            "closed_by_name", "approved_by_name", "expected_cash_amount", "counted_cash_amount",
            "variance_amount", "variance_reason", "status", "status_label", "manager_note", "approved_at",
        ]

    def _name(self, user):
        if not user:
            return ""
        return getattr(getattr(user, "profile", None), "full_name", "") or user.get_full_name() or user.username

    def get_opened_by_name(self, obj):
        return self._name(obj.shift.opened_by)

    def get_closed_by_name(self, obj):
        return self._name(obj.closed_by)

    def get_approved_by_name(self, obj):
        return self._name(obj.approved_by)

    def get_status_label(self, obj):
        return SHIFT_CLOSE_STATUS_LABELS.get(obj.status, obj.status)
