from django.conf import settings
from django.db import models


class AttendanceStatus(models.TextChoices):
    VALID = "VALID", "VALID"
    REJECTED = "REJECTED", "REJECTED"


class AttendanceLog(models.Model):
    input_value = models.CharField(max_length=64)
    member_identifier = models.CharField(max_length=64, blank=True)
    member_name = models.CharField(max_length=128, blank=True)
    member_code = models.CharField(max_length=32, blank=True)
    checked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="attendance_logs",
    )
    check_in_time = models.DateTimeField()
    status = models.CharField(max_length=16, choices=AttendanceStatus.choices)
    reject_reason = models.CharField(max_length=32, blank=True)
    reject_reason_label = models.CharField(max_length=128, blank=True)
    note = models.CharField(max_length=255, blank=True)
    shift = models.ForeignKey("shifts.Shift", null=True, blank=True, on_delete=models.SET_NULL, related_name="attendance_logs")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-check_in_time", "-id"]



class ReceptionQueueItem(models.Model):
    class RequestType(models.TextChoices):
        RENEW_PACKAGE = "RENEW_PACKAGE", "RENEW_PACKAGE"
        PT_BOOKING = "PT_BOOKING", "PT_BOOKING"
        CLASS_BOOKING = "CLASS_BOOKING", "CLASS_BOOKING"
        PAYMENT_DEBT = "PAYMENT_DEBT", "PAYMENT_DEBT"
        MEMBER_SUPPORT = "MEMBER_SUPPORT", "MEMBER_SUPPORT"
        OTHER = "OTHER", "OTHER"

    class Status(models.TextChoices):
        WAITING = "WAITING", "WAITING"
        IN_PROGRESS = "IN_PROGRESS", "IN_PROGRESS"
        DONE = "DONE", "DONE"
        CANCELLED = "CANCELLED", "CANCELLED"

    queue_code = models.CharField(max_length=32, unique=True, blank=True, null=True)
    member = models.ForeignKey("sales.Member", null=True, blank=True, on_delete=models.SET_NULL, related_name="reception_queue_items")
    member_name = models.CharField(max_length=128, blank=True)
    request_type = models.CharField(max_length=32, choices=RequestType.choices, default=RequestType.OTHER)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.WAITING)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="created_reception_queue_items")
    handled_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="handled_reception_queue_items")
    created_at = models.DateTimeField(auto_now_add=True)
    handled_at = models.DateTimeField(null=True, blank=True)
    note = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at", "id"]
        indexes = [models.Index(fields=["status", "created_at"]), models.Index(fields=["request_type"])]

    @property
    def display_member_name(self):
        return self.member.full_name if self.member else (self.member_name or "Khách tại quầy")


class ReceptionistDeskLog(models.Model):
    class Severity(models.TextChoices):
        INFO = "INFO", "INFO"
        SUCCESS = "SUCCESS", "SUCCESS"
        WARNING = "WARNING", "WARNING"
        DANGER = "DANGER", "DANGER"

    action_label = models.CharField(max_length=255)
    severity = models.CharField(max_length=20, choices=Severity.choices, default=Severity.INFO)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="receptionist_desk_logs")
    shift = models.ForeignKey("shifts.Shift", null=True, blank=True, on_delete=models.SET_NULL, related_name="desk_logs")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["created_at"]), models.Index(fields=["severity"]), models.Index(fields=["shift"])]


class QrCheckinToken(models.Model):
    member = models.ForeignKey("sales.Member", on_delete=models.CASCADE, related_name="qr_tokens")
    token_hash = models.CharField(max_length=128, unique=True)
    issued_at = models.DateTimeField()
    expires_at = models.DateTimeField()
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-issued_at"]
        indexes = [models.Index(fields=["token_hash"]), models.Index(fields=["member", "expires_at"])]
