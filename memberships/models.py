from django.db import models
from django.contrib.auth.models import User
from members.models import MemberProfile

class MembershipPlan(models.Model):
    name = models.CharField(max_length=100)
    price = models.DecimalField(max_digits=12, decimal_places=2)
    duration_days = models.IntegerField()
    description = models.TextField(null=True, blank=True)

    def __str__(self):
        return self.name

class PlanBenefit(models.Model):
    BENEFIT_CHOICES = [
        ('GYM_ACCESS', 'Lượt vào phòng gym'),
        ('PT_SESSION', 'Buổi tập với PT'),
        ('GROUP_CLASS', 'Buổi tập lớp nhóm'),
    ]
    plan = models.ForeignKey(MembershipPlan, on_delete=models.CASCADE, related_name='benefits')
    benefit_type = models.CharField(max_length=20, choices=BENEFIT_CHOICES)
    quantity = models.IntegerField(help_text="Số lượng lượt/buổi. Nếu là GYM_ACCESS và không giới hạn thì để số ngày tương ứng.")

class MemberPackage(models.Model):
    STATUS_CHOICES = [
        ('ACTIVE', 'Đang chạy'),
        ('FROZEN', 'Đang đóng băng'),
        ('EXPIRED', 'Đã hết hạn'),
    ]
    member = models.ForeignKey(MemberProfile, on_delete=models.CASCADE, related_name='packages')
    plan = models.ForeignKey(MembershipPlan, on_delete=models.PROTECT)
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='ACTIVE')
    
    freeze_start_date = models.DateField(null=True, blank=True)
    total_frozen_days = models.IntegerField(default=0)

class Entitlement(models.Model):
    member_package = models.ForeignKey(MemberPackage, on_delete=models.CASCADE, related_name='entitlements')
    benefit_type = models.CharField(max_length=20, choices=PlanBenefit.BENEFIT_CHOICES)
    total_quantity = models.IntegerField()
    remaining = models.IntegerField()

class UsageLedger(models.Model):
    ACTION_CHOICES = [
        ('USE', 'Sử dụng dịch vụ'),
        ('REFUND', 'Hoàn trả lượt'),
        ('ADJUST', 'Admin điều chỉnh'),
    ]
    entitlement = models.ForeignKey(Entitlement, on_delete=models.CASCADE, related_name='logs')
    change_amount = models.IntegerField(help_text="Ví dụ: -1 khi dùng, +1 khi hoàn")
    action_type = models.CharField(max_length=15, choices=ACTION_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)