from django.conf import settings
from django.db import models
from django.utils import timezone



class Member(models.Model):
    class Gender(models.TextChoices):
        MALE = 'MALE', 'Nam'
        FEMALE = 'FEMALE', 'Nữ'
        OTHER = 'OTHER', 'Khác'

    class Status(models.TextChoices):
        ACTIVE = 'ACTIVE', 'Đang hoạt động'
        FROZEN = 'FROZEN', 'Đang bảo lưu'
        EXPIRED = 'EXPIRED', 'Đã hết hạn'
        ARCHIVED = 'ARCHIVED', 'Đã lưu trữ'

    class Source(models.TextChoices):
        WALK_IN = 'WALK_IN', 'Khách vãng lai'
        REFERRAL = 'REFERRAL', 'Giới thiệu'
        FACEBOOK = 'FACEBOOK', 'Facebook'
        ZALO = 'ZALO', 'Zalo'
        OTHER = 'OTHER', 'Khác'

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="member_profile",
        help_text="Tài khoản đăng nhập cổng hội viên. Có thể để trống nếu hội viên chưa có tài khoản.",
    )
    assigned_pt = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="assigned_members",
        help_text="PT phụ trách hội viên. Chỉ nên trỏ tới User có role PT.",
    )
    member_code = models.CharField(max_length=20, unique=True)
    full_name = models.CharField(max_length=120)
    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True)
    gender = models.CharField(max_length=10, choices=Gender.choices, blank=True)
    birthday = models.DateField(null=True, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    address = models.TextField(blank=True, default='')
    note = models.TextField(blank=True, default='')
    training_goal = models.TextField(blank=True, default='')
    health_note = models.TextField(blank=True, default='')
    emergency_contact_name = models.CharField(max_length=120, blank=True, default='')
    emergency_contact_phone = models.CharField(max_length=20, blank=True, default='')
    source = models.CharField(max_length=20, choices=Source.choices, blank=True, default='')
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    archived_at = models.DateTimeField(null=True, blank=True)
    archived_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="archived_members")
    archive_reason = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)
    current_package_name = models.CharField(max_length=120, blank=True)
    current_package_end_date = models.DateField(null=True, blank=True)
    debt_amount = models.DecimalField(max_digits=12, decimal_places=0, default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["phone"], condition=models.Q(status="ACTIVE"), name="uniq_active_member_phone"),
        ]


class MemberAuditLog(models.Model):
    class Action(models.TextChoices):
        CREATE = "CREATE", "Tạo mới"
        UPDATE = "UPDATE", "Cập nhật"
        ARCHIVE = "ARCHIVE", "Lưu trữ"
        RESTORE = "RESTORE", "Khôi phục"
        NOTE = "NOTE", "Ghi chú"
        STATUS_CHANGE = "STATUS_CHANGE", "Đổi trạng thái"

    member = models.ForeignKey(Member, on_delete=models.CASCADE, related_name="audit_logs")
    action = models.CharField(max_length=20, choices=Action.choices)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="member_audit_logs")
    old_values = models.JSONField(null=True, blank=True)
    new_values = models.JSONField(null=True, blank=True)
    note = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["member", "-created_at"]), models.Index(fields=["action"])]


class Plan(models.Model):
    class PlanKind(models.TextChoices):
        MEMBERSHIP = "MEMBERSHIP", "Gói hội viên"
        PT_PACKAGE = "PT_PACKAGE", "Gói PT"
        GROUP_CLASS_PACKAGE = "GROUP_CLASS_PACKAGE", "Gói lớp nhóm"
        ADDON = "ADDON", "Gói bổ sung"

    code = models.CharField(max_length=40, unique=True, null=True, blank=True)
    name = models.CharField(max_length=120)
    price = models.DecimalField(max_digits=12, decimal_places=0)
    duration_days = models.PositiveIntegerField()
    status = models.CharField(max_length=20, default="ACTIVE")
    description = models.TextField(blank=True)
    plan_kind = models.CharField(max_length=30, choices=PlanKind.choices, default=PlanKind.MEMBERSHIP)
    display_order = models.PositiveIntegerField(default=0)
    is_public = models.BooleanField(default=True)

    class Meta:
        ordering = ["display_order", "price", "name"]


