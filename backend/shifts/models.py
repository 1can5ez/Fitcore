from django.conf import settings
from django.db import models


class Shift(models.Model):
    class Status(models.TextChoices):
        OPEN = "OPEN", "OPEN"
        CLOSED = "CLOSED", "CLOSED"
        PENDING_APPROVAL = "PENDING_APPROVAL", "PENDING_APPROVAL"

    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=120)
    opened_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="opened_shifts")
    opened_at = models.DateTimeField()
    scheduled_start_time = models.TimeField(null=True, blank=True)
    scheduled_end_time = models.TimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.OPEN)
    opening_cash_amount = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class ShiftClose(models.Model):
    class Status(models.TextChoices):
        BALANCED = "BALANCED", "BALANCED"
        PENDING_APPROVAL = "PENDING_APPROVAL", "PENDING_APPROVAL"
        APPROVED = "APPROVED", "APPROVED"
        REJECTED = "REJECTED", "REJECTED"

    shift = models.OneToOneField(Shift, on_delete=models.CASCADE, related_name="close_record")
    closed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="closed_shifts")
    closed_at = models.DateTimeField()
    expected_cash_amount = models.DecimalField(max_digits=12, decimal_places=0)
    counted_cash_amount = models.DecimalField(max_digits=12, decimal_places=0)
    variance_amount = models.DecimalField(max_digits=12, decimal_places=0)
    variance_reason = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices)
    manager_note = models.TextField(blank=True)
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="approved_shift_closes")
    approved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
