from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from sales.staff_demo_services import ensure_demo_staff_accounts


class Command(BaseCommand):
    help = "Ensure documented FitCore demo staff accounts for local/dev/demo login."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Allow running when DEBUG=False.")

    def handle(self, *args, **options):
        if not settings.DEBUG and not options.get("force"):
            raise CommandError("ensure_demo_staff_accounts chỉ chạy khi DEBUG=True hoặc truyền --force.")
        results = ensure_demo_staff_accounts(reset_password=True)
        for username in ("manager01", "letan01", "pt01"):
            self.stdout.write(f"{username}: {results[username]}")
        self.stdout.write(self.style.SUCCESS("Demo staff accounts are ready: manager01 / letan01 / pt01."))
