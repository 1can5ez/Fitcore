from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from identity.models import UserProfile, UserRole


class Command(BaseCommand):
    help = "Seed demo users for auth"

    def handle(self, *args, **options):
        users = [
            {"username": "manager01", "password": "123456", "email": "manager01@fitcore.local", "role": UserRole.MANAGER, "full_name": "Quản lý Demo", "employee_code": "EMP-MAN-01"},
            {"username": "letan01", "password": "123456", "email": "letan01@fitcore.local", "role": UserRole.RECEPTIONIST, "full_name": "Lễ tân Demo", "employee_code": "EMP-REC-01"},
            {"username": "pt01", "password": "123456", "email": "pt01@fitcore.local", "role": UserRole.PT, "full_name": "PT Demo", "employee_code": "EMP-PT-01"},
            {"username": "member01", "password": "123456", "email": "member01@fitcore.local", "role": UserRole.MEMBER, "full_name": "Hội viên Demo", "member_code": "FC-000001"},
        ]
        for item in users:
            user, _ = User.objects.get_or_create(username=item["username"], defaults={"email": item["email"]})
            user.email = item["email"]
            user.set_password(item["password"])
            user.save()
            UserProfile.objects.update_or_create(
                user=user,
                defaults={
                    "role": item["role"],
                    "full_name": item["full_name"],
                    "member_code": item.get("member_code", ""),
                    "employee_code": item.get("employee_code", ""),
                },
            )
        self.stdout.write(self.style.SUCCESS("Seeded identity demo users."))
