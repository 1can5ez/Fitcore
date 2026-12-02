from __future__ import annotations

import random
from datetime import datetime, time, timedelta
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from attendance.models import AttendanceLog, AttendanceStatus, QrCheckinToken, ReceptionQueueItem, ReceptionistDeskLog
from bookings.models import (
    Booking,
    ClassBooking,
    ClassBookingStatus,
    ClassSessionStatus,
    GroupClass,
    GroupClassLevel,
    GroupClassSession,
    PTBookingStatus,
    PTSessionBooking,
    ScheduleActivityAction,
    ScheduleActivityLog,
    ServiceSlot,
    WaitlistEntry,
    WaitlistStatus,
)
from entitlements.models import Entitlement, EntitlementStatus, EntitlementType, LedgerAction, SourceType, UsageLedger
from entitlements.services import grant_entitlement, refund_reversal, use_entitlement
from identity.models import UserProfile, UserRole
from sales.models import (
    AuditLog,
    BodyMetric,
    CareTicket,
    CareTicketLog,
    ChurnRiskSnapshot,
    Invoice,
    InvoiceItem,
    Member,
    MemberAuditLog,
    MemberFeedback,
    MemberFeedbackLog,
    MemberPackage,
    MembershipFreezeEndRequest,
    MembershipFreezeRequest,
    Payment,
    Plan,
    PlanBenefit,
    StaffAuditLog,
    StaffProfile,
    WorkoutExercise,
    WorkoutPlan,
)
from shifts.models import Shift, ShiftClose

User = get_user_model()

FIRST_NAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Dương", "Mai"]
MIDDLE_NAMES = ["Văn", "Thị", "Minh", "Hoàng", "Thanh", "Gia", "Tuấn", "Ngọc", "Quang", "Anh", "Khánh", "Nhật"]
LAST_NAMES = ["An", "Bình", "Châu", "Duy", "Hà", "Khang", "Lan", "Linh", "Minh", "Nam", "Phúc", "Quân", "Sơn", "Trang", "Vy", "Yến"]
GOALS = [
    "Giảm mỡ và cải thiện thể lực",
    "Tăng cơ, tăng sức mạnh",
    "Duy trì sức khỏe và vóc dáng",
    "Tập phục hồi sau chấn thương nhẹ",
    "Chuẩn bị chạy bộ/thi đấu phong trào",
    "Cải thiện tư thế và độ linh hoạt",
]
SOURCES = [Member.Source.WALK_IN, Member.Source.REFERRAL, Member.Source.FACEBOOK, Member.Source.ZALO, Member.Source.OTHER]


def aware(day, hour=8, minute=0):
    return timezone.make_aware(datetime.combine(day, time(hour=hour, minute=minute)))


def actor_display(user):
    return getattr(getattr(user, "profile", None), "full_name", "") or user.get_full_name() or user.username


