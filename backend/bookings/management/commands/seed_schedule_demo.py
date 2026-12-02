from datetime import datetime, time, timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from rest_framework.exceptions import ValidationError
from django.utils import timezone

from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, SourceType
from identity.models import UserProfile, UserRole
from sales.models import Member, StaffProfile
from bookings.models import ClassBookingStatus, GroupClass, GroupClassLevel, PTBookingStatus
from bookings.schedule_services import (
    book_group_class,
    checkin_class_booking,
    checkin_pt_booking,
    create_group_class,
    create_group_class_session,
    create_pt_booking,
    mark_pt_no_show,
)

User = get_user_model()


class Command(BaseCommand):
    help = "Seed real database-backed schedule demo data."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Allow running when DEBUG=False")

    def handle(self, *args, **options):
        if not settings.DEBUG and not options.get("force"):
            raise CommandError("seed_schedule_demo chỉ chạy khi DEBUG=True hoặc truyền --force.")
        manager = self._user("schedule_manager", "Quản lý Lịch", UserRole.MANAGER)
        pts = [self._user(f"schedule_pt_{i}", name, UserRole.PT, staff_code=f"SCH-PT-{i:03d}") for i, name in enumerate(["PT Minh", "PT An", "PT Huy"], start=1)]
        members = [self._member(i, name) for i, name in enumerate(["Nguyễn Văn An", "Hoàng Đức Duy", "Lê Quang Huy", "Phạm Minh Châu", "Trần Thị Bích Ngọc", "Nguyễn Hà Anh", "Trần Quốc Bảo", "Lê Thu Trang"], start=1)]
        for m in members:
            self._entitlement(m, EntitlementType.PT_SESSION, 12)
            self._entitlement(m, EntitlementType.GROUP_CLASS, 20)
        today = timezone.localdate()
        dt = lambda h, mn=0: timezone.make_aware(datetime.combine(today, time(h, mn)))
        for idx, (member, trainer, start_h) in enumerate([(members[0], pts[0], 6), (members[1], pts[1], 7), (members[3], pts[0], 10), (members[4], pts[1], 10)], start=1):
            if not member.pt_session_bookings.filter(start_time__date=today, trainer=trainer).exists():
                booking = create_pt_booking(member, trainer, dt(start_h), dt(start_h+1), manager, room="PT Room 1", note="Seed demo lịch PT thật")
                if idx == 1:
                    checkin_pt_booking(booking, manager)
                elif idx == 4:
                    booking.status = PTBookingStatus.CONFIRMED; booking.save(update_fields=["status", "updated_at"])
        if not members[5].pt_session_bookings.filter(start_time__date=today, status=PTBookingStatus.NO_SHOW).exists():
            b = create_pt_booking(members[5], pts[2], dt(12), dt(13), manager, room="PT Room 2", note="Seed vắng mặt")
            mark_pt_no_show(b, manager)
        classes = [
            self._class("Yoga Basic", GroupClassLevel.BEGINNER, 20, 60),
            self._class("HIIT Burn", GroupClassLevel.INTERMEDIATE, 20, 45),
            self._class("Zumba Fit", GroupClassLevel.ALL, 25, 60),
            self._class("Spinning", GroupClassLevel.INTERMEDIATE, 25, 60),
        ]
        sessions = []
        for klass, trainer, h, cap, room in [(classes[0], pts[2], 6, 20, "Studio 1"), (classes[1], pts[0], 7, 2, "Studio 2"), (classes[2], pts[1], 12, 25, "Studio 1"), (classes[3], pts[2], 14, 2, "Phòng Gym 1")]:
            session = klass.sessions.filter(start_time__date=today, room=room).first()
            if not session:
                session = create_group_class_session(klass, trainer, dt(h), dt(h)+timedelta(minutes=klass.duration_minutes), room, cap, manager, note="Seed demo buổi lớp thật")
            sessions.append(session)
        # Fill one class and push one member into waitlist.
        for member in [members[6], members[7], members[2]]:
            if not sessions[1].class_bookings.filter(member=member).exists():
                try:
                    booking = book_group_class(sessions[1], member, manager)
                except ValidationError:
                    continue
                if booking.status != ClassBookingStatus.WAITLISTED and member == members[6]:
                    checkin_class_booking(booking, manager)
        for session, sample_members in [(sessions[0], members[:5]), (sessions[2], members[2:7]), (sessions[3], members[3:6])]:
            for member in sample_members:
                if not session.class_bookings.filter(member=member).exists():
                    try:
                        book_group_class(session, member, manager)
                    except ValidationError:
                        continue
        self.stdout.write(self.style.SUCCESS("Seed schedule demo hoàn tất với dữ liệu lịch thật trong DB."))

    def _user(self, username, full_name, role, staff_code=None):
        user, _ = User.objects.get_or_create(username=username, defaults={"email": f"{username}@fitcore.local"})
        user.set_password("123456"); user.save()
        UserProfile.objects.update_or_create(user=user, defaults={"role": role, "full_name": full_name, "employee_code": staff_code or username})
        if role in [UserRole.MANAGER, UserRole.PT]:
            StaffProfile.objects.update_or_create(user=user, defaults={"staff_code": staff_code or f"SCH-{username}", "full_name": full_name, "role": role, "status": StaffProfile.Status.ACTIVE, "title": "Huấn luyện viên" if role == UserRole.PT else "Quản lý"})
        return user

    def _member(self, i, full_name):
        code = f"SCH-M{i:03d}"
        member, _ = Member.objects.update_or_create(member_code=code, defaults={"full_name": full_name, "phone": f"0909000{i:03d}", "email": f"member{i}@fitcore.local", "status": "ACTIVE", "current_package_name": "Premium 12 Tháng", "current_package_end_date": timezone.localdate() + timedelta(days=180), "debt_amount": Decimal("0")})
        return member

    def _entitlement(self, member, ent_type, qty):
        Entitlement.objects.update_or_create(member_code=member.member_code, entitlement_type=ent_type, defaults={"member_id": str(member.id), "member_name": member.full_name, "source_type": SourceType.PLAN, "source_ref": "seed_schedule_demo", "total_qty": qty, "used_qty": 0, "remaining_qty": qty, "unit": "buổi", "status": EntitlementStatus.ACTIVE, "effective_date": timezone.localdate() - timedelta(days=1), "expiry_date": timezone.localdate() + timedelta(days=180), "note": "Seed schedule demo"})

    def _class(self, name, level, cap, duration):
        return GroupClass.objects.update_or_create(name=name, defaults={"level": level, "default_capacity": cap, "duration_minutes": duration, "status": "ACTIVE", "description": f"Lớp {name} demo thật"})[0]
