from django.conf import settings
from django.db import models

from entitlements.models import Entitlement, UsageLedger
from sales.models import Member


class BookingType(models.TextChoices):
    PT_SESSION = "PT_SESSION", "PT Session"
    GROUP_CLASS = "GROUP_CLASS", "Group Class"


class BookingStatus(models.TextChoices):
    BOOKED = "BOOKED", "Booked"
    CANCELLED = "CANCELLED", "Cancelled"
    COMPLETED = "COMPLETED", "Completed"
    NO_SHOW = "NO_SHOW", "No Show"


class SlotStatus(models.TextChoices):
    OPEN = "OPEN", "Open"
    FULL = "FULL", "Full"
    CLOSED = "CLOSED", "Closed"


class ServiceSlot(models.Model):
    slot_type = models.CharField(max_length=20, choices=BookingType.choices)
    title = models.CharField(max_length=120)
    trainer_name = models.CharField(max_length=120, blank=True)
    capacity = models.PositiveIntegerField(default=1)
    scheduled_start = models.DateTimeField()
    scheduled_end = models.DateTimeField()
    status = models.CharField(max_length=20, choices=SlotStatus.choices, default=SlotStatus.OPEN)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class Booking(models.Model):
    booking_code = models.CharField(max_length=30, unique=True)
    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="bookings")
    booking_type = models.CharField(max_length=20, choices=BookingType.choices)
    slot = models.ForeignKey(ServiceSlot, on_delete=models.PROTECT, related_name="bookings")
    title = models.CharField(max_length=120)
    trainer_name = models.CharField(max_length=120, blank=True)
    class_name = models.CharField(max_length=120, blank=True)
    scheduled_start = models.DateTimeField()
    scheduled_end = models.DateTimeField()
    status = models.CharField(max_length=20, choices=BookingStatus.choices, default=BookingStatus.BOOKED)
    entitlement = models.ForeignKey(Entitlement, on_delete=models.SET_NULL, null=True, blank=True)
    ledger_entry = models.ForeignKey(UsageLedger, on_delete=models.SET_NULL, null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_bookings")
    cancelled_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="cancelled_bookings")
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancel_reason = models.CharField(max_length=255, blank=True)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class PTBookingStatus(models.TextChoices):
    PENDING = "PENDING", "Chờ xác nhận"
    CONFIRMED = "CONFIRMED", "Đã xác nhận"
    CHECKED_IN = "CHECKED_IN", "Đã check-in"
    COMPLETED = "COMPLETED", "Hoàn tất"
    CANCELLED = "CANCELLED", "Đã hủy"
    NO_SHOW = "NO_SHOW", "Vắng mặt"


class ScheduleSource(models.TextChoices):
    MANAGER = "MANAGER", "Quản lý"
    RECEPTIONIST = "RECEPTIONIST", "Lễ tân"
    MEMBER_APP = "MEMBER_APP", "Ứng dụng hội viên"


class PTSessionBooking(models.Model):
    booking_code = models.CharField(max_length=30, unique=True)
    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="pt_session_bookings")
    trainer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="pt_session_bookings")
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    room = models.CharField(max_length=120, blank=True, default="PT Room 1")
    status = models.CharField(max_length=20, choices=PTBookingStatus.choices, default=PTBookingStatus.PENDING)
    source = models.CharField(max_length=20, choices=ScheduleSource.choices, default=ScheduleSource.MANAGER)
    entitlement = models.ForeignKey(Entitlement, on_delete=models.SET_NULL, null=True, blank=True, related_name="pt_bookings")
    usage_ledger = models.ForeignKey(UsageLedger, on_delete=models.SET_NULL, null=True, blank=True, related_name="pt_bookings")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_pt_bookings")
    cancelled_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="cancelled_pt_bookings")
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancel_reason = models.TextField(blank=True)
    checked_in_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["member"]), models.Index(fields=["trainer"]), models.Index(fields=["status"]),
            models.Index(fields=["start_time"]), models.Index(fields=["end_time"]), models.Index(fields=["booking_code"]),
        ]
        ordering = ["start_time", "booking_code"]


class GroupClassLevel(models.TextChoices):
    BEGINNER = "BEGINNER", "Cơ bản"
    INTERMEDIATE = "INTERMEDIATE", "Trung cấp"
    ADVANCED = "ADVANCED", "Nâng cao"
    ALL = "ALL", "Mọi trình độ"


class GroupClassStatus(models.TextChoices):
    ACTIVE = "ACTIVE", "Đang mở"
    INACTIVE = "INACTIVE", "Tạm dừng"


class GroupClass(models.Model):
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    level = models.CharField(max_length=20, choices=GroupClassLevel.choices, default=GroupClassLevel.ALL)
    default_capacity = models.PositiveIntegerField(default=20)
    duration_minutes = models.PositiveIntegerField(default=60)
    status = models.CharField(max_length=20, choices=GroupClassStatus.choices, default=GroupClassStatus.ACTIVE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=["name"]), models.Index(fields=["status"])]
        ordering = ["name"]


