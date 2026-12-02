import os
import django
import random

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fitcore.settings')
django.setup()

from entitlements.models import Entitlement, EntitlementType

def run():
    qs = list(Entitlement.objects.filter(entitlement_type=EntitlementType.GROUP_CLASS))
    members_updated = 0
    members_deleted = 0
    
    for e in qs:
        # Xóa khoảng 15% để mô phỏng thực tế có người không mua gói lớp
        if random.random() < 0.15:
            e.delete()
            members_deleted += 1
            continue
            
        # Gán tổng số lượt ngẫu nhiên theo các gói phổ biến
        totals = [10, 12, 15, 20, 24, 30, 36, 50, 60, 100]
        e.total_qty = random.choice(totals)
        
        # Lượng đã dùng ngẫu nhiên (để số dư còn lại bị lẻ tẻ)
        if random.random() < 0.2:
            e.used_qty = 0  # 20% khách hàng mới mua, chưa tập buổi nào
        else:
            e.used_qty = random.randint(0, e.total_qty) # random số lượng đã dùng
            
        e.remaining_qty = e.total_qty - e.used_qty
        e.save(update_fields=['total_qty', 'used_qty', 'remaining_qty'])
        members_updated += 1
        
    print(f"DONE. Da cap nhat ngau nhien {members_updated} nguoi. Xoa {members_deleted} nguoi cho chan thuc.")

if __name__ == '__main__':
    run()
