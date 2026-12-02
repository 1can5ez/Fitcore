from django.core.management.base import BaseCommand
from django.utils import timezone

from shifts.models import Shift


class Command(BaseCommand):
    help = "Seed một ca mở cho lễ tân"

    def handle(self, *args, **options):
        today = timezone.localdate().strftime("%Y%m%d")
        if Shift.objects.filter(status=Shift.Status.OPEN).exists():
            self.stdout.write(self.style.WARNING("Đã có ca đang mở."))
            return
        Shift.objects.create(code=f"SHIFT-{today}-A", name="Ca A", opened_at=timezone.now(), opening_cash_amount=0, status=Shift.Status.OPEN)
        self.stdout.write(self.style.SUCCESS("Đã tạo ca mở Ca A."))
