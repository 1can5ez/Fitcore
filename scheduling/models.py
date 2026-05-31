from django.db import models
from accounts.models import UserProfile
from members.models import MemberProfile

class GroupClass(models.Model):
    name = models.CharField(max_length=100)
    pt = models.ForeignKey(UserProfile, on_delete=models.PROTECT, limit_choices_to={'role': 'PT'})
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    capacity = models.IntegerField()

class ClassBooking(models.Model):
    STATUS_CHOICES = [
        ('BOOKED', 'Đã đặt'),
        ('ATTENDED', 'Đã tham gia'),
        ('CANCELLED', 'Đã hủy'),
    ]
    group_class = models.ForeignKey(GroupClass, on_delete=models.CASCADE, related_name='bookings')
    member = models.ForeignKey(MemberProfile, on_delete=models.CASCADE)
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='BOOKED')
    created_at = models.DateTimeField(auto_now_add=True)

class PTBooking(models.Model):
    STATUS_CHOICES = [
        ('BOOKED', 'Đã đặt'),
        ('COMPLETED', 'Đã hoàn thành'),
        ('CANCELLED', 'Đã hủy'),
    ]
    pt = models.ForeignKey(UserProfile, on_delete=models.CASCADE, limit_choices_to={'role': 'PT'})
    member = models.ForeignKey(MemberProfile, on_delete=models.CASCADE)
    booking_time = models.DateTimeField()
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='BOOKED')
    created_at = models.DateTimeField(auto_now_add=True)

class WaitlistEntry(models.Model):
    group_class = models.ForeignKey(GroupClass, on_delete=models.CASCADE, related_name='waitlists')
    member = models.ForeignKey(MemberProfile, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)