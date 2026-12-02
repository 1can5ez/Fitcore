"""
Management command: seed demo entitlements + ledger entries.

Chạy:
  cd backend
  python manage.py seed_entitlements

Dữ liệu demo khớp với mock data frontend (managerEntitlements.mock.ts).
"""

import datetime

from django.core.management.base import BaseCommand
from django.db import transaction

from entitlements.models import (
    Entitlement,
    EntitlementStatus,
    EntitlementType,
    LedgerAction,
    SourceType,
    UsageLedger,
)
from entitlements.services import (
    freeze_entitlement,
    grant_from_plan,
    use_entitlement,
    manual_adjustment,
    grant_entitlement,
)


class Command(BaseCommand):
    help = "Seed demo Entitlement + UsageLedger data"

    @transaction.atomic
    def handle(self, *args, **options):
        if Entitlement.objects.exists():
            self.stdout.write(self.style.WARNING("Entitlement data already exists. Skipping seed."))
            self.stdout.write("Run with --flush to reset: python manage.py seed_entitlements --flush")
            return

        self._seed()
        self.stdout.write(self.style.SUCCESS("✓ Seed hoàn tất!"))

    def add_arguments(self, parser):
        parser.add_argument("--flush", action="store_true", help="Xóa data cũ trước khi seed")

    @transaction.atomic
    def handle(self, *args, **options):
        if options.get("flush"):
            UsageLedger.objects.all().delete()
            Entitlement.objects.all().delete()
            self.stdout.write(self.style.WARNING("Data cũ đã được xóa."))

        if Entitlement.objects.exists():
            self.stdout.write(self.style.WARNING("Đã có data. Dùng --flush để reset."))
            return

        self._seed()
        self.stdout.write(self.style.SUCCESS("✓ Seed hoàn tất!"))
        self.stdout.write(f"  Entitlements: {Entitlement.objects.count()}")
        self.stdout.write(f"  Ledger entries: {UsageLedger.objects.count()}")

    def _seed(self):
        today = datetime.date.today()

        # ── 1. Nguyễn Văn An — PT_SESSION (ACTIVE, còn 4) ────────────────────
        ent_an_pt = Entitlement.objects.create(
            member_id="HV-0042",
            member_name="Nguyễn Văn An",
            member_code="FC-000042",
            entitlement_type=EntitlementType.PT_SESSION,
            source_type=SourceType.PLAN,
            source_ref="Premium 12 Tháng",
            total_qty=12,
            used_qty=8,
            remaining_qty=4,
            unit="buổi",
            status=EntitlementStatus.ACTIVE,
            effective_date=datetime.date(2025, 1, 11),
            expiry_date=datetime.date(2026, 1, 11),
        )
        # Ledger: GRANT +12, USE -1 x8, MANUAL_ADJUSTMENT +1
        UsageLedger.objects.create(
            entitlement=ent_an_pt, action=LedgerAction.GRANT_FROM_PLAN,
            delta=12, balance_before=0, balance_after=12,
            actor_name="System", reason="Sinh từ gói Premium 12 Tháng",
            reference_type="INVOICE", reference_id="INV-24051201",
            created_at=datetime.datetime(2025, 1, 11, 8, 0),
        )
        for i, (date_str, balance) in enumerate([
            ("2025-01-18", 11), ("2025-01-25", 10), ("2025-02-01", 9),
            ("2025-02-15", 8), ("2025-02-22", 7), ("2025-03-01", 6),
            ("2025-03-10", 5),
        ]):
            UsageLedger.objects.create(
                entitlement=ent_an_pt, action=LedgerAction.USE_PT_SESSION,
                delta=-1, balance_before=balance + 1, balance_after=balance,
                actor_name="PT Trần Minh Tuấn",
                reason=f"Buổi PT cá nhân #{i+1}",
                reference_type="BOOKING", reference_id=f"BK-12{i+1:02d}",
                created_at=datetime.datetime.strptime(date_str, "%Y-%m-%d"),
            )
        UsageLedger.objects.create(
            entitlement=ent_an_pt, action=LedgerAction.MANUAL_ADJUSTMENT,
            delta=1, balance_before=4, balance_after=5,
            actor_name="Nguyễn Hà Anh (Lễ tân)",
            reason="Bù buổi do kỹ thuật lỗi phiên 18/01",
        )
        # Trừ thêm 1 để balance = 4 như mock
        UsageLedger.objects.create(
            entitlement=ent_an_pt, action=LedgerAction.USE_PT_SESSION,
            delta=-1, balance_before=5, balance_after=4,
            actor_name="PT Trần Minh Tuấn", reason="Buổi PT cá nhân #8",
            reference_type="BOOKING", reference_id="BK-1233",
            created_at=datetime.datetime(2025, 3, 20),
        )

        # ── 2. Nguyễn Văn An — GROUP_CLASS (ACTIVE, còn 8) ───────────────────
        ent_an_class = Entitlement.objects.create(
            member_id="HV-0042",
            member_name="Nguyễn Văn An",
            member_code="FC-000042",
            entitlement_type=EntitlementType.GROUP_CLASS,
            source_type=SourceType.PLAN,
            source_ref="Premium 12 Tháng",
            total_qty=20,
            used_qty=12,
            remaining_qty=8,
            unit="lượt",
            status=EntitlementStatus.ACTIVE,
            effective_date=datetime.date(2025, 1, 11),
            expiry_date=datetime.date(2026, 1, 11),
        )
        UsageLedger.objects.create(
            entitlement=ent_an_class, action=LedgerAction.GRANT_FROM_PLAN,
            delta=20, balance_before=0, balance_after=20,
            actor_name="System", reason="Sinh từ gói Premium 12 Tháng",
            reference_type="INVOICE", reference_id="INV-24051201",
        )

        # ── 3. Trần Thị Bích Ngọc — GUEST_PASS (FROZEN, còn 3) ──────────────
        ent_ngoc = Entitlement.objects.create(
            member_id="HV-0033",
            member_name="Trần Thị Bích Ngọc",
            member_code="FC-000033",
            entitlement_type=EntitlementType.GUEST_PASS,
            source_type=SourceType.PLAN,
            source_ref="Gold 6 Tháng",
            total_qty=4,
            used_qty=1,
            remaining_qty=3,
            unit="lượt",
            status=EntitlementStatus.FROZEN,
            effective_date=datetime.date(2025, 3, 1),
            expiry_date=datetime.date(2025, 8, 31),
        )
        UsageLedger.objects.create(
            entitlement=ent_ngoc, action=LedgerAction.GRANT_FROM_PLAN,
            delta=4, balance_before=0, balance_after=4,
            actor_name="System", reason="Sinh từ gói Gold 6 Tháng",
            reference_type="INVOICE", reference_id="INV-24030101",
        )
        UsageLedger.objects.create(
            entitlement=ent_ngoc, action=LedgerAction.USE_GUEST_PASS,
            delta=-1, balance_before=4, balance_after=3,
            actor_name="Nguyễn Hà Anh (Lễ tân)", reason="Guest pass cho bạn đồng hành",
            reference_type="BOOKING", reference_id="BK-1300",
        )
        UsageLedger.objects.create(
            entitlement=ent_ngoc, action=LedgerAction.FREEZE_HOLD,
            delta=0, balance_before=3, balance_after=3,
            actor_name="System", reason="Gói bị đóng băng theo yêu cầu hội viên",
        )

        # ── 4. Lê Quang Huy — BODY_METRICS (ACTIVE, còn 2) ──────────────────
        ent_huy = Entitlement.objects.create(
            member_id="HV-0071",
            member_name="Lê Quang Huy",
            member_code="FC-000071",
            entitlement_type=EntitlementType.BODY_METRICS,
            source_type=SourceType.PLAN,
            source_ref="Elite 12 Tháng",
            total_qty=4,
            used_qty=2,
            remaining_qty=2,
            unit="lần",
            status=EntitlementStatus.ACTIVE,
            effective_date=datetime.date(2025, 2, 19),
            expiry_date=datetime.date(2026, 2, 19),
        )
        UsageLedger.objects.create(
            entitlement=ent_huy, action=LedgerAction.GRANT_FROM_PLAN,
            delta=4, balance_before=0, balance_after=4,
            actor_name="System", reason="Sinh từ gói Elite 12 Tháng",
            reference_type="INVOICE", reference_id="INV-24021901",
        )

        # ── 5. Phạm Minh Châu — GYM_ACCESS (EXHAUSTED) ───────────────────────
        ent_chau = Entitlement.objects.create(
            member_id="HV-0104",
            member_name="Phạm Minh Châu",
            member_code="FC-000104",
            entitlement_type=EntitlementType.GYM_ACCESS,
            source_type=SourceType.PLAN,
            source_ref="Silver 3 Tháng",
            total_qty=90,
            used_qty=90,
            remaining_qty=0,
            unit="ngày",
            status=EntitlementStatus.EXHAUSTED,
            effective_date=datetime.date(2025, 1, 1),
            expiry_date=datetime.date(2025, 3, 31),
        )
        UsageLedger.objects.create(
            entitlement=ent_chau, action=LedgerAction.GRANT_FROM_PLAN,
            delta=90, balance_before=0, balance_after=90,
            actor_name="System", reason="Sinh từ gói Silver 3 Tháng",
            reference_type="INVOICE", reference_id="INV-24010101",
        )
        UsageLedger.objects.create(
            entitlement=ent_chau, action=LedgerAction.REFUND_REVERSAL,
            delta=0, balance_before=0, balance_after=0,
            actor_name="System", reason="Gói hết hạn — EXHAUSTED",
        )

        # ── 6. Hoàng Đức Duy — PT_SESSION (ACTIVE, còn 1 — SẮP HẾT) ─────────
        ent_duy = Entitlement.objects.create(
            member_id="HV-0088",
            member_name="Hoàng Đức Duy",
            member_code="FC-000088",
            entitlement_type=EntitlementType.PT_SESSION,
            source_type=SourceType.PLAN,
            source_ref="Gold 12 Tháng",
            total_qty=24,
            used_qty=23,
            remaining_qty=1,
            unit="buổi",
            status=EntitlementStatus.ACTIVE,
            effective_date=datetime.date(2024, 12, 9),
            expiry_date=datetime.date(2025, 12, 9),
        )
        UsageLedger.objects.create(
            entitlement=ent_duy, action=LedgerAction.GRANT_FROM_PLAN,
            delta=24, balance_before=0, balance_after=24,
            actor_name="System", reason="Sinh từ gói Gold 12 Tháng",
            reference_type="INVOICE", reference_id="INV-24120901",
        )
        UsageLedger.objects.create(
            entitlement=ent_duy, action=LedgerAction.FREEZE_HOLD,
            delta=0, balance_before=24, balance_after=24,
            actor_name="System", reason="Đóng băng 15 ngày theo yêu cầu",
        )
        UsageLedger.objects.create(
            entitlement=ent_duy, action=LedgerAction.UNFREEZE,
            delta=0, balance_before=24, balance_after=24,
            actor_name="System", reason="Hết thời gian freeze",
        )
        UsageLedger.objects.create(
            entitlement=ent_duy, action=LedgerAction.USE_PT_SESSION,
            delta=-1, balance_before=2, balance_after=1,
            actor_name="PT Nguyễn Bá Trọng", reason="Buổi PT cuối kỳ",
            reference_type="BOOKING", reference_id="BK-1205",
        )

        self.stdout.write(f"  Created {Entitlement.objects.count()} entitlements")
        self.stdout.write(f"  Created {UsageLedger.objects.count()} ledger entries")
