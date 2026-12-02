from django.urls import path

from .views import (CheckInView, DeskSummaryView, RecentCheckInsView, ManagerAttendanceSummaryView, ManagerAttendanceLogsView, ManagerAttendanceLogDetailView, ManagerAttendanceRejectionsView, ManagerAttendanceAttentionMembersView)
from .desk import (DeskContextView, DeskOpenShiftView, DeskCloseShiftView, DeskSummaryView as ProductionDeskSummaryView, DeskRecentCheckinsView, DeskAlertsView, DeskValidateCheckinView, DeskConfirmCheckinView, DeskTransactionsView, DeskActivityLogsView, DeskQueueView, DeskQueueActionView)

urlpatterns = [
    path("check-in/", CheckInView.as_view(), name="receptionist-check-in"),
    path("recent-check-ins/", RecentCheckInsView.as_view(), name="receptionist-recent-checkins"),
    path("desk-summary/", DeskSummaryView.as_view(), name="receptionist-desk-summary"),
    path("desk/context/", DeskContextView.as_view(), name="receptionist-desk-context"),
    path("desk/open-shift/", DeskOpenShiftView.as_view(), name="receptionist-desk-open-shift"),
    path("desk/close-shift/", DeskCloseShiftView.as_view(), name="receptionist-desk-close-shift"),
    path("desk/summary/", ProductionDeskSummaryView.as_view(), name="receptionist-desk-production-summary"),
    path("desk/recent-checkins/", DeskRecentCheckinsView.as_view(), name="receptionist-desk-recent-checkins"),
    path("desk/alerts/", DeskAlertsView.as_view(), name="receptionist-desk-alerts"),
    path("desk/checkin/validate/", DeskValidateCheckinView.as_view(), name="receptionist-desk-checkin-validate"),
    path("desk/checkin/confirm/", DeskConfirmCheckinView.as_view(), name="receptionist-desk-checkin-confirm"),
    path("desk/transactions/", DeskTransactionsView.as_view(), name="receptionist-desk-transactions"),
    path("desk/activity-logs/", DeskActivityLogsView.as_view(), name="receptionist-desk-activity-logs"),
    path("desk/queue/", DeskQueueView.as_view(), name="receptionist-desk-queue"),
    path("desk/queue/<int:id>/start/", DeskQueueActionView.as_view(action="start"), name="receptionist-desk-queue-start"),
    path("desk/queue/<int:id>/done/", DeskQueueActionView.as_view(action="done"), name="receptionist-desk-queue-done"),
    path("desk/queue/<int:id>/cancel/", DeskQueueActionView.as_view(action="cancel"), name="receptionist-desk-queue-cancel"),
    path("attendance/summary/", ManagerAttendanceSummaryView.as_view(), name="manager-attendance-summary"),
    path("attendance/logs/", ManagerAttendanceLogsView.as_view(), name="manager-attendance-logs"),
    path("attendance/logs/<int:pk>/", ManagerAttendanceLogDetailView.as_view(), name="manager-attendance-log-detail"),
    path("attendance/rejections/", ManagerAttendanceRejectionsView.as_view(), name="manager-attendance-rejections"),
    path("attendance/attention-members/", ManagerAttendanceAttentionMembersView.as_view(), name="manager-attendance-attention-members"),
]
