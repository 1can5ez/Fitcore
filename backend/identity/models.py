from django.conf import settings
from django.db import models


class UserRole(models.TextChoices):
    MANAGER = "MANAGER", "MANAGER"
    RECEPTIONIST = "RECEPTIONIST", "RECEPTIONIST"
    PT = "PT", "PT"
    MEMBER = "MEMBER", "MEMBER"


class UserProfile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=UserRole.choices)
    full_name = models.CharField(max_length=255)
    phone = models.CharField(max_length=20, blank=True)
    member_code = models.CharField(max_length=50, blank=True)
    employee_code = models.CharField(max_length=50, blank=True)

    def __str__(self) -> str:
        return f"{self.user.username} ({self.role})"