class PlanBenefit(models.Model):
    class BenefitType(models.TextChoices):
        GYM_ACCESS = "GYM_ACCESS", "GYM_ACCESS"
        PT_SESSION = "PT_SESSION", "PT_SESSION"
        GROUP_CLASS = "GROUP_CLASS", "GROUP_CLASS"
        BODY_METRICS = "BODY_METRICS", "BODY_METRICS"

    plan = models.ForeignKey(Plan, on_delete=models.CASCADE, related_name="benefits")
    benefit_type = models.CharField(max_length=20, choices=BenefitType.choices)
    quantity = models.PositiveIntegerField(default=0)
    unit = models.CharField(max_length=20, default="lần")


class MemberPackage(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "ACTIVE"
        PENDING = "PENDING", "PENDING"
        EXPIRED = "EXPIRED", "EXPIRED"
        FROZEN = "FROZEN", "FROZEN"

    member = models.ForeignKey(Member, on_delete=models.CASCADE, related_name="packages")
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT)
    invoice = models.ForeignKey("Invoice", null=True, blank=True, on_delete=models.SET_NULL, related_name="member_packages")
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    freeze_start_date = models.DateField(null=True, blank=True)
    total_frozen_days = models.PositiveIntegerField(default=0)
    activated_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="created_member_packages")


class Invoice(models.Model):
    class Status(models.TextChoices):
        PAID = "PAID", "PAID"
        PARTIAL = "PARTIAL", "PARTIAL"
        UNPAID = "UNPAID", "UNPAID"

    invoice_code = models.CharField(max_length=40, unique=True, null=True, blank=True)
    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="invoices")
    total_amount = models.DecimalField(max_digits=12, decimal_places=0)
    discount_amount = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    paid_amount = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    balance_amount = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.UNPAID)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="created_invoices")
    due_date = models.DateField(null=True, blank=True)
    note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)


class Payment(models.Model):
    class Method(models.TextChoices):
        CASH = "CASH", "CASH"
        TRANSFER = "TRANSFER", "TRANSFER"
        CARD = "CARD", "CARD"

    class Status(models.TextChoices):
        PAID = "PAID", "PAID"
        VOID = "VOID", "VOID"
        REFUNDED = "REFUNDED", "REFUNDED"

    payment_code = models.CharField(max_length=40, unique=True, null=True, blank=True)
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="payments")
    amount = models.DecimalField(max_digits=12, decimal_places=0)
    method = models.CharField(max_length=20, choices=Method.choices)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PAID)
    collected_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="collected_payments")
    paid_at = models.DateTimeField(auto_now_add=True)
    shift = models.ForeignKey("shifts.Shift", null=True, blank=True, on_delete=models.SET_NULL, related_name="payments")
    shift_label = models.CharField(max_length=80, blank=True)
    transaction_ref = models.CharField(max_length=120, blank=True, default="")
    note = models.TextField(blank=True, default="")


