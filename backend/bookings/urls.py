from django.urls import path

from .views import ReceptionistBookingViewSet

booking_view = ReceptionistBookingViewSet.as_view({"get": "list", "post": "create"})

urlpatterns = [
    path("bookings/", booking_view),
    path("bookings/members/", ReceptionistBookingViewSet.as_view({"get": "members"})),
    path("bookings/slots/", ReceptionistBookingViewSet.as_view({"get": "slots"})),
    path("bookings/eligibility/", ReceptionistBookingViewSet.as_view({"get": "eligibility"})),
    path("bookings/<int:pk>/cancel/", ReceptionistBookingViewSet.as_view({"post": "cancel"})),
]