class ClassSessionStatus(models.TextChoices):
    SCHEDULED = "SCHEDULED", "Đã lên lịch"
    CONFIRMED = "CONFIRMED", "Đã xác nhận"
    IN_PROGRESS = "IN_PROGRESS", "Đang diễn ra"
    COMPLETED = "COMPLETED", "Hoàn tất"
    CANCELLED = "CANCELLED", "Đã hủy"


class GroupClassSession(models.Model):
    session_code = models.CharField(max_length=30, unique=True)
    group_class = models.ForeignKey(GroupClass, on_delete=models.PROTECT, related_name="sessions")
    instructor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="class_sessions")
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    room = models.CharField(max_length=120, blank=True, default="Studio 1")
    capacity = models.PositiveIntegerField(default=20)
    status = models.CharField(max_length=20, choices=ClassSessionStatus.choices, default=ClassSessionStatus.SCHEDULED)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_class_sessions")
    cancelled_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="cancelled_class_sessions")
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancel_reason = models.TextField(blank=True)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["group_class"]), models.Index(fields=["instructor"]), models.Index(fields=["status"]),
            models.Index(fields=["start_time"]), models.Index(fields=["room"]),
        ]
        ordering = ["start_time", "session_code"]


class ClassBookingStatus(models.TextChoices):
    BOOKED = "BOOKED", "Đã đặt"
    CHECKED_IN = "CHECKED_IN", "Đã check-in"
    CANCELLED = "CANCELLED", "Đã hủy"
    NO_SHOW = "NO_SHOW", "Vắng mặt"
    WAITLISTED = "WAITLISTED", "Danh sách chờ"


class ClassBooking(models.Model):
    booking_code = models.CharField(max_length=30, unique=True)
    session = models.ForeignKey(GroupClassSession, on_delete=models.PROTECT, related_name="class_bookings")
    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="class_bookings")
    status = models.CharField(max_length=20, choices=ClassBookingStatus.choices, default=ClassBookingStatus.BOOKED)
    entitlement = models.ForeignKey(Entitlement, on_delete=models.SET_NULL, null=True, blank=True, related_name="class_bookings")
    usage_ledger = models.ForeignKey(UsageLedger, on_delete=models.SET_NULL, null=True, blank=True, related_name="class_bookings")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_class_bookings")
    cancelled_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="cancelled_class_bookings")
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancel_reason = models.TextField(blank=True)
    checked_in_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=["session"]), models.Index(fields=["member"]), models.Index(fields=["status"]), models.Index(fields=["booking_code"])]
        ordering = ["session__start_time", "booking_code"]


class WaitlistStatus(models.TextChoices):
    WAITING = "WAITING", "Đang chờ"
    PROMOTED = "PROMOTED", "Đã lên lịch"
    CANCELLED = "CANCELLED", "Đã hủy"


class WaitlistEntry(models.Model):
    session = models.ForeignKey(GroupClassSession, on_delete=models.PROTECT, related_name="waitlist_entries")
    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="waitlist_entries")
    position = models.PositiveIntegerField()
    status = models.CharField(max_length=20, choices=WaitlistStatus.choices, default=WaitlistStatus.WAITING)
    promoted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=["session"]), models.Index(fields=["member"]), models.Index(fields=["status"]), models.Index(fields=["position"])]
        constraints = [models.UniqueConstraint(fields=["session", "member", "status"], name="unique_waitlist_member_status")]
        ordering = ["session", "position"]


class ScheduleActivityAction(models.TextChoices):
    CREATE_PT_BOOKING = "CREATE_PT_BOOKING", "Tạo lịch PT"
    CONFIRM_PT_BOOKING = "CONFIRM_PT_BOOKING", "Xác nhận lịch PT"
    CHECKIN_PT_BOOKING = "CHECKIN_PT_BOOKING", "Check-in lịch PT"
    COMPLETE_PT_BOOKING = "COMPLETE_PT_BOOKING", "Hoàn tất lịch PT"
    CANCEL_PT_BOOKING = "CANCEL_PT_BOOKING", "Hủy lịch PT"
    NO_SHOW_PT_BOOKING = "NO_SHOW_PT_BOOKING", "Vắng mặt lịch PT"
    CREATE_CLASS_SESSION = "CREATE_CLASS_SESSION", "Tạo buổi lớp"
    CANCEL_CLASS_SESSION = "CANCEL_CLASS_SESSION", "Hủy buổi lớp"
    BOOK_CLASS = "BOOK_CLASS", "Đặt lớp"
    CHECKIN_CLASS_BOOKING = "CHECKIN_CLASS_BOOKING", "Check-in lớp"
    CANCEL_CLASS_BOOKING = "CANCEL_CLASS_BOOKING", "Hủy đặt lớp"
    PROMOTE_WAITLIST = "PROMOTE_WAITLIST", "Đẩy từ danh sách chờ"


class ScheduleActivityLog(models.Model):
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="schedule_activity_logs")
    action = models.CharField(max_length=40, choices=ScheduleActivityAction.choices)
    target_type = models.CharField(max_length=40)
    target_id = models.CharField(max_length=60)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [models.Index(fields=["action"]), models.Index(fields=["target_type", "target_id"]), models.Index(fields=["created_at"])]
        ordering = ["-created_at"]