class InvoiceItem(models.Model):
    class ItemType(models.TextChoices):
        PACKAGE = "PACKAGE", "Gói tập"
        PT_PACKAGE = "PT_PACKAGE", "Gói PT"
        GROUP_CLASS = "GROUP_CLASS", "Lớp nhóm"
        BODY_METRICS = "BODY_METRICS", "Đo chỉ số cơ thể"
        FEE = "FEE", "Phụ phí"
        OTHER = "OTHER", "Khác"

    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="items")
    plan = models.ForeignKey(Plan, null=True, blank=True, on_delete=models.SET_NULL, related_name="invoice_items")
    item_type = models.CharField(max_length=20, choices=ItemType.choices, default=ItemType.PACKAGE)
    name = models.CharField(max_length=255)
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=12, decimal_places=0)
    line_total = models.DecimalField(max_digits=12, decimal_places=0)
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class MembershipFreezeRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "PENDING"
        APPROVED = "APPROVED", "APPROVED"
        REJECTED = "REJECTED", "REJECTED"
        ACTIVE = "ACTIVE", "ACTIVE"
        ENDED = "ENDED", "ENDED"
        CANCELLED = "CANCELLED", "CANCELLED"

    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name="freeze_requests")
    member_package = models.ForeignKey(MemberPackage, on_delete=models.PROTECT, related_name="freeze_requests")
    start_date = models.DateField()
    end_date = models.DateField()
    freeze_days = models.PositiveIntegerField()
    reason = models.TextField()
    note = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    requested_by = models.ForeignKey("auth.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    approved_by = models.ForeignKey("auth.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    rejected_by = models.ForeignKey("auth.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    ended_by = models.ForeignKey("auth.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)
    rejected_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class MembershipFreezeEndRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "PENDING"
        APPROVED = "APPROVED", "APPROVED"
        REJECTED = "REJECTED", "REJECTED"

    freeze_request = models.ForeignKey(MembershipFreezeRequest, on_delete=models.PROTECT, related_name="end_requests")
    requested_end_date = models.DateField()
    note = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    requested_by = models.ForeignKey("auth.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    approved_by = models.ForeignKey("auth.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    rejected_by = models.ForeignKey("auth.User", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)
    rejected_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class CareTicket(models.Model):
    class RiskLevel(models.TextChoices):
        LOW = "LOW", "LOW"
        MEDIUM = "MEDIUM", "MEDIUM"
        HIGH = "HIGH", "HIGH"
        CRITICAL = "CRITICAL", "CRITICAL"

    class Reason(models.TextChoices):
        CHURN_RISK = "CHURN_RISK", "CHURN_RISK"
        LOW_ATTENDANCE = "LOW_ATTENDANCE", "LOW_ATTENDANCE"
        NO_CHECKIN = "NO_CHECKIN", "NO_CHECKIN"
        DEBT = "DEBT", "DEBT"
        EXPIRING_PACKAGE = "EXPIRING_PACKAGE", "EXPIRING_PACKAGE"
        EXPIRED_PACKAGE = "EXPIRED_PACKAGE", "EXPIRED_PACKAGE"
        PACKAGE_EXPIRING = "PACKAGE_EXPIRING", "PACKAGE_EXPIRING"
        PACKAGE_EXPIRED = "PACKAGE_EXPIRED", "PACKAGE_EXPIRED"
        FREEZE = "FREEZE", "FREEZE"
        REJECTED_CHECKIN = "REJECTED_CHECKIN", "REJECTED_CHECKIN"
        ENTITLEMENT_WARNING = "ENTITLEMENT_WARNING", "ENTITLEMENT_WARNING"
        ENTITLEMENT_EXHAUSTED = "ENTITLEMENT_EXHAUSTED", "ENTITLEMENT_EXHAUSTED"
        OTHER = "OTHER", "OTHER"

    class Status(models.TextChoices):
        NEW = "NEW", "NEW"
        IN_PROGRESS = "IN_PROGRESS", "IN_PROGRESS"
        OVERDUE = "OVERDUE", "OVERDUE"
        SUCCESSFUL = "SUCCESSFUL", "SUCCESSFUL"
        FAILED = "FAILED", "FAILED"
        CLOSED = "CLOSED", "CLOSED"

    class Priority(models.TextChoices):
        LOW = "LOW", "LOW"
        MEDIUM = "MEDIUM", "MEDIUM"
        HIGH = "HIGH", "HIGH"
        URGENT = "URGENT", "URGENT"

    class CreatedFrom(models.TextChoices):
        MANUAL = "MANUAL", "MANUAL"
        AUTO_RULE = "AUTO_RULE", "AUTO_RULE"
        ATTENDANCE = "ATTENDANCE", "ATTENDANCE"
        FINANCE = "FINANCE", "FINANCE"
        DEBT = "DEBT", "DEBT"
        EXPIRY = "EXPIRY", "EXPIRY"
        PACKAGE = "PACKAGE", "PACKAGE"
        FREEZE = "FREEZE", "FREEZE"
        ENTITLEMENT = "ENTITLEMENT", "ENTITLEMENT"
        SYSTEM = "SYSTEM", "SYSTEM"

    OPEN_STATUSES = (Status.NEW, Status.IN_PROGRESS, Status.OVERDUE)
    CLOSED_STATUSES = (Status.SUCCESSFUL, Status.FAILED, Status.CLOSED)

    member = models.ForeignKey(Member, on_delete=models.PROTECT, related_name='care_tickets')
    ticket_code = models.CharField(max_length=32, unique=True)
    risk_score = models.IntegerField(default=0)
    risk_level = models.CharField(max_length=16, choices=RiskLevel.choices, default=RiskLevel.MEDIUM)
    reason = models.CharField(max_length=32, choices=Reason.choices, default=Reason.OTHER)
    reason_label = models.CharField(max_length=128, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NEW)
    priority = models.CharField(max_length=16, choices=Priority.choices, default=Priority.MEDIUM)
    assigned_to = models.ForeignKey('auth.User', null=True, blank=True, on_delete=models.SET_NULL, related_name='care_tickets_assigned')
    created_by = models.ForeignKey('auth.User', null=True, blank=True, on_delete=models.SET_NULL, related_name='care_tickets_created')
    due_date = models.DateField(null=True, blank=True)
    due_at = models.DateTimeField(null=True, blank=True)
    last_contacted_at = models.DateTimeField(null=True, blank=True)
    result_note = models.TextField(blank=True, default='')
    resolution_note = models.TextField(blank=True, null=True)
    note = models.TextField(blank=True, null=True)
    created_from = models.CharField(max_length=20, choices=CreatedFrom.choices, default=CreatedFrom.MANUAL)
    source = models.CharField(max_length=20, choices=CreatedFrom.choices, default=CreatedFrom.MANUAL)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["member"]),
            models.Index(fields=["assigned_to"]),
            models.Index(fields=["status"]),
            models.Index(fields=["risk_level"]),
            models.Index(fields=["due_at"]),
            models.Index(fields=["created_at"]),
            models.Index(fields=["reason"]),
        ]


