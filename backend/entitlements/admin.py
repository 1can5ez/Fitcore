from django.contrib import admin

from .models import Entitlement, UsageLedger


@admin.register(Entitlement)
class EntitlementAdmin(admin.ModelAdmin):
    list_display  = ["id", "member_name", "member_code", "entitlement_type", "remaining_qty", "status", "expiry_date"]
    list_filter   = ["entitlement_type", "status", "source_type"]
    search_fields = ["member_name", "member_code", "source_ref"]
    readonly_fields = ["remaining_qty", "used_qty", "total_qty", "created_at", "updated_at"]


@admin.register(UsageLedger)
class UsageLedgerAdmin(admin.ModelAdmin):
    list_display  = ["id", "entitlement", "action", "delta", "balance_before", "balance_after", "actor_name", "created_at"]
    list_filter   = ["action"]
    search_fields = ["actor_name", "reason", "reference_id"]
    readonly_fields = ["entitlement", "action", "delta", "balance_before", "balance_after", "actor_name", "reason", "reference_type", "reference_id", "created_at"]

    def has_add_permission(self, request):
        return False  # Ledger chỉ tạo qua service

    def has_change_permission(self, request, obj=None):
        return False  # Append-only

    def has_delete_permission(self, request, obj=None):
        return False  # Append-only
