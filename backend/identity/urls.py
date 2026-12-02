from django.urls import path

from .views import LogoutView, MeView, MemberLoginView, StaffLoginView

urlpatterns = [
    path("staff-login/", StaffLoginView.as_view(), name="staff-login"),
    path("member-login/", MemberLoginView.as_view(), name="member-login"),
    path("me/", MeView.as_view(), name="auth-me"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
]