class CareTicketLog(models.Model):
    class Action(models.TextChoices):
        CREATED = "CREATED", "CREATED"
        ASSIGNED = "ASSIGNED", "ASSIGNED"
        STATUS_CHANGED = "STATUS_CHANGED", "STATUS_CHANGED"
        CONTACTED = "CONTACTED", "CONTACTED"
        NOTE_ADDED = "NOTE_ADDED", "NOTE_ADDED"
        SUCCESS = "SUCCESS", "SUCCESS"
        FAILED = "FAILED", "FAILED"
        AUTO_OVERDUE = "AUTO_OVERDUE", "AUTO_OVERDUE"
        UPDATED = "UPDATED", "UPDATED"
        CLOSED_SUCCESS = "CLOSED_SUCCESS", "CLOSED_SUCCESS"
        CLOSED_FAILED = "CLOSED_FAILED", "CLOSED_FAILED"

    class ContactMethod(models.TextChoices):
        CALL = "CALL", "CALL"
        ZALO = "ZALO", "ZALO"
        SMS = "SMS", "SMS"
        IN_PERSON = "IN_PERSON", "IN_PERSON"
        NOTE = "NOTE", "NOTE"

    ticket = models.ForeignKey(CareTicket, on_delete=models.CASCADE, related_name='logs')
    action = models.CharField(max_length=24, choices=Action.choices)
    old_status = models.CharField(max_length=20, blank=True, default='')
    new_status = models.CharField(max_length=20, blank=True, default='')
    contact_method = models.CharField(max_length=20, choices=ContactMethod.choices, null=True, blank=True)
    note = models.TextField(blank=True, default='')
    actor = models.ForeignKey('auth.User', null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["ticket"]),
            models.Index(fields=["action"]),
            models.Index(fields=["created_at"]),
        ]


class ChurnRiskSnapshot(models.Model):
    class GeneratedBy(models.TextChoices):
        AUTO_RULE = "AUTO_RULE", "AUTO_RULE"
        MANUAL_RESCAN = "MANUAL_RESCAN", "MANUAL_RESCAN"

    member = models.ForeignKey(Member, on_delete=models.CASCADE, related_name="churn_risk_snapshots")
    risk_score = models.IntegerField(default=0)
    risk_level = models.CharField(max_length=16, choices=CareTicket.RiskLevel.choices, default=CareTicket.RiskLevel.LOW)
    signals = models.JSONField(default=dict)
    generated_by = models.CharField(max_length=20, choices=GeneratedBy.choices, default=GeneratedBy.AUTO_RULE)
    generated_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["member"]),
            models.Index(fields=["risk_level"]),
            models.Index(fields=["generated_at"]),
            models.Index(fields=["risk_score"]),
        ]