class Command(BaseCommand):
    help = "Seed realistic FitCore operational data: staff, members, plans, sales, ledger, attendance, shifts, PT/classes, care and audit."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete existing FitCore data before seeding.")
        parser.add_argument("--members", type=int, default=300, help="Number of members to generate. Default: 300.")
        parser.add_argument("--months", type=int, default=6, help="Number of months of operations. Default: 6.")
        parser.add_argument("--force", action="store_true", help="Allow running when DEBUG=False.")
        parser.add_argument("--seed", type=int, default=10428, help="Random seed for deterministic data.")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError("seed_fitcore_realistic chỉ chạy khi DEBUG=True hoặc truyền --force.")
        member_count = max(30, int(options["members"]))
        months = max(1, int(options["months"]))
        random.seed(int(options["seed"]))

        if options["reset"]:
            self._reset_data()

        today = timezone.localdate()
        start_day = today - timedelta(days=months * 30)

        staff = self._create_staff()
        manager = staff["managers"][0]
        receptionist = staff["receptionists"][0]
        demo_pt = staff["pts"][0]

        plans = self._create_plans()
        shifts_by_day = self._create_shifts(start_day, today, staff["receptionists"])
        members = self._create_members(member_count, staff["pts"])
        self._create_member_packages_and_sales(members, plans, shifts_by_day, receptionist, start_day, today)
        self._create_attendance(members, shifts_by_day, staff["receptionists"], start_day, today)
        self._create_pt_bookings(members, staff["pts"], [manager, receptionist], today)
        self._create_group_classes(members, staff["pts"], manager, today)
        self._create_care(members, staff, manager, today)
        self._create_workout_and_metrics(members, today)
        self._create_reception_queue_and_logs(members, shifts_by_day, receptionist, today)
        self._create_audit_samples(manager, receptionist, demo_pt, today)

        # Ensure the four fixed demo accounts point to rich data and today schedule is not empty.
        self._link_demo_member(members[0], demo_pt)
        self._create_demo_today_schedule(members[0], demo_pt, manager, receptionist, today)
        self._create_demo_care_tickets(members, manager, receptionist, demo_pt, today)
        self._create_member_feedback(members, manager, today)

        summary = {
            "users": User.objects.count(),
            "staff": StaffProfile.objects.count(),
            "members": Member.objects.count(),
            "plans": Plan.objects.count(),
            "invoices": Invoice.objects.count(),
            "payments": Payment.objects.count(),
            "packages": MemberPackage.objects.count(),
            "entitlements": Entitlement.objects.count(),
            "usage_ledgers": UsageLedger.objects.count(),
            "attendance_logs": AttendanceLog.objects.count(),
            "shifts": Shift.objects.count(),
            "shift_closes": ShiftClose.objects.count(),
            "pt_bookings": PTSessionBooking.objects.count(),
            "class_sessions": GroupClassSession.objects.count(),
            "class_bookings": ClassBooking.objects.count(),
            "waitlist": WaitlistEntry.objects.count(),
            "care_tickets": CareTicket.objects.count(),
            "member_feedbacks": MemberFeedback.objects.count(),
            "workout_plans": WorkoutPlan.objects.count(),
            "body_metrics": BodyMetric.objects.count(),
            "audit_logs": AuditLog.objects.count(),
        }
        self.stdout.write(self.style.SUCCESS("Seed realistic FitCore data completed."))
        for key, value in summary.items():
            self.stdout.write(f"- {key}: {value}")
        self.stdout.write(self.style.SUCCESS("Demo logins: manager01 / letan01 / pt01 / member01 — password: 123456"))

    def _reset_data(self):
        # Child/transactional data first.
        QrCheckinToken.objects.all().delete()
        ReceptionQueueItem.objects.all().delete()
        ReceptionistDeskLog.objects.all().delete()
        AttendanceLog.objects.all().delete()
        ShiftClose.objects.all().delete()
        Payment.objects.all().delete()
        InvoiceItem.objects.all().delete()
        UsageLedger.objects.all().delete()
        ClassBooking.objects.all().delete()
        WaitlistEntry.objects.all().delete()
        GroupClassSession.objects.all().delete()
        GroupClass.objects.all().delete()
        PTSessionBooking.objects.all().delete()
        Booking.objects.all().delete()
        ServiceSlot.objects.all().delete()
        ScheduleActivityLog.objects.all().delete()
        CareTicketLog.objects.all().delete()
        ChurnRiskSnapshot.objects.all().delete()
        CareTicket.objects.all().delete()
        MemberFeedbackLog.objects.all().delete()
        MemberFeedback.objects.all().delete()
        MembershipFreezeEndRequest.objects.all().delete()
        MembershipFreezeRequest.objects.all().delete()
        WorkoutExercise.objects.all().delete()
        WorkoutPlan.objects.all().delete()
        BodyMetric.objects.all().delete()
        Entitlement.objects.all().delete()
        MemberPackage.objects.all().delete()
        Invoice.objects.all().delete()
        PlanBenefit.objects.all().delete()
        Plan.objects.all().delete()
        MemberAuditLog.objects.all().delete()
        StaffAuditLog.objects.all().delete()
        AuditLog.objects.all().delete()
        Member.objects.all().delete()
        StaffProfile.objects.all().delete()
        Shift.objects.all().delete()
        User.objects.filter(is_superuser=False).delete()

    def _ensure_user(self, username, role, full_name, email, phone, *, employee_code="", member_code=""):
        user, _ = User.objects.get_or_create(username=username, defaults={"email": email})
        user.email = email
        user.is_active = True
        user.set_password("123456")
        user.save()
        UserProfile.objects.update_or_create(
            user=user,
            defaults={"role": role, "full_name": full_name, "phone": phone, "employee_code": employee_code, "member_code": member_code},
        )
        return user

    def _create_staff(self):
        managers = [self._ensure_user("manager01", UserRole.MANAGER, "Nguyễn Minh Quản", "manager01@fitcore.local", "0909000001", employee_code="NV-MNG-001")]
        receptionists = [self._ensure_user("letan01", UserRole.RECEPTIONIST, "Lê Tân An", "letan01@fitcore.local", "0909000101", employee_code="NV-REC-001")]
        pts = [self._ensure_user("pt01", UserRole.PT, "Trần PT Khang", "pt01@fitcore.local", "0909000201", employee_code="NV-PT-001")]

        for i in range(2, 4):
            managers.append(self._ensure_user(f"manager{i:02d}", UserRole.MANAGER, f"Quản lý Cơ sở {i}", f"manager{i:02d}@fitcore.local", f"09090000{i:02d}", employee_code=f"NV-MNG-{i:03d}"))
        for i in range(2, 7):
            receptionists.append(self._ensure_user(f"letan{i:02d}", UserRole.RECEPTIONIST, f"Lễ tân {i}", f"letan{i:02d}@fitcore.local", f"09090001{i:02d}", employee_code=f"NV-REC-{i:03d}"))
        for i in range(2, 13):
            pts.append(self._ensure_user(f"pt{i:02d}", UserRole.PT, f"Huấn luyện viên {i}", f"pt{i:02d}@fitcore.local", f"09090002{i:02d}", employee_code=f"NV-PT-{i:03d}"))

        title_map = {UserRole.MANAGER: "Quản lý vận hành", UserRole.RECEPTIONIST: "Lễ tân", UserRole.PT: "Huấn luyện viên cá nhân"}
        for user in managers + receptionists + pts:
            profile = user.profile
            StaffProfile.objects.update_or_create(
                user=user,
                defaults={
                    "staff_code": profile.employee_code,
                    "full_name": profile.full_name,
                    "phone": profile.phone,
                    "role": profile.role,
                    "title": title_map[profile.role],
                    "branch_name": random.choice(["FitCore Main", "FitCore Nguyễn Trãi", "FitCore Thủ Đức"]),
                    "status": StaffProfile.Status.ACTIVE,
                    "hire_date": timezone.localdate() - timedelta(days=random.randint(60, 900)),
                    "avatar_initials": "".join(part[0] for part in profile.full_name.split()[-2:]).upper()[:4],
                },
            )
        return {"managers": managers, "receptionists": receptionists, "pts": pts}

    def _create_plans(self):
        plan_specs = [
            ("BASIC-1M", "Basic 1 tháng", Plan.PlanKind.MEMBERSHIP, 450000, 30, [(EntitlementType.GYM_ACCESS, 30, "ngày")]),
            ("STANDARD-3M", "Standard 3 tháng", Plan.PlanKind.MEMBERSHIP, 1200000, 90, [(EntitlementType.GYM_ACCESS, 90, "ngày"), (EntitlementType.GROUP_CLASS, 6, "lượt")]),
            ("GOLD-6M", "Gold 6 tháng", Plan.PlanKind.MEMBERSHIP, 2200000, 180, [(EntitlementType.GYM_ACCESS, 180, "ngày"), (EntitlementType.PT_SESSION, 4, "buổi"), (EntitlementType.GROUP_CLASS, 12, "lượt"), (EntitlementType.BODY_METRICS, 2, "lần")]),
            ("PREMIUM-12M", "Premium 12 tháng", Plan.PlanKind.MEMBERSHIP, 3900000, 365, [(EntitlementType.GYM_ACCESS, 365, "ngày"), (EntitlementType.PT_SESSION, 12, "buổi"), (EntitlementType.GROUP_CLASS, 24, "lượt"), (EntitlementType.BODY_METRICS, 4, "lần")]),
            ("OFFPEAK-3M", "Off-peak 3 tháng", Plan.PlanKind.MEMBERSHIP, 900000, 90, [(EntitlementType.GYM_ACCESS, 90, "ngày")]),
            ("PT-5", "PT 5 buổi", Plan.PlanKind.PT_PACKAGE, 1500000, 90, [(EntitlementType.PT_SESSION, 5, "buổi")]),
            ("PT-12", "PT 12 buổi", Plan.PlanKind.PT_PACKAGE, 3300000, 120, [(EntitlementType.PT_SESSION, 12, "buổi")]),
            ("PT-24", "PT 24 buổi", Plan.PlanKind.PT_PACKAGE, 6000000, 180, [(EntitlementType.PT_SESSION, 24, "buổi")]),
            ("CLASS-10", "Class Pack 10", Plan.PlanKind.GROUP_CLASS_PACKAGE, 800000, 90, [(EntitlementType.GROUP_CLASS, 10, "lượt")]),
            ("CLASS-20", "Class Pack 20", Plan.PlanKind.GROUP_CLASS_PACKAGE, 1400000, 120, [(EntitlementType.GROUP_CLASS, 20, "lượt")]),
            ("BODY-4", "Body Metrics 4 lần", Plan.PlanKind.ADDON, 300000, 120, [(EntitlementType.BODY_METRICS, 4, "lần")]),
        ]
        plans = {}
        for order, (code, name, kind, price, days, benefits) in enumerate(plan_specs, start=1):
            plan, _ = Plan.objects.update_or_create(
                code=code,
                defaults={"name": name, "plan_kind": kind, "price": Decimal(price), "duration_days": days, "status": "ACTIVE", "description": f"Gói {name} dùng cho vận hành FitCore", "display_order": order, "is_public": True},
            )
            plans[code] = plan
            for btype, qty, unit in benefits:
                PlanBenefit.objects.update_or_create(plan=plan, benefit_type=btype, defaults={"quantity": qty, "unit": unit})
        return plans

    def _create_shifts(self, start_day, today, receptionists):
        shifts_by_day = {}
        day = start_day
        seq = 1
        while day <= today:
            day_shifts = []
            for idx, (label, start_hour, end_hour, opening) in enumerate([("Ca sáng", 6, 14, 1500000), ("Ca chiều", 14, 22, 2200000)]):
                rec = receptionists[(seq + idx) % len(receptionists)]
                code = f"SHIFT-{day.strftime('%Y%m%d')}-{idx + 1}"
                status = Shift.Status.OPEN if day == today and idx == 1 else Shift.Status.CLOSED
                shift = Shift.objects.create(
                    code=code,
                    name=label,
                    opened_by=rec,
                    opened_at=aware(day, start_hour, random.randint(0, 10)),
                    scheduled_start_time=time(start_hour, 0),
                    scheduled_end_time=time(end_hour if end_hour < 24 else 23, 59),
                    status=status,
                    opening_cash_amount=Decimal(opening),
                    note="Seed realistic vận hành ca lễ tân",
                )
                day_shifts.append(shift)
                if status == Shift.Status.CLOSED:
                    expected = Decimal(opening + random.randint(8, 35) * 100000)
                    variance = Decimal(random.choice([0, 0, 0, 50000, -50000, 100000, -100000]))
                    ShiftClose.objects.create(
                        shift=shift,
                        closed_by=rec,
                        closed_at=aware(day, min(end_hour, 23), random.randint(0, 25)),
                        expected_cash_amount=expected,
                        counted_cash_amount=expected + variance,
                        variance_amount=variance,
                        variance_reason="Lệch tiền lẻ/khách chuyển khoản sau" if variance else "",
                        status=ShiftClose.Status.APPROVED if variance == 0 else random.choice([ShiftClose.Status.APPROVED, ShiftClose.Status.PENDING_APPROVAL]),
                        approved_by=random.choice(receptionists),
                        approved_at=aware(day, 22, 30) if variance == 0 else None,
                    )
            shifts_by_day[day] = day_shifts
            day += timedelta(days=1)
            seq += 1
        return shifts_by_day

    def _create_members(self, member_count, pts):
        members = []
        member_user = self._ensure_user("member01", UserRole.MEMBER, "Nguyễn Văn An", "member01@fitcore.local", "0901000001", member_code="FC-000001")
        status_pool = [Member.Status.ACTIVE] * 70 + [Member.Status.EXPIRED] * 15 + [Member.Status.FROZEN] * 8 + [Member.Status.ARCHIVED] * 7
        for i in range(1, member_count + 1):
            code = f"FC-{i:06d}"
            if i == 1:
                full_name = "Nguyễn Văn An"
                phone = "0901000001"
                user = member_user
                assigned_pt = pts[0]
                status = Member.Status.ACTIVE
                email = "member01@fitcore.local"
            else:
                full_name = f"{random.choice(FIRST_NAMES)} {random.choice(MIDDLE_NAMES)} {random.choice(LAST_NAMES)}"
                phone = f"09{10000000 + i:08d}"
                user = None
                assigned_pt = random.choice(pts)
                status = random.choice(status_pool)
                email = f"member{i:04d}@fitcore.local" if random.random() < 0.55 else ""
            member = Member.objects.create(
                user=user,
                assigned_pt=assigned_pt,
                member_code=code,
                full_name=full_name,
                phone=phone,
                email=email,
                gender=random.choice([Member.Gender.MALE, Member.Gender.FEMALE, Member.Gender.OTHER]),
                date_of_birth=timezone.localdate() - timedelta(days=random.randint(18 * 365, 50 * 365)),
                address=random.choice(["Quận 1", "Quận 3", "Bình Thạnh", "Thủ Đức", "Tân Bình", "Gò Vấp"]),
                training_goal=random.choice(GOALS),
                health_note=random.choice(["", "Đau lưng nhẹ", "Cần theo dõi đầu gối", "Tiền sử vai yếu"]),
                emergency_contact_name=random.choice(["Người thân", "Anh/Chị", "Bạn bè"]),
                emergency_contact_phone=f"08{20000000 + i:08d}",
                source=random.choice(SOURCES),
                status=status,
                archived_at=timezone.now() - timedelta(days=random.randint(1, 120)) if status == Member.Status.ARCHIVED else None,
                archive_reason="Không còn nhu cầu tập" if status == Member.Status.ARCHIVED else "",
            )
            members.append(member)
            MemberAuditLog.objects.create(member=member, action=MemberAuditLog.Action.CREATE, actor=assigned_pt, new_values={"member_code": code, "assigned_pt": assigned_pt.username}, note="Seed realistic hội viên")
        return members

    def _invoice_code(self, day, seq):
        return f"INV-{day.strftime('%Y%m%d')}-{seq:05d}"

    def _payment_code(self, day, seq):
        return f"PAY-{day.strftime('%Y%m%d')}-{seq:05d}"

    def _create_member_packages_and_sales(self, members, plans, shifts_by_day, receptionist, start_day, today):
        membership_plans = [plans[k] for k in ["BASIC-1M", "STANDARD-3M", "GOLD-6M", "PREMIUM-12M", "OFFPEAK-3M"]]
        add_on_plans = [plans[k] for k in ["PT-5", "PT-12", "PT-24", "CLASS-10", "CLASS-20", "BODY-4"]]
        invoice_seq = 1
        payment_seq = 1
        for idx, member in enumerate(members, start=1):
            plan = random.choices(membership_plans, weights=[20, 25, 20, 22, 13])[0]
            # Make first member rich for member portal demo.
            if idx == 1:
                plan = plans["PREMIUM-12M"]
            if member.status == Member.Status.EXPIRED:
                purchase_day = today - timedelta(days=plan.duration_days + random.randint(15, 80))
                start_date = purchase_day
                end_date = today - timedelta(days=random.randint(5, 70))
                package_status = MemberPackage.Status.EXPIRED
            elif member.status == Member.Status.FROZEN:
                purchase_day = today - timedelta(days=random.randint(30, min(150, plan.duration_days)))
                start_date = purchase_day
                end_date = start_date + timedelta(days=plan.duration_days + 15)
                package_status = MemberPackage.Status.FROZEN
            elif member.status == Member.Status.ARCHIVED:
                purchase_day = today - timedelta(days=plan.duration_days + random.randint(60, 160))
                start_date = purchase_day
                end_date = purchase_day + timedelta(days=plan.duration_days)
                package_status = MemberPackage.Status.EXPIRED
            else:
                purchase_day = today - timedelta(days=random.randint(1, min(max(plan.duration_days - 3, 1), 150)))
                start_date = purchase_day
                end_date = start_date + timedelta(days=plan.duration_days)
                package_status = MemberPackage.Status.ACTIVE

            invoice = self._create_invoice(member, plan, purchase_day, invoice_seq, receptionist, shifts_by_day, paid=True, payment_seq=payment_seq)
            invoice_seq += 1
            payment_seq += 1
            package = MemberPackage.objects.create(
                member=member,
                plan=plan,
                invoice=invoice,
                start_date=start_date,
                end_date=end_date,
                status=package_status,
                freeze_start_date=today - timedelta(days=random.randint(3, 25)) if package_status == MemberPackage.Status.FROZEN else None,
                total_frozen_days=random.randint(3, 25) if package_status == MemberPackage.Status.FROZEN else 0,
                activated_at=aware(purchase_day, 9, 30),
                created_by=receptionist,
            )
            self._grant_plan_benefits(member, package, plan, receptionist)
            member.current_package_name = plan.name
            member.current_package_end_date = end_date
            member.save(update_fields=["current_package_name", "current_package_end_date", "updated_at"])

            # Add old debt invoices to a subset while keeping active package paid.
            if idx != 1 and member.status == Member.Status.ACTIVE and random.random() < 0.08:
                debt_plan = random.choice(add_on_plans)
                debt_invoice = self._create_invoice(member, debt_plan, today - timedelta(days=random.randint(7, 60)), invoice_seq, receptionist, shifts_by_day, paid=False, payment_seq=None)
                member.debt_amount = debt_invoice.total_amount
                member.save(update_fields=["debt_amount", "updated_at"])
                invoice_seq += 1

            # Add extra add-on packages for realistic entitlement mix.
            if member.status == Member.Status.ACTIVE and random.random() < 0.45:
                add_plan = random.choice(add_on_plans)
                add_day = max(start_day, today - timedelta(days=random.randint(1, 110)))
                add_invoice = self._create_invoice(member, add_plan, add_day, invoice_seq, receptionist, shifts_by_day, paid=True, payment_seq=payment_seq)
                invoice_seq += 1
                payment_seq += 1
                add_pkg = MemberPackage.objects.create(member=member, plan=add_plan, invoice=add_invoice, start_date=add_day, end_date=add_day + timedelta(days=add_plan.duration_days), status=MemberPackage.Status.ACTIVE, activated_at=aware(add_day, 11), created_by=receptionist)
                self._grant_plan_benefits(member, add_pkg, add_plan, receptionist)

    def _create_invoice(self, member, plan, day, invoice_seq, receptionist, shifts_by_day, *, paid, payment_seq):
        total = plan.price
        paid_amount = total if paid else Decimal("0")
        invoice = Invoice.objects.create(
            invoice_code=self._invoice_code(day, invoice_seq),
            member=member,
            total_amount=total,
            discount_amount=Decimal("0"),
            paid_amount=paid_amount,
            balance_amount=total - paid_amount,
            status=Invoice.Status.PAID if paid else Invoice.Status.UNPAID,
            created_by=receptionist,
            due_date=day + timedelta(days=7),
            note="Seed realistic invoice",
        )
        Invoice.objects.filter(id=invoice.id).update(created_at=aware(day, random.randint(8, 20), random.randint(0, 55)))
        item_type_map = {
            Plan.PlanKind.MEMBERSHIP: InvoiceItem.ItemType.PACKAGE,
            Plan.PlanKind.PT_PACKAGE: InvoiceItem.ItemType.PT_PACKAGE,
            Plan.PlanKind.GROUP_CLASS_PACKAGE: InvoiceItem.ItemType.GROUP_CLASS,
            Plan.PlanKind.ADDON: InvoiceItem.ItemType.OTHER,
        }
        InvoiceItem.objects.create(invoice=invoice, plan=plan, item_type=item_type_map.get(plan.plan_kind, InvoiceItem.ItemType.OTHER), name=plan.name, quantity=1, unit_price=plan.price, line_total=plan.price, note="Seed realistic line item")
        if paid:
            method = random.choices([Payment.Method.CASH, Payment.Method.TRANSFER, Payment.Method.CARD], weights=[45, 40, 15])[0]
            available_shifts = shifts_by_day.get(day, [])
            if method == Payment.Method.CASH and not available_shifts:
                method = Payment.Method.TRANSFER
            shift = random.choice(available_shifts) if method == Payment.Method.CASH else None
            payment = Payment.objects.create(
                payment_code=self._payment_code(day, payment_seq),
                invoice=invoice,
                amount=total,
                method=method,
                status=Payment.Status.PAID,
                collected_by=receptionist,
                shift=shift,
                shift_label=shift.name if shift else "",
                transaction_ref=f"BANK-{invoice.invoice_code}" if method == Payment.Method.TRANSFER else "",
                note="Seed realistic payment",
            )
            Payment.objects.filter(id=payment.id).update(paid_at=aware(day, random.randint(8, 20), random.randint(0, 55)))
        return invoice

    def _grant_plan_benefits(self, member, package, plan, actor):
        status = EntitlementStatus.EXPIRED if package.status == MemberPackage.Status.EXPIRED else EntitlementStatus.ACTIVE
        if package.status == MemberPackage.Status.FROZEN:
            status = EntitlementStatus.FROZEN
        for benefit in plan.benefits.all():
            entitlement = Entitlement.objects.create(
                member_ref=member,
                member_package_ref=package,
                member_id=str(member.id),
                member_name=member.full_name,
                member_code=member.member_code,
                entitlement_type=benefit.benefit_type,
                source_type=SourceType.PLAN,
                source_ref=f"member_package:{package.id}",
                total_qty=0,
                used_qty=0,
                remaining_qty=0,
                unit=benefit.unit,
                status=status,
                effective_date=package.start_date,
                expiry_date=package.end_date,
                note=f"Sinh từ {plan.name}",
            )
            entitlement, ledger = grant_entitlement(entitlement, benefit.quantity, "System", f"Cấp quyền lợi từ {plan.name}", "MEMBER_PACKAGE", str(package.id), action=LedgerAction.INITIAL_GRANT)
            ledger.created_by = actor
            ledger.save(update_fields=["created_by"])
            if status != EntitlementStatus.ACTIVE:
                entitlement.status = status
                entitlement.save(update_fields=["status", "updated_at"])

    def _valid_members(self, members):
        return [m for m in members if m.status == Member.Status.ACTIVE and not m.invoices.filter(status=Invoice.Status.UNPAID).exists() and m.packages.filter(status=MemberPackage.Status.ACTIVE, end_date__gte=timezone.localdate()).exists()]

    def _create_attendance(self, members, shifts_by_day, receptionists, start_day, today):
        valid_members = self._valid_members(members)
        if not valid_members:
            return
        day = start_day
        while day <= today:
            sample_size = min(len(valid_members), random.randint(35, 95))
            for idx, member in enumerate(random.sample(valid_members, sample_size)):
                shift = random.choice(shifts_by_day[day])
                checked_by = shift.opened_by or random.choice(receptionists)
                check_time = aware(day, random.choice([6, 7, 8, 10, 12, 15, 17, 18, 19, 20]), random.randint(0, 55))
                AttendanceLog.objects.create(input_value=member.member_code, member_identifier=member.member_code, member_name=member.full_name, member_code=member.member_code, checked_by=checked_by, check_in_time=check_time, status=AttendanceStatus.VALID, reject_reason_label="Check-in hợp lệ", shift=shift, note="Seed valid check-in")
            day += timedelta(days=1)
        # Rejection cases for front desk demo.
        reasons = [(Member.Status.EXPIRED, "EXPIRED", "Gói đã hết hạn"), (Member.Status.FROZEN, "FROZEN", "Gói đang đóng băng")]
        for status, reason, label in reasons:
            member = next((m for m in members if m.status == status), None)
            if member:
                AttendanceLog.objects.create(input_value=member.member_code, member_identifier=member.member_code, member_name=member.full_name, member_code=member.member_code, checked_by=receptionists[0], check_in_time=timezone.now() - timedelta(minutes=random.randint(5, 80)), status=AttendanceStatus.REJECTED, reject_reason=reason, reject_reason_label=label, shift=shifts_by_day[today][-1], note="Seed rejection demo")
        debt_member = next((m for m in members if m.invoices.filter(status=Invoice.Status.UNPAID).exists()), None)
        if debt_member:
            AttendanceLog.objects.create(input_value=debt_member.member_code, member_identifier=debt_member.member_code, member_name=debt_member.full_name, member_code=debt_member.member_code, checked_by=receptionists[0], check_in_time=timezone.now() - timedelta(minutes=12), status=AttendanceStatus.REJECTED, reject_reason="DEBT", reject_reason_label="Hội viên còn công nợ", shift=shifts_by_day[today][-1])
        for reason, label in [("QR_EXPIRED", "Mã QR đã hết hạn"), ("DUPLICATE", "Đã check-in trong 4 giờ qua")]:
            member = random.choice(valid_members)
            AttendanceLog.objects.create(input_value=f"TOKEN-{reason}", member_identifier=member.member_code, member_name=member.full_name, member_code=member.member_code, checked_by=receptionists[0], check_in_time=timezone.now() - timedelta(minutes=random.randint(2, 50)), status=AttendanceStatus.REJECTED, reject_reason=reason, reject_reason_label=label, shift=shifts_by_day[today][-1])
        for i, member in enumerate(valid_members[:20]):
            issued = timezone.now() - timedelta(seconds=random.randint(5, 180))
            QrCheckinToken.objects.create(member=member, token_hash=f"seed-token-{member.member_code}-{i}", issued_at=issued, expires_at=issued + timedelta(seconds=60), used_at=issued + timedelta(seconds=20) if i % 3 == 0 else None)

    def _entitlement_for(self, member, etype):
        return Entitlement.objects.filter(member_code=member.member_code, entitlement_type=etype, status=EntitlementStatus.ACTIVE, remaining_qty__gt=0, expiry_date__gte=timezone.localdate()).order_by("expiry_date", "id").first()

    def _consume(self, entitlement, actor, reason, reference_type, reference_id):
        entitlement, ledger = use_entitlement(entitlement, actor_display(actor), reason=reason, reference_type=reference_type, reference_id=str(reference_id))
        ledger.created_by = actor
        ledger.save(update_fields=["created_by"])
        return ledger

    def _create_pt_bookings(self, members, pts, actors, today):
        eligible = [m for m in members if self._entitlement_for(m, EntitlementType.PT_SESSION)]
        if not eligible:
            return
        count = min(650, len(eligible) * 3)
        for i in range(count):
            member = random.choice(eligible)
            entitlement = self._entitlement_for(member, EntitlementType.PT_SESSION)
            if not entitlement:
                continue
            trainer = member.assigned_pt or random.choice(pts)
            day = today + timedelta(days=random.randint(-45, 21))
            hour = random.choice([7, 8, 9, 15, 16, 17, 18, 19])
            start = aware(day, hour, 0)
            end = start + timedelta(hours=1)
            status = random.choices([PTBookingStatus.CONFIRMED, PTBookingStatus.COMPLETED, PTBookingStatus.CANCELLED, PTBookingStatus.NO_SHOW, PTBookingStatus.PENDING], weights=[25, 45, 10, 8, 12])[0]
            if day > today and status in [PTBookingStatus.COMPLETED, PTBookingStatus.NO_SHOW]:
                status = PTBookingStatus.CONFIRMED
            booking = PTSessionBooking.objects.create(booking_code=f"PT-SEED-{i + 1:05d}", member=member, trainer=trainer, start_time=start, end_time=end, room=random.choice(["PT Room 1", "PT Room 2", "Khu Functional"]), status=status, source=random.choice(["MANAGER", "RECEPTIONIST", "MEMBER_APP"]), entitlement=entitlement, created_by=random.choice(actors), note="Seed realistic lịch PT")
            if status != PTBookingStatus.CANCELLED:
                ledger = self._consume(entitlement, trainer, "Trừ quyền lợi khi đặt lịch PT", "PT_BOOKING", booking.id)
                booking.usage_ledger = ledger
                if status in [PTBookingStatus.COMPLETED, PTBookingStatus.NO_SHOW]:
                    booking.checked_in_at = start + timedelta(minutes=5)
                if status == PTBookingStatus.COMPLETED:
                    booking.completed_at = end
                booking.save(update_fields=["usage_ledger", "checked_in_at", "completed_at", "updated_at"])
            else:
                booking.cancelled_by = random.choice(actors)
                booking.cancelled_at = start - timedelta(hours=random.choice([5, 30, 48]))
                booking.cancel_reason = "Khách bận đột xuất"
                booking.save(update_fields=["cancelled_by", "cancelled_at", "cancel_reason", "updated_at"])
            ScheduleActivityLog.objects.create(actor=booking.created_by, action=ScheduleActivityAction.CREATE_PT_BOOKING, target_type="PTSessionBooking", target_id=str(booking.id), note=f"Seed lịch PT cho {member.full_name}")

    def _create_group_classes(self, members, pts, manager, today):
        class_specs = [
            ("Yoga Flow", GroupClassLevel.ALL, 60, 18),
            ("HIIT Burn", GroupClassLevel.INTERMEDIATE, 45, 16),
            ("Pilates Core", GroupClassLevel.BEGINNER, 50, 14),
            ("Strength Circuit", GroupClassLevel.INTERMEDIATE, 60, 12),
            ("Mobility & Stretch", GroupClassLevel.ALL, 45, 20),
        ]
        classes = []
        for name, level, duration, capacity in class_specs:
            classes.append(GroupClass.objects.create(name=name, level=level, duration_minutes=duration, default_capacity=capacity, description=f"Lớp {name} seed realistic"))
        eligible = [m for m in members if self._entitlement_for(m, EntitlementType.GROUP_CLASS)]
        if not eligible:
            return
        session_idx = 1
        for offset in range(-21, 22):
            day = today + timedelta(days=offset)
            for group_class in random.sample(classes, k=random.randint(2, 4)):
                hour = random.choice([6, 7, 17, 18, 19])
                start = aware(day, hour, 0)
                session = GroupClassSession.objects.create(session_code=f"CL-SEED-{session_idx:05d}", group_class=group_class, instructor=random.choice(pts), start_time=start, end_time=start + timedelta(minutes=group_class.duration_minutes), room=random.choice(["Studio 1", "Studio 2", "Sàn nhóm"]), capacity=group_class.default_capacity, status=ClassSessionStatus.CONFIRMED if day >= today else random.choice([ClassSessionStatus.COMPLETED, ClassSessionStatus.CONFIRMED]), created_by=manager, note="Seed realistic lớp nhóm")
                session_idx += 1
                fill = random.randint(max(3, session.capacity // 3), session.capacity)
                candidates = random.sample(eligible, min(len(eligible), fill + random.randint(0, 5)))
                for pos, member in enumerate(candidates[:fill], start=1):
                    ent = self._entitlement_for(member, EntitlementType.GROUP_CLASS)
                    if not ent:
                        continue
                    booking = ClassBooking.objects.create(booking_code=f"CB-SEED-{session.id:04d}-{pos:03d}", session=session, member=member, status=ClassBookingStatus.CHECKED_IN if day < today and random.random() < 0.75 else ClassBookingStatus.BOOKED, entitlement=ent, created_by=manager)
                    ledger = self._consume(ent, session.instructor, "Trừ quyền lợi khi đặt lớp nhóm", "CLASS_BOOKING", booking.id)
                    booking.usage_ledger = ledger
                    if booking.status == ClassBookingStatus.CHECKED_IN:
                        booking.checked_in_at = session.start_time + timedelta(minutes=5)
                    booking.save(update_fields=["usage_ledger", "checked_in_at", "updated_at"])
                # Waitlist for a few busy sessions.
                if offset in [0, 1, 2, 3] and random.random() < 0.45:
                    for wpos, member in enumerate(candidates[fill:fill + 3], start=1):
                        if not self._entitlement_for(member, EntitlementType.GROUP_CLASS):
                            continue
                        ClassBooking.objects.create(booking_code=f"CB-WAIT-{session.id:04d}-{wpos:03d}", session=session, member=member, status=ClassBookingStatus.WAITLISTED, entitlement=self._entitlement_for(member, EntitlementType.GROUP_CLASS), created_by=manager)
                        WaitlistEntry.objects.create(session=session, member=member, position=wpos, status=WaitlistStatus.WAITING)


    def _create_demo_today_schedule(self, demo_member, demo_pt, manager, receptionist, today):
        """Guarantee useful data for the manager/receptionist schedule and pt01 schedule today."""
        pt_ent = self._entitlement_for(demo_member, EntitlementType.PT_SESSION)
        if pt_ent:
            # Keep the deterministic demo PT visible in /pt/schedule and manager/receptionist schedule.
            if not PTSessionBooking.objects.filter(trainer=demo_pt, start_time=aware(today, 14, 0)).exists():
                booking = PTSessionBooking.objects.create(
                    booking_code="PT-DEMO-TODAY-001",
                    member=demo_member,
                    trainer=demo_pt,
                    start_time=aware(today, 14, 0),
                    end_time=aware(today, 15, 0),
                    room="PT Room Demo",
                    status=PTBookingStatus.CONFIRMED,
                    source="RECEPTIONIST",
                    entitlement=pt_ent,
                    created_by=receptionist,
                    note="Demo lịch PT hôm nay cho pt01",
                )
                ledger = self._consume(pt_ent, receptionist, "Trừ quyền lợi khi đặt lịch PT demo", "PT_BOOKING", booking.id)
                booking.usage_ledger = ledger
                booking.save(update_fields=["usage_ledger", "updated_at"])
                ScheduleActivityLog.objects.create(actor=receptionist, action=ScheduleActivityAction.CREATE_PT_BOOKING, target_type="PTSessionBooking", target_id=str(booking.id), note="Demo tạo lịch PT hôm nay")

        demo_class, _ = GroupClass.objects.get_or_create(
            name="Demo Mobility Flow",
            defaults={"level": GroupClassLevel.ALL, "duration_minutes": 50, "default_capacity": 8, "description": "Lớp demo để kiểm thử đặt lịch/waitlist"},
        )
        session, created = GroupClassSession.objects.get_or_create(
            session_code="CL-DEMO-TODAY-001",
            defaults={
                "group_class": demo_class,
                "instructor": demo_pt,
                "start_time": aware(today, 13, 0),
                "end_time": aware(today, 13, 50),
                "room": "Studio Demo",
                "capacity": 8,
                "status": ClassSessionStatus.CONFIRMED,
                "created_by": manager,
                "note": "Demo lớp nhóm hôm nay",
            },
        )
        if not created:
            return
        eligible = [m for m in Member.objects.filter(status=Member.Status.ACTIVE).exclude(id=demo_member.id) if self._entitlement_for(m, EntitlementType.GROUP_CLASS)]
        for pos, member in enumerate(eligible[:8], start=1):
            ent = self._entitlement_for(member, EntitlementType.GROUP_CLASS)
            booking = ClassBooking.objects.create(booking_code=f"CB-DEMO-TODAY-{pos:03d}", session=session, member=member, status=ClassBookingStatus.BOOKED, entitlement=ent, created_by=receptionist)
            ledger = self._consume(ent, receptionist, "Trừ quyền lợi khi đặt lớp demo", "CLASS_BOOKING", booking.id)
            booking.usage_ledger = ledger
            booking.save(update_fields=["usage_ledger", "updated_at"])
        # Add visible waitlist entries without consuming entitlement until promotion.
        for wpos, member in enumerate(eligible[8:11], start=1):
            ClassBooking.objects.create(booking_code=f"CB-DEMO-WAIT-{wpos:03d}", session=session, member=member, status=ClassBookingStatus.WAITLISTED, entitlement=None, created_by=receptionist)
            WaitlistEntry.objects.create(session=session, member=member, position=wpos, status=WaitlistStatus.WAITING)
        ScheduleActivityLog.objects.create(actor=manager, action=ScheduleActivityAction.CREATE_CLASS_SESSION, target_type="GroupClassSession", target_id=str(session.id), note="Demo tạo lớp nhóm hôm nay có waitlist")

    def _create_care(self, members, staff, manager, today):
        active = [m for m in members if m.status == Member.Status.ACTIVE]
        reasons = [CareTicket.Reason.LOW_ATTENDANCE, CareTicket.Reason.EXPIRING_PACKAGE, CareTicket.Reason.DEBT, CareTicket.Reason.ENTITLEMENT_WARNING]
        for i, member in enumerate(random.sample(active, min(90, len(active))), start=1):
            reason = random.choice(reasons)
            assigned = member.assigned_pt if reason == CareTicket.Reason.LOW_ATTENDANCE and member.assigned_pt else random.choice(staff["receptionists"] + staff["pts"])
            level = random.choices([CareTicket.RiskLevel.LOW, CareTicket.RiskLevel.MEDIUM, CareTicket.RiskLevel.HIGH, CareTicket.RiskLevel.CRITICAL], weights=[20, 45, 28, 7])[0]
            status = random.choices([CareTicket.Status.NEW, CareTicket.Status.IN_PROGRESS, CareTicket.Status.OVERDUE, CareTicket.Status.SUCCESSFUL, CareTicket.Status.FAILED], weights=[30, 30, 12, 20, 8])[0]
            created = timezone.now() - timedelta(days=random.randint(0, 50))
            ticket = CareTicket.objects.create(ticket_code=f"CARE-SEED-{i:05d}", member=member, reason=reason, reason_label=reason.replace("_", " ").title(), risk_score=random.randint(20, 95), risk_level=level, priority=random.choice([CareTicket.Priority.MEDIUM, CareTicket.Priority.HIGH, CareTicket.Priority.LOW]), status=status, assigned_to=assigned, created_by=manager, due_date=today + timedelta(days=random.randint(-5, 14)), due_at=timezone.now() + timedelta(days=random.randint(-5, 14)), result_note="Đã ghi nhận chăm sóc" if status in CareTicket.CLOSED_STATUSES else "", created_from=CareTicket.CreatedFrom.AUTO_RULE)
            CareTicket.objects.filter(id=ticket.id).update(created_at=created)
            CareTicketLog.objects.create(ticket=ticket, action=CareTicketLog.Action.CREATED, actor=manager, note="Seed tạo phiếu chăm sóc")
            if status != CareTicket.Status.NEW:
                CareTicketLog.objects.create(ticket=ticket, action=CareTicketLog.Action.CONTACTED, actor=assigned, contact_method=random.choice([CareTicketLog.ContactMethod.CALL, CareTicketLog.ContactMethod.ZALO, CareTicketLog.ContactMethod.SMS]), note="Đã liên hệ hội viên")
            ChurnRiskSnapshot.objects.create(member=member, risk_score=ticket.risk_score, risk_level=level, signals={"seed": True, "reason": reason}, generated_by=ChurnRiskSnapshot.GeneratedBy.MANUAL_RESCAN)

    def _create_demo_care_tickets(self, members, manager, receptionist, demo_pt, today):
        """Guarantee receptionist/manager care pages have clear connected scenarios."""
        active = [m for m in members if m.status == Member.Status.ACTIVE]
        if not active:
            return
        demo_member = members[0]
        scenarios = [
            ("CARE-DEMO-DEBT", active[min(1, len(active) - 1)], CareTicket.Reason.DEBT, "Công nợ", CareTicket.RiskLevel.HIGH, CareTicket.Priority.HIGH, CareTicket.Status.IN_PROGRESS, receptionist, "Gọi nhắc thanh toán và xác nhận phương thức thanh toán."),
            ("CARE-DEMO-RENEW", active[min(2, len(active) - 1)], CareTicket.Reason.PACKAGE_EXPIRING, "Gói sắp hết hạn", CareTicket.RiskLevel.MEDIUM, CareTicket.Priority.MEDIUM, CareTicket.Status.NEW, receptionist, "Nhắc hội viên gia hạn trong tuần này."),
            ("CARE-DEMO-QR", active[min(3, len(active) - 1)], CareTicket.Reason.REJECTED_CHECKIN, "QR/check-in lỗi", CareTicket.RiskLevel.MEDIUM, CareTicket.Priority.HIGH, CareTicket.Status.NEW, receptionist, "Hỗ trợ hội viên làm mới QR và kiểm tra công nợ/gói."),
            ("CARE-DEMO-PT", demo_member, CareTicket.Reason.NO_CHECKIN, "Ít đến phòng", CareTicket.RiskLevel.HIGH, CareTicket.Priority.HIGH, CareTicket.Status.IN_PROGRESS, demo_pt, "PT phụ trách gọi hỏi tình trạng tập luyện."),
        ]
        for idx, (code, member, reason, label, level, priority, status, assigned, note) in enumerate(scenarios, start=1):
            ticket, created = CareTicket.objects.update_or_create(
                ticket_code=code,
                defaults={
                    "member": member,
                    "reason": reason,
                    "reason_label": label,
                    "risk_score": {CareTicket.RiskLevel.HIGH: 72, CareTicket.RiskLevel.MEDIUM: 51}.get(level, 35),
                    "risk_level": level,
                    "priority": priority,
                    "status": status,
                    "assigned_to": assigned,
                    "created_by": manager,
                    "due_date": today + timedelta(days=idx - 2),
                    "due_at": timezone.now() + timedelta(hours=idx * 2 - 4),
                    "note": note,
                    "result_note": note if status != CareTicket.Status.NEW else "",
                    "created_from": CareTicket.CreatedFrom.AUTO_RULE,
                    "source": CareTicket.CreatedFrom.AUTO_RULE,
                },
            )
            if created:
                CareTicketLog.objects.create(ticket=ticket, action=CareTicketLog.Action.CREATED, actor=manager, note="Seed tạo ticket chăm sóc mẫu liên kết vận hành.")
            if status != CareTicket.Status.NEW and not ticket.logs.filter(action=CareTicketLog.Action.CONTACTED).exists():
                CareTicketLog.objects.create(ticket=ticket, action=CareTicketLog.Action.CONTACTED, actor=assigned, contact_method=CareTicketLog.ContactMethod.CALL, note=note)
            ChurnRiskSnapshot.objects.get_or_create(member=member, risk_score=ticket.risk_score, risk_level=level, generated_by=ChurnRiskSnapshot.GeneratedBy.MANUAL_RESCAN, defaults={"signals": {"seed_demo_care": True, "reason": reason}})

    def _create_member_feedback(self, members, manager, today):
        """Seed realistic member feedback so member portal and manager feedback pages are never empty."""
        candidates = [m for m in members if m.status == Member.Status.ACTIVE]
        if not candidates:
            candidates = list(members[:4])
        samples = [
            {
                "member": candidates[0],
                "title": "Máy chạy bộ khu cardio hơi rung",
                "message": "Em thấy máy chạy bộ số 3 khu cardio hơi rung khi chạy nhanh. Mong phòng kiểm tra giúp để tập an toàn hơn.",
                "category": MemberFeedback.Category.EQUIPMENT,
                "priority": MemberFeedback.Priority.SUPPORT,
                "status": MemberFeedback.Status.IN_PROGRESS,
                "response": "Quản lý đã ghi nhận và chuyển kỹ thuật kiểm tra trong ca chiều.",
            },
            {
                "member": candidates[min(1, len(candidates) - 1)],
                "title": "Muốn đổi lịch lớp Yoga buổi tối",
                "message": "Lớp Yoga Flow buổi tối khá đông. Em muốn hỏi phòng có thể mở thêm một khung giờ khác không ạ?",
                "category": MemberFeedback.Category.SCHEDULE,
                "priority": MemberFeedback.Priority.NORMAL,
                "status": MemberFeedback.Status.REPLIED,
                "response": "Phòng đã ghi nhận nhu cầu. Lịch lớp tháng sau sẽ cân nhắc thêm khung 20:00.",
            },
            {
                "member": candidates[min(2, len(candidates) - 1)],
                "title": "Cần kiểm tra hóa đơn thanh toán",
                "message": "Em vừa thanh toán gói PT nhưng muốn kiểm tra lại thông tin hóa đơn và quyền lợi còn lại.",
                "category": MemberFeedback.Category.PAYMENT,
                "priority": MemberFeedback.Priority.URGENT,
                "status": MemberFeedback.Status.NEW,
                "response": "",
            },
            {
                "member": candidates[min(3, len(candidates) - 1)],
                "title": "Khu thay đồ cần bổ sung khăn giấy",
                "message": "Khu thay đồ nữ hết khăn giấy vào buổi tối. Mong phòng kiểm tra định kỳ thêm.",
                "category": MemberFeedback.Category.CLEANLINESS,
                "priority": MemberFeedback.Priority.NORMAL,
                "status": MemberFeedback.Status.CLOSED,
                "response": "Đã bổ sung vật tư và giao ca tối kiểm tra lại mỗi 2 giờ.",
            },
        ]
        for idx, payload in enumerate(samples, start=1):
            feedback, created = MemberFeedback.objects.update_or_create(
                member=payload["member"],
                title=payload["title"],
                defaults={
                    "message": payload["message"],
                    "category": payload["category"],
                    "priority": payload["priority"],
                    "status": payload["status"],
                    "response": payload["response"],
                    "assigned_to": manager,
                    "responded_by": manager if payload["response"] else None,
                    "responded_at": timezone.now() - timedelta(days=idx) if payload["response"] else None,
                    "closed_by": manager if payload["status"] == MemberFeedback.Status.CLOSED else None,
                    "closed_at": timezone.now() - timedelta(hours=idx) if payload["status"] == MemberFeedback.Status.CLOSED else None,
                },
            )
            if created:
                MemberFeedbackLog.objects.create(feedback=feedback, actor=payload["member"].user, action=MemberFeedbackLog.Action.CREATED, new_status=MemberFeedback.Status.NEW, note="Seed hội viên gửi góp ý từ cổng hội viên.")
            if payload["status"] != MemberFeedback.Status.NEW and not feedback.logs.filter(action=MemberFeedbackLog.Action.STATUS_CHANGED).exists():
                MemberFeedbackLog.objects.create(feedback=feedback, actor=manager, action=MemberFeedbackLog.Action.STATUS_CHANGED, old_status=MemberFeedback.Status.NEW, new_status=payload["status"], note="Seed quản lý cập nhật trạng thái góp ý.")
            if payload["response"] and not feedback.logs.filter(action=MemberFeedbackLog.Action.REPLIED).exists():
                MemberFeedbackLog.objects.create(feedback=feedback, actor=manager, action=MemberFeedbackLog.Action.REPLIED, old_status=feedback.status, new_status=feedback.status, note=payload["response"])
            if payload["status"] == MemberFeedback.Status.CLOSED and not feedback.logs.filter(action=MemberFeedbackLog.Action.CLOSED).exists():
                MemberFeedbackLog.objects.create(feedback=feedback, actor=manager, action=MemberFeedbackLog.Action.CLOSED, old_status=MemberFeedback.Status.REPLIED, new_status=MemberFeedback.Status.CLOSED, note="Đã xử lý và đóng góp ý.")
            if not AuditLog.objects.filter(object_type="MemberFeedback", object_id=str(feedback.id)).exists():
                AuditLog.objects.create(actor=manager, action=AuditLog.Action.UPDATE, object_type="MemberFeedback", object_id=str(feedback.id), metadata={"seed": True, "member_code": feedback.member.member_code})

    def _create_workout_and_metrics(self, members, today):
        exercise_pool = ["Squat", "Bench Press", "Deadlift", "Lat Pulldown", "Shoulder Press", "Plank", "Lunge", "Row", "Leg Press", "Hip Thrust"]
        metric_members = [m for m in members if m.status == Member.Status.ACTIVE and m.assigned_pt_id]
        for member in random.sample(metric_members, min(120, len(metric_members))):
            plan = WorkoutPlan.objects.create(member=member, trainer=member.assigned_pt, title=random.choice(["Tăng cơ 8 tuần", "Giảm mỡ 12 tuần", "Foundation Strength", "Mobility Reset"]), goal=member.training_goal, start_date=today - timedelta(days=random.randint(1, 60)), end_date=today + timedelta(days=random.randint(30, 90)), status=WorkoutPlan.Status.ACTIVE)
            for day_index in range(1, 4):
                for ex in random.sample(exercise_pool, 4):
                    WorkoutExercise.objects.create(workout_plan=plan, day_index=day_index, exercise_name=ex, sets=random.randint(3, 5), reps=random.choice(["8-10", "10-12", "12-15", "30s"]), weight=random.choice(["", "Tự chọn", "20kg", "40kg", "60kg"]), rest_seconds=random.choice([45, 60, 90]))
            height = Decimal(random.choice([160, 165, 170, 175, 180]))
            for k in range(random.randint(2, 5)):
                measured = timezone.now() - timedelta(days=30 * k + random.randint(0, 8))
                weight = Decimal(random.randint(520, 880)) / Decimal("10")
                bmi = weight / ((height / Decimal("100")) ** 2)
                BodyMetric.objects.create(member=member, trainer=member.assigned_pt, measured_at=measured, weight=weight, height=height, bmi=bmi.quantize(Decimal("0.01")), body_fat=Decimal(random.randint(150, 320)) / Decimal("10"), waist=Decimal(random.randint(650, 950)) / Decimal("10"), chest=Decimal(random.randint(780, 1100)) / Decimal("10"), hip=Decimal(random.randint(850, 1100)) / Decimal("10"), note="Seed chỉ số cơ thể")

    def _create_reception_queue_and_logs(self, members, shifts_by_day, receptionist, today):
        shift = shifts_by_day[today][-1]
        for i, member in enumerate(random.sample(members, min(18, len(members))), start=1):
            ReceptionQueueItem.objects.create(queue_code=f"Q-{today.strftime('%y%m%d')}-{i:03d}", member=member, member_name=member.full_name, request_type=random.choice([ReceptionQueueItem.RequestType.RENEW_PACKAGE, ReceptionQueueItem.RequestType.PT_BOOKING, ReceptionQueueItem.RequestType.PAYMENT_DEBT, ReceptionQueueItem.RequestType.MEMBER_SUPPORT]), status=random.choice([ReceptionQueueItem.Status.WAITING, ReceptionQueueItem.Status.IN_PROGRESS, ReceptionQueueItem.Status.DONE]), created_by=receptionist, handled_by=receptionist if i % 3 == 0 else None, note="Seed hàng chờ tại quầy")
        for label, severity in [("Mở ca chiều", "INFO"), ("Check-in hợp lệ cho hội viên", "SUCCESS"), ("Từ chối check-in do công nợ", "WARNING"), ("Bán gói Premium 12 tháng", "SUCCESS")]:
            ReceptionistDeskLog.objects.create(action_label=label, severity=severity, actor=receptionist, shift=shift)

    def _create_audit_samples(self, manager, receptionist, pt, today):
        actions = [AuditLog.Action.CREATE, AuditLog.Action.SALE_PACKAGE, AuditLog.Action.RECORD_PAYMENT, AuditLog.Action.CHECK_IN, AuditLog.Action.BOOKING, AuditLog.Action.SHIFT, AuditLog.Action.CARE]
        actors = [manager, receptionist, pt]
        for i in range(180):
            AuditLog.objects.create(actor=random.choice(actors), action=random.choice(actions), object_type=random.choice(["Member", "Invoice", "Payment", "AttendanceLog", "PTSessionBooking", "CareTicket", "ShiftClose"]), object_id=str(random.randint(1, 9999)), metadata={"seed": True, "module": "realistic"}, timestamp=timezone.now() - timedelta(days=random.randint(0, 180), minutes=random.randint(0, 1440)))

    def _link_demo_member(self, member, demo_pt):
        member_user = User.objects.get(username="member01")
        member.user = member_user
        member.assigned_pt = demo_pt
        member.full_name = "Nguyễn Văn An"
        member.email = "member01@fitcore.local"
        member.phone = "0901000001"
        member.status = Member.Status.ACTIVE
        member.debt_amount = Decimal("0")
        member.save(update_fields=["user", "assigned_pt", "full_name", "email", "phone", "status", "debt_amount", "updated_at"])
        profile = member_user.profile
        profile.full_name = member.full_name
        profile.member_code = member.member_code
        profile.phone = member.phone
        profile.save(update_fields=["full_name", "member_code", "phone"])
