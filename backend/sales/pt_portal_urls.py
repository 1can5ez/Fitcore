from django.urls import path

from .pt_portal_api import (
    PTBodyMetricsView,
    PTCareTicketsView,
    PTOverviewView,
    PTScheduleView,
    PTScheduleRecordView,
    PTStudentDetailView,
    PTStudentsView,
    PTWorkoutPlansView,
)

urlpatterns = [
    path("overview/", PTOverviewView.as_view(), name="pt-portal-overview"),
    path("schedule/", PTScheduleView.as_view(), name="pt-portal-schedule"),
    path("schedule/<str:item_id>/record/", PTScheduleRecordView.as_view(), name="pt-portal-schedule-record"),
    path("students/", PTStudentsView.as_view(), name="pt-portal-students"),
    path("students/<str:member_code>/", PTStudentDetailView.as_view(), name="pt-portal-student-detail"),
    path("students/<str:member_code>/body-metrics/", PTBodyMetricsView.as_view(), name="pt-portal-student-body-metrics"),
    path("body-metrics/", PTBodyMetricsView.as_view(), name="pt-portal-body-metrics"),
    path("students/<str:member_code>/workout-plans/", PTWorkoutPlansView.as_view(), name="pt-portal-student-workout-plans"),
    path("workout-plans/", PTWorkoutPlansView.as_view(), name="pt-portal-workout-plans"),
    path("workout-plans/<int:plan_id>/", PTWorkoutPlansView.as_view(), name="pt-portal-workout-plan-detail"),
    path("care-tickets/", PTCareTicketsView.as_view(), name="pt-portal-care-tickets"),
]
