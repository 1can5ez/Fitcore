import os
import random
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fitcore.settings')
django.setup()

from entitlements.models import Entitlement, UsageLedger, EntitlementType

def simulate():
    count_body = 0
    count_gym = 0
    
    # Body metrics
    body_entitlements = Entitlement.objects.filter(entitlement_type=EntitlementType.BODY_METRICS, total_qty__gt=0)
    for ent in body_entitlements:
        if ent.used_qty == 0 and random.random() < 0.6: # 60% chance to have used some
            used = random.randint(1, min(ent.total_qty, 3))
            ent.used_qty += used
            ent.remaining_qty = ent.total_qty - ent.used_qty
            ent.save()
            
            UsageLedger.objects.create(
                entitlement=ent,
                action="USE_BODY_METRICS",
                delta=-used,
                balance_before=ent.total_qty,
                balance_after=ent.remaining_qty,
                actor_name="System",
                reason="Đo inbody (Dữ liệu mẫu)",
                reference_type="SYSTEM",
                reference_id=""
            )
            count_body += 1
            
    # Gym access
    gym_entitlements = Entitlement.objects.filter(entitlement_type=EntitlementType.GYM_ACCESS, total_qty__gt=0)
    for ent in gym_entitlements:
        if ent.used_qty == 0 and random.random() < 0.8: # 80% chance
            # Simulate they used some sessions
            max_used = min(ent.total_qty, 30)
            used = random.randint(3, max_used)
            
            ent.used_qty += used
            ent.remaining_qty = ent.total_qty - ent.used_qty
            ent.save()
            
            UsageLedger.objects.create(
                entitlement=ent,
                action="CHECKIN_USE",
                delta=-used,
                balance_before=ent.total_qty,
                balance_after=ent.remaining_qty,
                actor_name="System",
                reason="Check-in vào phòng tập (Dữ liệu mẫu)",
                reference_type="SYSTEM",
                reference_id=""
            )
            count_gym += 1
            
    print(f"Simulated usage for {count_body} Body Metrics and {count_gym} Gym Access entitlements.")

if __name__ == '__main__':
    simulate()
