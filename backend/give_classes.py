import os
import django
from django.utils import timezone
from datetime import timedelta

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fitcore.settings')
django.setup()

from sales.models import Member
from entitlements.models import Entitlement, EntitlementType, SourceType, EntitlementStatus

def run():
    members = Member.objects.filter(status='ACTIVE')
    count = 0
    now = timezone.now().date()
    expiry = now + timedelta(days=365)
    
    for m in members:
        has_active = Entitlement.objects.filter(
            member_ref=m, 
            entitlement_type=EntitlementType.GROUP_CLASS,
            status=EntitlementStatus.ACTIVE
        ).exists()
        
        if not has_active:
            Entitlement.objects.create(
                member_ref=m,
                member_id=str(m.id),
                member_name=m.full_name,
                member_code=m.member_code,
                entitlement_type=EntitlementType.GROUP_CLASS,
                source_type=SourceType.PLAN,
                source_ref="Tặng trải nghiệm",
                total_qty=50,
                used_qty=0,
                remaining_qty=50,
                unit="lượt",
                status=EntitlementStatus.ACTIVE,
                effective_date=now,
                expiry_date=expiry,
                note="Tặng 50 lượt trải nghiệm lớp nhóm"
            )
            count += 1
            
    print(f"DONE. Gave 50 class passes to {count} members.")

if __name__ == '__main__':
    run()
