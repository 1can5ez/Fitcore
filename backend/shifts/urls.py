from django.urls import path

from .views import (
    ApprovalDetailView,
    ApproveShiftCloseView,
    CloseShiftView,
    CloseSummaryView,
    CurrentShiftView,
    OpenShiftView,
    PendingApprovalsView,
    RejectShiftCloseView,
    ManagerShiftOverviewView,
    ShiftHistoryView,
)

urlpatterns = [
    path("shifts/overview/", ManagerShiftOverviewView.as_view(), name="manager-shift-overview"),
    path("shifts/history/", ShiftHistoryView.as_view(), name="manager-shift-history"),
    path("shifts/current/", CurrentShiftView.as_view(), name="shift-current"),
    path("shifts/open/", OpenShiftView.as_view(), name="shift-open"),
    path("shifts/close/", CloseShiftView.as_view(), name="shift-close"),
    path("shifts/<int:id>/close-summary/", CloseSummaryView.as_view(), name="shift-close-summary"),
    path("shifts/pending-approvals/", PendingApprovalsView.as_view(), name="manager-shift-pending-approvals"),
    path("shifts/<int:id>/approval-detail/", ApprovalDetailView.as_view(), name="manager-shift-approval-detail"),
    path("shifts/<int:id>/approve/", ApproveShiftCloseView.as_view(), name="manager-shift-approve"),
    path("shifts/<int:id>/reject/", RejectShiftCloseView.as_view(), name="manager-shift-reject"),
]
