from django.db import models
from accounts.models import UserProfile

class MemberProfile(models.Model):
    STATUS_CHOICES = [
        ('ACTIVE', 'Đang tập'),
        ('EXPIRED', 'Hết hạn'),
        ('FROZEN', 'Đang đóng băng'),
        ('DEBT', 'Nợ học phí'),
    ]

    user = models.OneToOneField(UserProfile, on_delete=models.CASCADE, related_name='member_detail')
    full_name = models.CharField(max_length=100)
    phone = models.CharField(max_length=15)
    fitness_goal = models.TextField(null=True, blank=True)
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='ACTIVE')
    
    assigned_pt = models.ForeignKey(
        UserProfile, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True, 
        limit_choices_to={'role': 'PT'},
        related_name='assigned_members'
    )

    def __str__(self):
        return self.full_name

class Enquiry(models.Model):
    STATUS_CHOICES = [
        ('NEW', 'Mới nhận'),
        ('CONTACTED', 'Đã liên hệ'),
        ('CONVERTED', 'Đã thành hội viên'),
        ('FAILED', 'Thất bại'),
    ]

    name = models.CharField(max_length=100)
    phone = models.CharField(max_length=15)
    source = models.CharField(max_length=50)
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='NEW')
    note = models.TextField(null=True, blank=True)
    
    assigned_to = models.ForeignKey(
        UserProfile, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True,
        limit_choices_to={'role': 'RECEPTIONIST'},
        related_name='assigned_enquiries'
    )
    
    converted_member = models.OneToOneField(
        MemberProfile, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True,
        related_name='origin_enquiry'
    )