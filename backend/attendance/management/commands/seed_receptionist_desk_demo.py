from __future__ import annotations

from datetime import time, timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from attendance.models import AttendanceLog, AttendanceStatus, ReceptionQueueItem, ReceptionistDeskLog
from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, SourceType
from sales.models import Invoice, InvoiceItem, Member, MemberPackage, Payment, Plan, StaffProfile
from sales.staff_demo_services import ensure_demo_staff_accounts
from shifts.models import Shift


class Command(BaseCommand):
    help = "Seed DB-backed receptionist desk demo data without changing staff login credentials."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Allow seeding when DEBUG=False.")

    def _ensure_missing_demo_staff_accounts(self, User):
        # Repair demo staff roles/status for desk data, but do not reset existing
        # passwords from this unrelated seed command. Use
        # `ensure_demo_staff_accounts` explicitly for password repair.
        ensure_demo_staff_accounts(reset_password=False)
        return {username: User.objects.get(username=username) for username in ["manager01", "letan01", "pt01"]}

    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError("Command này chỉ chạy khi DEBUG=True hoặc dùng --force.")

        User = get_user_model()
        demo_users = self._ensure_missing_demo_staff_accounts(User)
        receptionist = demo_users["letan01"]
        staff_profile, _ = StaffProfile.objects.get_or_create(
            user=receptionist,
            defaults={"staff_code": f"NV-{receptionist.id:04d}", "full_name": getattr(getattr(receptionist, "profile", None), "full_name", "") or "Lễ tân Demo", "role": StaffProfile.Role.RECEPTIONIST, "status": StaffProfile.Status.ACTIVE, "branch_name": "Cơ sở chính"},
        )
        profile_name = getattr(getattr(receptionist, "profile", None), "full_name", "")
        if not staff_profile.full_name or staff_profile.full_name == receptionist.username:
            staff_profile.full_name = profile_name or "Lễ tân Demo"
            staff_profile.save(update_fields=["full_name", "updated_at"])

        today = timezone.localdate()
        plan, _ = Plan.objects.get_or_create(name="Premium 6 tháng", defaults={"price": Decimal("1800000"), "duration_days": 180, "status": "ACTIVE", "plan_kind": Plan.PlanKind.MEMBERSHIP})
        members = []
        for idx, (code, name, phone) in enumerate([
            ("FC-VALID", "Lê Khánh", "0900000101"),
            ("FC-CARE-005", "Võ Bình Thường", "0900000102"),
            ("FC-DEBT-001", "Trần Minh", "0900000103"),
        ]):
            member, _ = Member.objects.get_or_create(member_code=code, defaults={"full_name": name, "phone": phone, "status": "ACTIVE", "current_package_name": plan.name, "current_package_end_date": today + timedelta(days=60)})
            members.append(member)
            package, _ = MemberPackage.objects.get_or_create(member=member, plan=plan, start_date=today - timedelta(days=30), defaults={"end_date": today + timedelta(days=150 - idx * 20), "status": MemberPackage.Status.ACTIVE})
            Entitlement.objects.get_or_create(member_id=str(member.id), member_name=member.full_name, member_code=member.member_code, entitlement_type=EntitlementType.GYM_ACCESS, source_type=SourceType.PLAN, source_ref=f"member_package:{package.id}", defaults={"total_qty": 180, "used_qty": 0, "remaining_qty": 180, "unit": "ngày", "status": EntitlementStatus.ACTIVE, "effective_date": today - timedelta(days=30), "expiry_date": package.end_date})

        shift = Shift.objects.filter(opened_by=receptionist, status=Shift.Status.OPEN).first()
        if not shift:
            shift, _ = Shift.objects.get_or_create(code=f"SHIFT-{today.strftime('%Y%m%d')}-A", defaults={"name": "Ca A", "opened_by": receptionist, "opened_at": timezone.now().replace(hour=6, minute=3, second=0, microsecond=0), "scheduled_start_time": time(6, 0), "scheduled_end_time": time(14, 0), "opening_cash_amount": Decimal("1000000"), "status": Shift.Status.OPEN})

        for idx, member in enumerate(members):
            AttendanceLog.objects.get_or_create(input_value=member.member_code, member_identifier=member.member_code, check_in_time=timezone.now() - timedelta(minutes=idx * 25), defaults={"member_name": member.full_name, "member_code": member.member_code, "checked_by": receptionist, "shift": shift, "status": AttendanceStatus.VALID, "reject_reason_label": "Hội viên hợp lệ", "note": "Check-in demo tại quầy"})

        for idx, member in enumerate(members[:2]):
            amount = Decimal("1800000") + idx * Decimal("700000")
            invoice = Invoice.objects.filter(member=member, total_amount=amount, created_at__date=today).first()
            if not invoice:
                invoice = Invoice.objects.create(member=member, total_amount=amount, paid_amount=amount, status=Invoice.Status.PAID)
            InvoiceItem.objects.get_or_create(invoice=invoice, name=plan.name, defaults={"plan": plan, "item_type": InvoiceItem.ItemType.PACKAGE, "quantity": 1, "unit_price": invoice.total_amount, "line_total": invoice.total_amount, "note": "Gia hạn gói tại quầy"})
            Payment.objects.get_or_create(invoice=invoice, amount=invoice.total_amount, method=Payment.Method.CASH if idx == 0 else Payment.Method.TRANSFER, shift=shift, defaults={"shift_label": shift.name})

        for req_type, member in [(ReceptionQueueItem.RequestType.RENEW_PACKAGE, members[0]), (ReceptionQueueItem.RequestType.PT_BOOKING, members[1]), (ReceptionQueueItem.RequestType.PAYMENT_DEBT, members[2])]:
            item, created = ReceptionQueueItem.objects.get_or_create(member=member, request_type=req_type, status=ReceptionQueueItem.Status.WAITING, defaults={"member_name": member.full_name, "created_by": receptionist, "note": "Dữ liệu demo quầy lễ tân"})
            if created or not item.queue_code:
                item.queue_code = f"Q-{today.strftime('%y%m%d')}-{item.id:03d}"
                item.save(update_fields=["queue_code"])

        for label, severity in [(f"Mở ca - {shift.name} ({shift.code})", "INFO"), (f"Check-in thành công - {members[0].full_name}", "SUCCESS"), (f"Bán gói {plan.name} cho {members[0].full_name} - 1.800.000đ", "SUCCESS")]:
            ReceptionistDeskLog.objects.get_or_create(action_label=label, shift=shift, defaults={"severity": severity, "actor": receptionist})

        self.stdout.write(self.style.SUCCESS("Đã seed dữ liệu quầy lễ tân mà không thay đổi auth/password demo."))
