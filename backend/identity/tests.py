from django.contrib.auth.models import User
from django.core.management import call_command
from django.urls import reverse
from rest_framework.authtoken.models import Token
from rest_framework.test import APITestCase

from .models import UserProfile, UserRole
from sales.models import StaffProfile


class AuthApiTests(APITestCase):
    def setUp(self):
        self.manager = self._create_user("manager01", UserRole.MANAGER)
        self.receptionist = self._create_user("letan01", UserRole.RECEPTIONIST)
        self.pt = self._create_user("pt01", UserRole.PT)
        self.member = self._create_user("member01", UserRole.MEMBER)

    def _create_user(self, username: str, role: str):
        user = User.objects.create_user(username=username, email=f"{username}@fitcore.local", password="123456")
        UserProfile.objects.create(user=user, role=role, full_name=f"{username} full")
        return user

    def _login(self, url_name: str, identifier: str):
        return self.client.post(reverse(url_name), {"identifier": identifier, "password": "123456"}, format="json")

    def test_staff_login_manager_success(self):
        res = self._login("staff-login", "manager01")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["user"]["role"], UserRole.MANAGER)

    def test_staff_login_receptionist_success(self):
        res = self._login("staff-login", "letan01")
        self.assertEqual(res.status_code, 200)

    def test_staff_login_pt_success(self):
        res = self._login("staff-login", "pt01")
        self.assertEqual(res.status_code, 200)

    def test_member_login_member_success(self):
        res = self._login("member-login", "member01")
        self.assertEqual(res.status_code, 200)

    def test_member_cannot_staff_login(self):
        res = self._login("staff-login", "member01")
        self.assertEqual(res.status_code, 403)

    def test_staff_cannot_member_login(self):
        res = self._login("member-login", "manager01")
        self.assertEqual(res.status_code, 403)

    def test_me_authenticated(self):
        token = Token.objects.create(user=self.manager)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
        res = self.client.get(reverse("auth-me"))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["username"], "manager01")

    def test_me_anonymous_denied(self):
        res = self.client.get(reverse("auth-me"))
        self.assertEqual(res.status_code, 401)


class DemoStaffAccountsCommandTests(APITestCase):
    demo_accounts = [
        ("manager01", UserRole.MANAGER, "NV-MANAGER01"),
        ("letan01", UserRole.RECEPTIONIST, "NV-LETAN01"),
        ("pt01", UserRole.PT, "NV-PT01"),
    ]

    def _login(self, username: str):
        return self.client.post(reverse("staff-login"), {"identifier": username, "password": "123456"}, format="json")

    def _assert_demo_accounts_ready(self):
        for username, role, staff_code in self.demo_accounts:
            user = User.objects.get(username=username)
            self.assertTrue(user.is_active)
            self.assertTrue(user.check_password("123456"))
            self.assertEqual(user.email, f"{username}@fitcore.local")
            self.assertEqual(user.profile.role, role)
            self.assertEqual(user.profile.employee_code, staff_code)
            staff = StaffProfile.objects.get(user=user)
            self.assertEqual(staff.staff_code, staff_code)
            self.assertEqual(staff.role, role)
            self.assertEqual(staff.status, StaffProfile.Status.ACTIVE)
            response = self._login(username)
            self.assertEqual(response.status_code, 200, response.data)
            self.assertEqual(response.data["user"]["role"], role)

    def test_ensure_demo_staff_accounts_creates_repairs_and_is_idempotent(self):
        manager = User.objects.create_user(username="manager01", password="wrong", email="old@example.com", is_active=False)
        UserProfile.objects.create(user=manager, role=UserRole.RECEPTIONIST, full_name="Sai role", employee_code="OLD")
        StaffProfile.objects.create(user=manager, staff_code="OLD-MANAGER", full_name="Sai role", role=StaffProfile.Role.RECEPTIONIST, status=StaffProfile.Status.LOCKED)

        call_command("ensure_demo_staff_accounts", force=True)
        self._assert_demo_accounts_ready()
        counts = (User.objects.count(), UserProfile.objects.count(), StaffProfile.objects.count())
        call_command("ensure_demo_staff_accounts", force=True)
        self._assert_demo_accounts_ready()
        self.assertEqual(counts, (User.objects.count(), UserProfile.objects.count(), StaffProfile.objects.count()))

    def test_business_seed_commands_do_not_break_demo_staff_login(self):
        call_command("ensure_demo_staff_accounts", force=True)
        self._assert_demo_accounts_ready()

        call_command("seed_receptionist_desk_demo", force=True)
        call_command("seed_receptionist_members_demo", force=True)
        call_command("seed_care_demo", force=True)
        call_command("seed_schedule_demo", force=True)

        self._assert_demo_accounts_ready()
