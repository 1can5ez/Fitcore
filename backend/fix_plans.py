import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fitcore.settings')
django.setup()

from sales.models import PlanBenefit

def fix_group_classes():
    benefits = PlanBenefit.objects.filter(benefit_type='GROUP_CLASS', quantity__gt=50)
    for b in benefits:
        old_qty = b.quantity
        b.quantity = old_qty - 50
        b.save()
        print(f"Fixed {b.plan.code}: {old_qty} -> {b.quantity}")

if __name__ == '__main__':
    fix_group_classes()