class MemberFeedback(models.Model):
    class Category(models.TextChoices):
        SERVICE = "SERVICE", "Dịch vụ"
        EQUIPMENT = "EQUIPMENT", "Thiết bị"
        SCHEDULE = "SCHEDULE", "Lịch tập"
        TRAINER = "TRAINER", "Huấn luyện viên"
        PAYMENT = "PAYMENT", "Thanh toán"
        CLEANLINESS = "CLEANLINESS", "Vệ sinh"
        OTHER = "OTHER", "Khác"

    class Priority(models.TextChoices):
        NORMAL = "NORMAL", "Bình thường"
        SUPPORT = "SUPPORT", "Cần hỗ trợ"
        URGENT = "URGENT", "Khẩn cấp"

    class Status(models.TextChoices):
        NEW = "NEW", "Mới"
        IN_PROGRESS = "IN_PROGRESS", "Đang xử lý"
        REPLIED = "REPLIED", "Đã phản hồi"
        CLOSED = "CLOSED", "Đã đóng"

    member = models.ForeignKey(Member, on_delete=models.CASCADE, related_name="feedbacks")
    title = models.CharField(max_length=180)
    message = models.TextField()
    category = models.CharField(max_length=24, choices=Category.choices, default=Category.SERVICE)
    priority = models.CharField(max_length=16, choices=Priority.choices, default=Priority.NORMAL)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.NEW)
    response = models.TextField(blank=True, default="")
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="assigned_member_feedbacks")
    responded_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="responded_member_feedbacks")
    closed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="closed_member_feedbacks")
    responded_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["member", "-created_at"], name="sales_membe_member__97bc5f_idx"),
            models.Index(fields=["status"], name="sales_membe_status_61bbcd_idx"),
            models.Index(fields=["category"], name="sales_membe_categor_a435b7_idx"),
            models.Index(fields=["priority"], name="sales_membe_priorit_8575c9_idx"),
            models.Index(fields=["created_at"], name="sales_membe_created_1f2220_idx"),
        ]


class MemberFeedbackLog(models.Model):
    class Action(models.TextChoices):
        CREATED = "CREATED", "Tạo góp ý"
        STATUS_CHANGED = "STATUS_CHANGED", "Đổi trạng thái"
        REPLIED = "REPLIED", "Phản hồi"
        CLOSED = "CLOSED", "Đóng góp ý"
        NOTE = "NOTE", "Ghi chú"

    feedback = models.ForeignKey(MemberFeedback, on_delete=models.CASCADE, related_name="logs")
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    action = models.CharField(max_length=24, choices=Action.choices)
    old_status = models.CharField(max_length=20, blank=True, default="")
    new_status = models.CharField(max_length=20, blank=True, default="")
    note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["feedback"], name="sales_membe_feedbac_67d307_idx"),
            models.Index(fields=["action"], name="sales_membe_action_9903df_idx"),
            models.Index(fields=["created_at"], name="sales_membe_created_584cc6_idx"),
        ]


class StaffProfile(models.Model):
    class Status(models.TextChoices):
        ACTIVE = 'ACTIVE', 'ACTIVE'
        INACTIVE = 'INACTIVE', 'INACTIVE'
        LOCKED = 'LOCKED', 'LOCKED'
        ON_LEAVE = 'ON_LEAVE', 'ON_LEAVE'

    user = models.OneToOneField('auth.User', on_delete=models.PROTECT, related_name='staff_profile')
    staff_code = models.CharField(max_length=20, unique=True)
    full_name = models.CharField(max_length=120)
    class Role(models.TextChoices):
        MANAGER = 'MANAGER', 'MANAGER'
        RECEPTIONIST = 'RECEPTIONIST', 'RECEPTIONIST'
        PT = 'PT', 'PT'

    phone = models.CharField(max_length=20, blank=True, null=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.RECEPTIONIST)
    title = models.CharField(max_length=120, blank=True)
    branch_name = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    hire_date = models.DateField(null=True, blank=True)
    avatar_initials = models.CharField(max_length=8, blank=True)
    note = models.TextField(blank=True, default='')
    locked_at = models.DateTimeField(null=True, blank=True)
    locked_reason = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=["staff_code"]),
            models.Index(fields=["role"]),
            models.Index(fields=["status"]),
            models.Index(fields=["branch_name"]),
            models.Index(fields=["full_name"]),
        ]


