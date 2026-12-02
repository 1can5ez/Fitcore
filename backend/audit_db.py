import os
import django
from django.db.models import Sum

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fitcore.settings')
django.setup()

from entitlements.models import Entitlement, EntitlementUsageLedger
from bookings.models import PTSessionBooking, ClassBooking

def run():
    issues = []
    
    for e in Entitlement.objects.all():
        if e.total_qty != e.used_qty + e.remaining_qty:
            issues.append(f"Entitlement {e.id}: math mismatch. Total {e.total_qty} != used {e.used_qty} + rem {e.remaining_qty}")
        
        usage = EntitlementUsageLedger.objects.filter(entitlement=e, transaction_type='USAGE').aggregate(Sum('amount'))['amount__sum'] or 0
        refund = EntitlementUsageLedger.objects.filter(entitlement=e, transaction_type='REFUND').aggregate(Sum('amount'))['amount__sum'] or 0
        net_used = usage - refund
        
        if e.used_qty != net_used:
            issues.append(f"Entitlement {e.id}: used_qty ({e.used_qty}) != ledger net ({net_used})")
            
    print(f"Total issues found: {len(issues)}")
    for i in issues[:20]:
        print(i)

if __name__ == '__main__':
    run()
