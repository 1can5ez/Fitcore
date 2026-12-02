import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fitcore.settings')
django.setup()

from entitlements.models import Entitlement, EntitlementType

def run():
    qs = Entitlement.objects.filter(entitlement_type=EntitlementType.GROUP_CLASS)
    count = 0
    for e in qs:
        e.total_qty += 50
        e.remaining_qty += 50
        e.save(update_fields=['total_qty', 'remaining_qty'])
        count += 1
    
    # Optionally boost PT_SESSION a bit just in case they are also low
    pt_qs = Entitlement.objects.filter(entitlement_type=EntitlementType.PT_SESSION)
    pt_count = 0
    for e in pt_qs:
        if e.remaining_qty < 10:
            e.total_qty += 20
            e.remaining_qty += 20
            e.save(update_fields=['total_qty', 'remaining_qty'])
            pt_count += 1

    print(f"Thành công! Đã cộng thêm 50 lượt lớp nhóm cho {count} gói quyền lợi.")
    if pt_count > 0:
        print(f"Đã cộng thêm 20 buổi PT cho {pt_count} gói quyền lợi sắp hết.")

if __name__ == '__main__':
    run()
