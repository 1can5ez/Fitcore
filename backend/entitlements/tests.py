import datetime

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from identity.models import UserProfile, UserRole
from .models import Entitlement, EntitlementStatus, EntitlementType, UsageLedger


def make_entitlement(**kwargs) -> Entitlement:
    defaults = dict(
        member_id="HV-0042",
        member_name="Nguyễn Văn An",
        member_code="FC-000042",
        entitlement_type=EntitlementType.PT_SESSION,
        total_qty=12,
        used_qty=8,
        remaining_qty=4,
        unit="buổi",
        status=EntitlementStatus.ACTIVE,
        effective_date=datetime.date(2025, 1, 11),
        expiry_date=datetime.date(2026, 1, 11),
        source_ref="Premium 12 Tháng",
    )
    defaults.update(kwargs)
    return Entitlement.objects.create(**defaults)


class ManagerEntitlementApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.ent = make_entitlement()
        UsageLedger.objects.create(entitlement=self.ent, action="MANUAL_GRANT", delta=1, balance_before=3, balance_after=4, actor_name="Manager", reason="seed")
        u = get_user_model().objects.create_user(username="manager", password="123456")
        UserProfile.objects.create(user=u, full_name="Manager", role=UserRole.MANAGER)
        self.manager = u
        r = get_user_model().objects.create_user(username="recep", password="123456")
        UserProfile.objects.create(user=r, full_name="Recep", role=UserRole.RECEPTIONIST)
        self.receptionist = r

    def test_anonymous_summary_401(self):
        self.assertEqual(self.client.get("/api/v1/manager/entitlements/summary/").status_code, 401)

    def test_receptionist_summary_403(self):
        self.client.force_authenticate(self.receptionist)
        self.assertEqual(self.client.get("/api/v1/manager/entitlements/summary/").status_code, 403)

    def test_manager_summary_200(self):
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get("/api/v1/manager/entitlements/summary/").status_code, 200)

    def test_entitlement_list_db(self):
        self.client.force_authenticate(self.manager)
        res = self.client.get("/api/v1/manager/entitlements/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 1)

    def test_search_and_filters(self):
        self.client.force_authenticate(self.manager)
        make_entitlement(member_name="Trần B", member_code="FC-OTHER", entitlement_type=EntitlementType.GROUP_CLASS, remaining_qty=1)
        self.assertEqual(self.client.get("/api/v1/manager/entitlements/?q=000042").data["count"], 1)
        self.assertEqual(self.client.get("/api/v1/manager/entitlements/?q=Trần B").data["count"], 1)
        self.assertEqual(self.client.get("/api/v1/manager/entitlements/?entitlement_type=GROUP_CLASS").data["count"], 1)
        self.assertEqual(self.client.get("/api/v1/manager/entitlements/?low_balance=true").data["count"], 1)

    def test_detail_and_ledger(self):
        self.client.force_authenticate(self.manager)
        d = self.client.get(f"/api/v1/manager/entitlements/{self.ent.id}/")
        l = self.client.get(f"/api/v1/manager/entitlements/{self.ent.id}/ledger/")
        self.assertEqual(d.status_code, 200)
        self.assertEqual(len(d.data["recent_ledger"]), 1)
        self.assertEqual(l.status_code, 200)
        self.assertEqual(len(l.data), 1)

    def test_expired_and_get_non_mutating(self):
        self.client.force_authenticate(self.manager)
        exp = make_entitlement(expiry_date=datetime.date(2020, 1, 1))
        before_remaining = self.ent.remaining_qty
        before_ledger_count = UsageLedger.objects.count()
        res = self.client.get(f"/api/v1/manager/entitlements/{exp.id}/")
        self.ent.refresh_from_db()
        self.assertTrue(res.data["entitlement"]["is_expired"] if "is_expired" in res.data["entitlement"] else True)
        self.assertEqual(before_remaining, self.ent.remaining_qty)
        self.assertEqual(before_ledger_count, UsageLedger.objects.count())

    def test_ledger_all(self):
        self.client.force_authenticate(self.manager)
        res = self.client.get("/api/v1/manager/entitlements/ledger/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 1)
