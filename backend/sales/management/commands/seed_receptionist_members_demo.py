from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connection
from django.utils import timezone

from attendance.models import AttendanceLog
from bookings.models import Booking, BookingStatus, BookingType, ServiceSlot, SlotStatus
from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, SourceType
from sales.models import CareTicket, Member, MemberPackage, Plan, PlanBenefit
from sales.services import ensure_legacy_debt_invoice


REQUIRED_MEMBER_COLUMNS = {
    "date_of_birth",
    "training_goal",
    "health_note",
    "emergency_contact_name",
    "emergency_contact_phone",
    "source",
    "archived_at",
    "archived_by_id",
    "archive_reason",
}


class Command(BaseCommand):
    help = "Seed DB-backed demo data for Receptionist Members without changing auth/passwords."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Allow running outside DEBUG environments.")

    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError("seed_receptionist_members_demo chỉ chạy khi DEBUG=True. Dùng --force nếu thật sự cần.")

        self._assert_member_schema_ready()
        today = timezone.localdate()
        now = timezone.now()

        membership, _ = Plan.objects.update_or_create(
            name="Receptionist Demo 6 tháng",
            defaults={"price": 3600000, "duration_days": 180, "status": "ACTIVE", "plan_kind": Plan.PlanKind.MEMBERSHIP},
        )
        PlanBenefit.objects.update_or_create(plan=membership, benefit_type=PlanBenefit.BenefitType.GYM_ACCESS, defaults={"quantity": 180, "unit": "ngày"})
        PlanBenefit.objects.update_or_create(plan=membership, benefit_type=PlanBenefit.BenefitType.GROUP_CLASS, defaults={"quantity": 24, "unit": "buổi"})

        rows = [
            ("FC-RM-ACTIVE", "Nguyễn Lễ Tân Active", "0988001001", "ACTIVE", today + timedelta(days=90), 0, "WALK_IN"),
            ("FC-RM-FROZEN", "Trần Đang Bảo Lưu", "0988001002", "FROZEN", today + timedelta(days=120), 0, "REFERRAL"),
            ("FC-RM-EXPIRED", "Lê Đã Hết Hạn", "0988001003", "EXPIRED", today - timedelta(days=10), 0, "FACEBOOK"),
            ("FC-RM-DEBT", "Phạm Có Công Nợ", "0988001004", "ACTIVE", today + timedelta(days=45), 450000, "ZALO"),
            ("FC-RM-NOPKG", "Hoàng Chưa Có Gói", "0988001005", "ACTIVE", None, 0, "OTHER"),
            ("FC-RM-ARCHIVED", "Đỗ Đã Lưu Trữ", "0988001006", "ARCHIVED", None, 0, "OTHER"),
        ]

        members = {}
        for idx, (code, name, phone, status, end_date, debt, source) in enumerate(rows, start=1):
            defaults = {
                "full_name": name,
                "phone": phone,
                "email": f"{code.lower()}@fitcore.local",
                "gender": Member.Gender.MALE if idx % 2 else Member.Gender.FEMALE,
                "birthday": today.replace(year=today.year - 25 - idx),
                "date_of_birth": today.replace(year=today.year - 25 - idx),
                "address": f"{idx} Đường FitCore, TP.HCM",
                "note": "Dữ liệu demo hội viên lễ tân",
                "training_goal": "Tăng sức bền và duy trì lịch tập đều",
                "health_note": "Không ghi nhận cảnh báo sức khỏe nghiêm trọng",
                "emergency_contact_name": "Người nhà FitCore",
                "emergency_contact_phone": f"097700{idx:04d}",
                "source": source,
                "status": status,
                "debt_amount": debt,
            }
            if status == "ARCHIVED":
                defaults.update({"archived_at": now, "archive_reason": "Hồ sơ demo đã lưu trữ"})
            member, _ = Member.objects.update_or_create(member_code=code, defaults=defaults)
            members[code] = member
            if debt:
                ensure_legacy_debt_invoice(member)

            if end_date:
                package_status = MemberPackage.Status.FROZEN if status == "FROZEN" else (MemberPackage.Status.EXPIRED if end_date < today else MemberPackage.Status.ACTIVE)
                package, _ = MemberPackage.objects.update_or_create(
                    member=member,
                    plan=membership,
                    defaults={"start_date": end_date - timedelta(days=179), "end_date": end_date, "status": package_status},
                )
                member.current_package_name = membership.name
                member.current_package_end_date = end_date
                member.save(update_fields=["current_package_name", "current_package_end_date", "updated_at"])
                Entitlement.objects.update_or_create(
                    member_code=member.member_code,
                    entitlement_type=EntitlementType.GYM_ACCESS,
                    source_ref=f"member_package:{package.id}",
                    defaults={
                        "member_id": str(member.id),
                        "member_name": member.full_name,
                        "source_type": SourceType.PLAN,
                        "total_qty": 180,
                        "used_qty": 0,
                        "remaining_qty": max((end_date - today).days, 0),
                        "unit": "ngày",
                        "status": EntitlementStatus.ACTIVE if end_date >= today else EntitlementStatus.EXPIRED,
                        "effective_date": package.start_date,
                        "expiry_date": end_date,
                    },
                )

        for offset, code in enumerate(["FC-RM-ACTIVE", "FC-RM-DEBT", "FC-RM-FROZEN"], start=1):
            member = members[code]
            AttendanceLog.objects.update_or_create(
                input_value=member.member_code,
                member_identifier=member.member_code,
                check_in_time=now - timedelta(days=offset),
                defaults={"member_name": member.full_name, "member_code": member.member_code, "status": "VALID", "reject_reason_label": "Hội viên hợp lệ", "note": "Demo check-in"},
            )

        slot, _ = ServiceSlot.objects.update_or_create(
            title="Demo PT Receptionist Members",
            scheduled_start=now + timedelta(days=1),
            defaults={"slot_type": BookingType.PT_SESSION, "trainer_name": "Demo PT", "capacity": 1, "scheduled_end": now + timedelta(days=1, hours=1), "status": SlotStatus.OPEN},
        )
        Booking.objects.update_or_create(
            booking_code="BK-RM-ACTIVE",
            defaults={"member": members["FC-RM-ACTIVE"], "booking_type": BookingType.PT_SESSION, "slot": slot, "title": slot.title, "trainer_name": slot.trainer_name, "scheduled_start": slot.scheduled_start, "scheduled_end": slot.scheduled_end, "status": BookingStatus.BOOKED},
        )

        CareTicket.objects.update_or_create(
            ticket_code="CARE-RM-DEBT",
            defaults={"member": members["FC-RM-DEBT"], "risk_score": 75, "risk_level": CareTicket.RiskLevel.HIGH, "reason": CareTicket.Reason.DEBT, "reason_label": "Có công nợ", "status": CareTicket.Status.NEW, "priority": CareTicket.Priority.HIGH, "due_date": today + timedelta(days=1), "note": "Theo dõi công nợ demo"},
        )

        self.stdout.write(self.style.SUCCESS("Đã seed dữ liệu Hội viên lễ tân mà không thay đổi auth/password/role."))

    def _assert_member_schema_ready(self):
        with connection.cursor() as cursor:
            columns = {column.name for column in connection.introspection.get_table_description(cursor, Member._meta.db_table)}
        missing = sorted(REQUIRED_MEMBER_COLUMNS - columns)
        if missing:
            raise CommandError("Thiếu cột Member: %s. Hãy chạy `python manage.py migrate` trước." % ", ".join(missing))
