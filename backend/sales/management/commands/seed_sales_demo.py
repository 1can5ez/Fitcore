from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from sales.models import Member, MemberPackage, Plan, PlanBenefit
from sales.services import ensure_legacy_debt_invoice


class Command(BaseCommand):
    help = "Seed sell-package demo data"

    def handle(self, *args, **options):
        today = timezone.localdate()
        m_valid, _ = Member.objects.update_or_create(member_code="FC-VALID", defaults={"full_name": "Lê Khánh", "phone": "0901000001", "status": "ACTIVE", "debt_amount": 0})
        m_renew, _ = Member.objects.update_or_create(member_code="FC-RENEW", defaults={"full_name": "Trần Minh", "phone": "0901000002", "status": "ACTIVE", "debt_amount": 0})
        Member.objects.update_or_create(member_code="FC-DEBT", defaults={"full_name": "Nguyễn Nợ", "phone": "0901000003", "status": "ACTIVE", "debt_amount": 500000})
        ensure_legacy_debt_invoice(Member.objects.get(member_code="FC-DEBT"))

        basic, _ = Plan.objects.update_or_create(name="Basic 1 tháng", defaults={"price": 1200000, "duration_days": 30, "status": "ACTIVE", "plan_kind": Plan.PlanKind.MEMBERSHIP})
        premium, _ = Plan.objects.update_or_create(name="Premium 6 tháng", defaults={"price": 6000000, "duration_days": 180, "status": "ACTIVE", "plan_kind": Plan.PlanKind.MEMBERSHIP})
        gold, _ = Plan.objects.update_or_create(name="Gold", defaults={"price": 4500000, "duration_days": 120, "status": "ACTIVE", "plan_kind": Plan.PlanKind.MEMBERSHIP})
        silver, _ = Plan.objects.update_or_create(name="Silver", defaults={"price": 2500000, "duration_days": 60, "status": "ACTIVE", "plan_kind": Plan.PlanKind.MEMBERSHIP})
        pt, _ = Plan.objects.update_or_create(name="PT Combo", defaults={"price": 9000000, "duration_days": 180, "status": "ACTIVE", "plan_kind": Plan.PlanKind.PT_PACKAGE})

        def set_benefits(plan, benefits):
            plan.benefits.all().delete()
            for b in benefits:
                PlanBenefit.objects.create(plan=plan, benefit_type=b[0], quantity=b[1], unit=b[2])

        set_benefits(basic, [("GYM_ACCESS", 30, "ngày")])
        set_benefits(premium, [("GYM_ACCESS", 180, "ngày"), ("GROUP_CLASS", 24, "buổi"), ("BODY_METRICS", 6, "lần")])
        set_benefits(pt, [("PT_SESSION", 24, "buổi")])

        MemberPackage.objects.update_or_create(member=m_renew, plan=basic, status="ACTIVE", defaults={"start_date": today - timedelta(days=10), "end_date": today + timedelta(days=20)})
        m_renew.current_package_name = basic.name
        m_renew.current_package_end_date = today + timedelta(days=20)
        m_renew.save(update_fields=["current_package_name", "current_package_end_date"])

        m_valid.current_package_name = ""
        m_valid.current_package_end_date = None
        m_valid.save(update_fields=["current_package_name", "current_package_end_date"])

        self.stdout.write(self.style.SUCCESS("Seeded sales demo data."))
