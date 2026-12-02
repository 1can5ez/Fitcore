from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/manager/", include("entitlements.urls")),
    path("api/v1/auth/", include("identity.urls")),
    path("api/v1/manager/", include("entitlements.urls")),
    path("api/v1/receptionist/", include("attendance.urls")),
    path("api/v1/receptionist/", include("sales.urls")),
    path("api/v1/receptionist/", include("shifts.urls")),
    path("api/v1/receptionist/", include("bookings.urls")),
    path("api/v1/manager/", include("shifts.urls")),
    path("api/v1/manager/", include("attendance.urls")),
    path("api/v1/manager/", include("bookings.schedule_urls")),
    path("api/v1/", include("sales.urls")),
]
