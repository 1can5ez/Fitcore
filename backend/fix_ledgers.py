import os
import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fitcore.settings')
django.setup()

from entitlements.models import Entitlement, UsageLedger

count = 0
for e in Entitlement.objects.all():
    if not UsageLedger.objects.filter(entitlement=e).exists():
        UsageLedger.objects.create(
            entitlement=e,
            action="GRANT_FROM_PLAN",
            delta=e.total_qty,
            balance_before=0,
            balance_after=e.total_qty,
            actor_name="System",
            reason="Cấp từ gói ban đầu",
            reference_type="MEMBER_PACKAGE",
            reference_id=e.source_ref
        )
        count += 1
        if e.used_qty > 0:
            UsageLedger.objects.create(
                entitlement=e,
                action="USE_GROUP_CLASS" if e.entitlement_type == "GROUP_CLASS" else "USE_PT_SESSION",
                delta=-e.used_qty,
                balance_before=e.total_qty,
                balance_after=e.remaining_qty,
                actor_name="System",
                reason="Sử dụng dịch vụ (dữ liệu mẫu)",
                reference_type="SYSTEM",
                reference_id=""
            )
print(f"Fixed {count} entitlements")
