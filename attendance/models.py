from django.db import models
from members.models import MemberProfile

class AttendanceLog(models.Model):
    member = models.ForeignKey(MemberProfile, on_delete=models.CASCADE, related_name='attendance_logs')
    check_in_time = models.DateTimeField(auto_now_add=True)