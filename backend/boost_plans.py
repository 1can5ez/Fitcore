import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fitcore.settings')
django.setup()

from sales.models import PlanBenefit

def run():
    # Boost GROUP_CLASS PlanBenefits
    qs_class = PlanBenefit.objects.filter(benefit_type='GROUP_CLASS')
    count_class = 0
    for b in qs_class:
        b.quantity += 50
        b.save(update_fields=['quantity'])
        count_class += 1

    # Boost PT_SESSION PlanBenefits
    qs_pt = PlanBenefit.objects.filter(benefit_type='PT_SESSION')
    count_pt = 0
    for b in qs_pt:
        b.quantity += 20
        b.save(update_fields=['quantity'])
        count_pt += 1

    print(f"DONE. Boosted {count_class} GROUP_CLASS plans and {count_pt} PT_SESSION plans.")

if __name__ == '__main__':
    run()
