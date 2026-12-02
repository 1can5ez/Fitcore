from rest_framework import serializers

from .models import Entitlement, UsageLedger


class UsageLedgerSerializer(serializers.ModelSerializer):
    reference = serializers.SerializerMethodField()

    class Meta:
        model = UsageLedger
        fields = [
            "id",
            "entitlement",
            "action",
            "delta",
            "balance_before",
            "balance_after",
            "actor_name",
            "reason",
            "reference_type",
            "reference_id",
            "reference",
            "created_at",
        ]
        read_only_fields = fields

    def get_reference(self, obj: UsageLedger) -> str | None:
        if obj.reference_type and obj.reference_id:
            return f"{obj.reference_type} #{obj.reference_id}"
        return None


class EntitlementSerializer(serializers.ModelSerializer):
    status_label = serializers.SerializerMethodField()
    type_label   = serializers.SerializerMethodField()
    source_label = serializers.SerializerMethodField()
    nearly_exhausted = serializers.SerializerMethodField()

    class Meta:
        model = Entitlement
        fields = [
            "id",
            "member_id",
            "member_name",
            "member_code",
            "entitlement_type",
            "type_label",
            "source_type",
            "source_label",
            "source_ref",
            "total_qty",
            "used_qty",
            "remaining_qty",
            "unit",
            "status",
            "status_label",
            "nearly_exhausted",
            "effective_date",
            "expiry_date",
            "note",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_status_label(self, obj: Entitlement) -> str:
        return obj.get_status_display()

    def get_type_label(self, obj: Entitlement) -> str:
        return obj.get_entitlement_type_display()

    def get_source_label(self, obj: Entitlement) -> str:
        return obj.get_source_type_display()

    def get_nearly_exhausted(self, obj: Entitlement) -> bool:
        return 0 < obj.remaining_qty <= 2


# ─── Action request serializers ───────────────────────────────────────────────

class UseEntitlementSerializer(serializers.Serializer):
    actor_name     = serializers.CharField(max_length=100)
    reason         = serializers.CharField(required=False, default="", allow_blank=True)
    reference_type = serializers.CharField(required=False, default="", allow_blank=True)
    reference_id   = serializers.CharField(required=False, default="", allow_blank=True)


class GrantEntitlementSerializer(serializers.Serializer):
    qty            = serializers.IntegerField(min_value=1)
    actor_name     = serializers.CharField(max_length=100)
    reason         = serializers.CharField(min_length=1)
    reference_type = serializers.CharField(required=False, default="MANUAL", allow_blank=True)
    reference_id   = serializers.CharField(required=False, default="", allow_blank=True)


class AdjustEntitlementSerializer(serializers.Serializer):
    delta          = serializers.IntegerField()
    actor_name     = serializers.CharField(max_length=100)
    reason         = serializers.CharField(min_length=1)
    reference_type = serializers.CharField(required=False, default="AUDIT", allow_blank=True)
    reference_id   = serializers.CharField(required=False, default="", allow_blank=True)
