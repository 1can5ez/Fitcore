from __future__ import annotations

from dataclasses import dataclass
import logging

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from rest_framework.test import APIClient


@dataclass(frozen=True)
class Case:
    name: str
    path: str
    allowed_users: tuple[str, ...]


class Command(BaseCommand):
    help = "Exercise key API routes with the four demo actors and report RBAC leaks."

    def add_arguments(self, parser):
        parser.add_argument("--strict", action="store_true", help="Exit with code 1 when any issue is found.")

    def handle(self, *args, **options):
        # Expected 403 responses are part of this command, so silence Django
        # request warning logs to keep the output readable.
        request_logger = logging.getLogger("django.request")
        previous_disabled = request_logger.disabled
        request_logger.disabled = True
        try:
            self._run_checks(options)
        finally:
            request_logger.disabled = previous_disabled

    def _run_checks(self, options):
        User = get_user_model()
        usernames = ("manager01", "letan01", "pt01", "member01")
        users = {username: User.objects.filter(username=username).first() for username in usernames}
        issues: list[str] = []

        for username, user in users.items():
            if user is None:
                issues.append(f"Missing demo user: {username}. Run seed_fitcore_realistic first.")

        if issues:
            for issue in issues:
                self.stdout.write(self.style.ERROR(f"- {issue}"))
            if options["strict"]:
                raise SystemExit(1)
            return

        cases = [
            Case("manager dashboard", "/api/v1/manager/dashboard/", ("manager01",)),
            Case("manager reports", "/api/v1/manager/reports/summary/", ("manager01",)),
            Case("manager audit", "/api/v1/manager/audit-logs/", ("manager01",)),
            Case("manager schedule namespace", "/api/v1/manager/schedule/summary/", ("manager01",)),
            Case("receptionist desk", "/api/v1/receptionist/desk/summary/", ("manager01", "letan01")),
            Case("receptionist care", "/api/v1/receptionist/care/workspace/", ("letan01",)),
            Case("receptionist schedule namespace", "/api/v1/receptionist/schedule/summary/", ("letan01",)),
            Case("pt overview", "/api/v1/pt/overview/", ("pt01",)),
            Case("pt students", "/api/v1/pt/students/", ("pt01",)),
            Case("member home", "/api/v1/member/home/", ("member01",)),
            Case("member packages", "/api/v1/member/packages/", ("member01",)),
        ]

        client = APIClient()
        for case in cases:
            for username, user in users.items():
                client.force_authenticate(user=user)
                response = client.get(case.path)
                allowed = username in case.allowed_users
                if allowed and response.status_code >= 400:
                    issues.append(f"{case.name}: expected {username} to access {case.path}, got {response.status_code}.")
                if not allowed and response.status_code not in {401, 403}:
                    issues.append(f"{case.name}: expected {username} to be blocked from {case.path}, got {response.status_code}.")
                client.force_authenticate(user=None)

        if not issues:
            self.stdout.write(self.style.SUCCESS("FitCore RBAC check passed. Namespaced API access is isolated correctly."))
            return

        self.stdout.write(self.style.WARNING(f"FitCore RBAC check found {len(issues)} issue(s):"))
        for issue in issues:
            self.stdout.write(f"- {issue}")
        if options["strict"]:
            raise SystemExit(1)
