from django.db import models
from accounts.models import UserProfile
from members.models import MemberProfile
from memberships.models import MemberPackage

class Shift(models.Model):
    STATUS_CHOICES = [
        ('OPEN', 'Đang mở'),
        ('CLOSED', 'Đã đóng'),
    ]
    receptionist = models.ForeignKey(UserProfile, on_delete=models.PROTECT, limit_choices_to={'role': 'RECEPTIONIST'})
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='OPEN')
    opened_at = models.DateTimeField(auto_now_add=True)
    closed_at = models.DateTimeField(null=True, blank=True)

class Invoice(models.Model):
    STATUS_CHOICES = [
        ('UNPAID', 'Chưa thanh toán'),
        ('PARTIAL', 'Thanh toán một phần'),
        ('PAID', 'Đã thanh toán đủ'),
    ]
    member = models.ForeignKey(MemberProfile, on_delete=models.PROTECT)
    member_package = models.ForeignKey(MemberPackage, on_delete=models.PROTECT)
    total_amount = models.DecimalField(max_digits=12, decimal_places=2)
    amount_paid = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='UNPAID')
    created_at = models.DateTimeField(auto_now_add=True)

class Payment(models.Model):
    METHOD_CHOICES = [
        ('CASH', 'Tiền mặt'),
        ('BANK_TRANSFER', 'Chuyển khoản'),
        ('CARD', 'Quẹt thẻ'),
    ]
    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name='payments')
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    payment_method = models.CharField(max_length=20, choices=METHOD_CHOICES)
    
    shift = models.ForeignKey(Shift, on_delete=models.SET_NULL, null=True, blank=True, related_name='payments')
    created_at = models.DateTimeField(auto_now_add=True)