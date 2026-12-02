from django.urls import path

from .member_account_api import MemberChangePasswordView, MemberProfileView
from .member_feedback_api import MemberFeedbackListCreateView
from .member_workout_api import MemberWorkoutPlansView
from .member_portal_api import (
    MemberEntitlementsView,
    MemberHomeView,
    MemberCheckinHistoryView,
    MemberMeView,
    MemberPackagesView,
    MemberPaymentsView,
    MemberQrTokenView,
    MemberScheduleView,
    MemberUsageLedgerView,
)

urlpatterns = [
    path("me/", MemberMeView.as_view(), name="member-portal-me"),
    path("home/", MemberHomeView.as_view(), name="member-portal-home"),
    path("packages/", MemberPackagesView.as_view(), name="member-portal-packages"),
    path("entitlements/", MemberEntitlementsView.as_view(), name="member-portal-entitlements"),
    path("usage-ledger/", MemberUsageLedgerView.as_view(), name="member-portal-usage-ledger"),
    path("payments/", MemberPaymentsView.as_view(), name="member-portal-payments"),
    path("schedule/", MemberScheduleView.as_view(), name="member-portal-schedule"),
    path("checkins/", MemberCheckinHistoryView.as_view(), name="member-portal-checkins"),
    path("profile/", MemberProfileView.as_view(), name="member-portal-profile"),
    path("change-password/", MemberChangePasswordView.as_view(), name="member-portal-change-password"),
    path("feedback/", MemberFeedbackListCreateView.as_view(), name="member-portal-feedback"),
    path("workout-plans/", MemberWorkoutPlansView.as_view(), name="member-portal-workout-plans"),
    path("qr-token/", MemberQrTokenView.as_view(), name="member-portal-qr-token"),
]