class StaffAuditLog(models.Model):
    class Action(models.TextChoices):
        CREATE = 'CREATE', 'CREATE'
        UPDATE = 'UPDATE', 'UPDATE'
        ROLE_CHANGE = 'ROLE_CHANGE', 'ROLE_CHANGE'
        LOCK = 'LOCK', 'LOCK'
        UNLOCK = 'UNLOCK', 'UNLOCK'
        RESET_PASSWORD = 'RESET_PASSWORD', 'RESET_PASSWORD'
        BACKFILL = 'BACKFILL', 'BACKFILL'

    actor = models.ForeignKey('auth.User', null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    target_staff = models.ForeignKey(StaffProfile, on_delete=models.CASCADE, related_name='audit_logs')
    action = models.CharField(max_length=30, choices=Action.choices)
    before = models.JSONField(default=dict, blank=True)
    after = models.JSONField(default=dict, blank=True)
    note = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["action"]),
            models.Index(fields=["created_at"]),
            models.Index(fields=["target_staff"]),
        ]


class AuditLog(models.Model):
    class Action(models.TextChoices):
        CREATE = "CREATE", "CREATE"
        UPDATE = "UPDATE", "UPDATE"
        DELETE = "DELETE", "DELETE"
        SALE_PACKAGE = "SALE_PACKAGE", "SALE_PACKAGE"
        RECORD_PAYMENT = "RECORD_PAYMENT", "RECORD_PAYMENT"
        CHECK_IN = "CHECK_IN", "CHECK_IN"
        BOOKING = "BOOKING", "BOOKING"
        SHIFT = "SHIFT", "SHIFT"
        CARE = "CARE", "CARE"
        SYSTEM = "SYSTEM", "SYSTEM"

    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="audit_logs")
    action = models.CharField(max_length=40, choices=Action.choices)
    object_type = models.CharField(max_length=80)
    object_id = models.CharField(max_length=80, blank=True, default="")
    before_data = models.JSONField(null=True, blank=True)
    after_data = models.JSONField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    timestamp = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-timestamp", "-id"]
        indexes = [models.Index(fields=["action"]), models.Index(fields=["object_type", "object_id"]), models.Index(fields=["timestamp"])]


class WorkoutPlan(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "ACTIVE"
        PAUSED = "PAUSED", "PAUSED"
        COMPLETED = "COMPLETED", "COMPLETED"

    member = models.ForeignKey(Member, on_delete=models.CASCADE, related_name="workout_plans")
    trainer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="workout_plans")
    title = models.CharField(max_length=160)
    goal = models.TextField(blank=True, default="")
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=["member"]), models.Index(fields=["trainer"]), models.Index(fields=["status"])]


class WorkoutExercise(models.Model):
    workout_plan = models.ForeignKey(WorkoutPlan, on_delete=models.CASCADE, related_name="exercises")
    day_index = models.PositiveIntegerField(default=1)
    exercise_name = models.CharField(max_length=160)
    sets = models.PositiveIntegerField(default=3)
    reps = models.CharField(max_length=40, default="10-12")
    weight = models.CharField(max_length=40, blank=True, default="")
    rest_seconds = models.PositiveIntegerField(default=60)
    note = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["day_index", "id"]


class BodyMetric(models.Model):
    member = models.ForeignKey(Member, on_delete=models.CASCADE, related_name="body_metrics")
    trainer = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="recorded_body_metrics")
    measured_at = models.DateTimeField(default=timezone.now)
    weight = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    height = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    bmi = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    body_fat = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    waist = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    chest = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    hip = models.DecimalField(max_digits=5, decimal_places=1, null=True, blank=True)
    note = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["-measured_at", "-id"]
        indexes = [models.Index(fields=["member", "measured_at"]), models.Index(fields=["trainer"])]
