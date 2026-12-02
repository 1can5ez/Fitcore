from django.db import models


class EntitlementType(models.TextChoices):
    GYM_ACCESS   = "GYM_ACCESS",   "Gym Access"
    PT_SESSION   = "PT_SESSION",   "PT Session"
    GROUP_CLASS  = "GROUP_CLASS",  "Group Class"
    BODY_METRICS = "BODY_METRICS", "Body Metrics"
    GUEST_PASS   = "GUEST_PASS",   "Guest Pass"


class EntitlementStatus(models.TextChoices):
    ACTIVE    = "ACTIVE",    "Active"
    FROZEN    = "FROZEN",    "Frozen"
    EXHAUSTED = "EXHAUSTED", "Exhausted"
    EXPIRED   = "EXPIRED",   "Expired"


class SourceType(models.TextChoices):
    PLAN            = "PLAN",            "Gói tập"
    PROMOTION       = "PROMOTION",       "Khuyến mãi"
    COMPENSATION    = "COMPENSATION",    "Bù buổi"
    REFUND_REVERSAL = "REFUND_REVERSAL", "Refund reversal"
    MANUAL_GRANT    = "MANUAL_GRANT",    "Manual grant"


class LedgerAction(models.TextChoices):
    GRANT_FROM_PLAN   = "GRANT_FROM_PLAN",   "Grant from plan"
    INITIAL_GRANT     = "INITIAL_GRANT",     "Initial grant"
    USE_PT_SESSION    = "USE_PT_SESSION",    "Use PT session"
    USE_GROUP_CLASS   = "USE_GROUP_CLASS",   "Use group class"
    USE_BODY_METRICS  = "USE_BODY_METRICS",  "Use body metrics"
    USE_GUEST_PASS    = "USE_GUEST_PASS",    "Use guest pass"
    MANUAL_GRANT      = "MANUAL_GRANT",      "Manual grant"
    MANUAL_ADJUSTMENT = "MANUAL_ADJUSTMENT", "Manual adjustment"
    REFUND_REVERSAL   = "REFUND_REVERSAL",   "Refund reversal"
    FREEZE_HOLD       = "FREEZE_HOLD",       "Freeze hold"
    UNFREEZE          = "UNFREEZE",          "Unfreeze"


class Entitlement(models.Model):
    """
    Số dư quyền lợi tổng hợp của một hội viên.
    KHÔNG cập nhật remaining_qty trực tiếp từ ngoài service.
    Mọi biến động phải đi qua UsageLedger.
    """
    member_ref = models.ForeignKey("sales.Member", null=True, blank=True, on_delete=models.SET_NULL, related_name="entitlements")
    member_package_ref = models.ForeignKey("sales.MemberPackage", null=True, blank=True, on_delete=models.SET_NULL, related_name="entitlements")
    member_id   = models.CharField(max_length=20)
    member_name = models.CharField(max_length=100)
    member_code = models.CharField(max_length=20)

    entitlement_type = models.CharField(max_length=20, choices=EntitlementType.choices)
    source_type      = models.CharField(max_length=20, choices=SourceType.choices, default=SourceType.PLAN)
    source_ref       = models.CharField(max_length=100, blank=True, default="")

    total_qty     = models.PositiveIntegerField(default=0)
    used_qty      = models.PositiveIntegerField(default=0)
    remaining_qty = models.PositiveIntegerField(default=0)
    unit          = models.CharField(max_length=20, default="buổi")

    status         = models.CharField(max_length=20, choices=EntitlementStatus.choices, default=EntitlementStatus.ACTIVE)
    effective_date = models.DateField()
    expiry_date    = models.DateField()
    note           = models.TextField(blank=True, default="")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        db_table = "entitlement"

    def __str__(self):
        return f"{self.member_name} / {self.entitlement_type} ({self.remaining_qty} còn lại)"

    def refresh_status(self):
        """Tự động cập nhật status dựa trên remaining_qty (gọi trong service)."""
        if self.remaining_qty == 0 and self.entitlement_type != EntitlementType.GYM_ACCESS:
            if self.status not in (EntitlementStatus.FROZEN, EntitlementStatus.EXPIRED):
                self.status = EntitlementStatus.EXHAUSTED
        elif self.remaining_qty > 0 and self.status == EntitlementStatus.EXHAUSTED:
            self.status = EntitlementStatus.ACTIVE


class UsageLedger(models.Model):
    """
    Lịch sử biến động quyền lợi — append-only.
    KHÔNG UPDATE / DELETE bản ghi này qua API.
    balance_after luôn = balance_before + delta.
    """
    entitlement    = models.ForeignKey(Entitlement, on_delete=models.CASCADE, related_name="ledger_entries")
    action         = models.CharField(max_length=30, choices=LedgerAction.choices)
    delta          = models.IntegerField()
    balance_before = models.IntegerField()
    balance_after  = models.IntegerField()
    actor_name     = models.CharField(max_length=100, default="System")
    created_by     = models.ForeignKey("auth.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="usage_ledgers")
    reason         = models.TextField(blank=True, default="")
    reference_type = models.CharField(max_length=50, blank=True, default="")
    reference_id   = models.CharField(max_length=100, blank=True, default="")
    created_at     = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        db_table = "usage_ledger"

    def __str__(self):
        sign = "+" if self.delta >= 0 else ""
        return f"ENT-{self.entitlement_id} / {self.action} {sign}{self.delta} → {self.balance_after}"
