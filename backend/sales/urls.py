from django.urls import path

from .invoice_api import ReceptionistInvoiceDetailView, ReceptionistInvoiceListView, ReceptionistInvoiceRecordPaymentView
from .manager_finance_api import ManagerFinanceDebtListView, ManagerFinanceInvoiceDetailView, ManagerFinanceInvoiceListView, ManagerFinancePaymentListView, ManagerFinanceSummaryView
from .manager_members_api import ManagerMemberArchiveView, ManagerMemberDetailView, ManagerMemberListView, ManagerMemberSummaryView
from .manager_care_api import ManagerCareActivityLogsView, ManagerCareReasonStatsView, ManagerCareRetentionStatsView, ManagerCareRiskMembersView, ManagerCareScanRiskView, ManagerCareSummaryView, ManagerCareTicketAssignView, ManagerCareTicketCloseFailedView, ManagerCareTicketCloseSuccessView, ManagerCareTicketContactView, ManagerCareTicketDetailUpdateView, ManagerCareTicketListCreateView
from .freeze_api import ManagerFreezeApproveView, ManagerFreezeRejectView, ManagerFreezeRequestListView, ReceptionistMemberFreezeRequestView
from .freeze_end_api import ManagerFreezeEndApproveView, ManagerFreezeEndRejectView, ManagerFreezeEndRequestListView, ReceptionistFreezeEndRequestView
from .manager_staff_api import ManagerStaffSummaryView, ManagerStaffListCreateView, ManagerStaffDetailUpdateView, ManagerStaffLockView, ManagerStaffUnlockView, ManagerStaffResetPasswordView, ManagerStaffAttentionView, ManagerStaffAuditLogsView
from .receptionist_care_api import ReceptionistCareTicketDetailView, ReceptionistCareTicketFailView, ReceptionistCareTicketListView, ReceptionistCareTicketLogView, ReceptionistCareTicketProgressView, ReceptionistCareTicketSuccessView, ReceptionistCareWorkspaceView
from .manager_analytics_api import ManagerAuditLogListView, ManagerDashboardView, ManagerReportsSummaryView
from .member_feedback_api import ManagerFeedbackDetailUpdateView, ManagerFeedbackListView
from .views import ManagerOverviewView, ManagerPlanArchiveView, ManagerPlanDetailView, ManagerPlanListView, MemberArchiveView, MemberAuditLogsView, MemberDetailView, MemberListView, MemberSummaryView, ReceptionistPayDebtView, SellPackageCreateView, SellPackageMembersView, SellPackagePlansView

urlpatterns = [

    path("care/workspace/", ReceptionistCareWorkspaceView.as_view(), name="receptionist-care-workspace"),
    path("care/tickets/", ReceptionistCareTicketListView.as_view(), name="receptionist-care-tickets"),
    path("care/tickets/<int:pk>/", ReceptionistCareTicketDetailView.as_view(), name="receptionist-care-ticket-detail"),
    path("care/tickets/<int:pk>/progress/", ReceptionistCareTicketProgressView.as_view(), name="receptionist-care-ticket-progress"),
    path("care/tickets/<int:pk>/log/", ReceptionistCareTicketLogView.as_view(), name="receptionist-care-ticket-log"),
    path("care/tickets/<int:pk>/success/", ReceptionistCareTicketSuccessView.as_view(), name="receptionist-care-ticket-success"),
    path("care/tickets/<int:pk>/fail/", ReceptionistCareTicketFailView.as_view(), name="receptionist-care-ticket-fail"),
    path("members/", MemberListView.as_view(), name="members-list"),
    path("members/<str:member_code>/", MemberDetailView.as_view(), name="members-detail"),
    path("members/<str:member_code>/summary/", MemberSummaryView.as_view(), name="members-summary"),
    path("members/<str:member_code>/archive/", MemberArchiveView.as_view(), name="members-archive"),
    path("members/<str:member_code>/audit-logs/", MemberAuditLogsView.as_view(), name="members-audit-logs"),
    path("sell-package/members/", SellPackageMembersView.as_view(), name="sell-package-members"),
    path("sell-package/plans/", SellPackagePlansView.as_view(), name="sell-package-plans"),
    path("sell-package/", SellPackageCreateView.as_view(), name="sell-package-create"),
    path("members/<str:member_code>/pay-debt/", ReceptionistPayDebtView.as_view(), name="receptionist-pay-debt"),
    path("members/<str:member_code>/freeze-requests/", ReceptionistMemberFreezeRequestView.as_view(), name="receptionist-freeze-requests"),
    path("members/<str:member_code>/freeze-requests/<int:freeze_id>/end-requests/", ReceptionistFreezeEndRequestView.as_view(), name="receptionist-freeze-end-requests"),
    path("invoices/", ReceptionistInvoiceListView.as_view(), name="receptionist-invoices-list"),
    path("invoices/<int:invoice_id>/", ReceptionistInvoiceDetailView.as_view(), name="receptionist-invoices-detail"),
    path("invoices/<int:invoice_id>/record-payment/", ReceptionistInvoiceRecordPaymentView.as_view(), name="receptionist-invoices-record-payment"),
    path("manager/overview/", ManagerDashboardView.as_view(), name="manager-overview"),
    path("manager/dashboard/", ManagerDashboardView.as_view(), name="manager-dashboard"),
    path("manager/reports/summary/", ManagerReportsSummaryView.as_view(), name="manager-reports-summary"),
    path("manager/audit-logs/", ManagerAuditLogListView.as_view(), name="manager-audit-logs"),
    path("manager/feedback/", ManagerFeedbackListView.as_view(), name="manager-feedback-list"),
    path("manager/feedback/<int:pk>/", ManagerFeedbackDetailUpdateView.as_view(), name="manager-feedback-detail"),
    path("manager/plans/", ManagerPlanListView.as_view(), name="manager-plans"),
    path("manager/plans/<int:plan_id>/", ManagerPlanDetailView.as_view(), name="manager-plans-detail"),
    path("manager/plans/<int:plan_id>/archive/", ManagerPlanArchiveView.as_view(), name="manager-plans-archive"),
    path("manager/finance/summary/", ManagerFinanceSummaryView.as_view(), name="manager-finance-summary"),
    path("manager/finance/invoices/", ManagerFinanceInvoiceListView.as_view(), name="manager-finance-invoices"),
    path("manager/finance/invoices/<int:invoice_id>/", ManagerFinanceInvoiceDetailView.as_view(), name="manager-finance-invoice-detail"),
    path("manager/finance/payments/", ManagerFinancePaymentListView.as_view(), name="manager-finance-payments"),
    path("manager/finance/debts/", ManagerFinanceDebtListView.as_view(), name="manager-finance-debts"),
    path("manager/members/summary/", ManagerMemberSummaryView.as_view(), name="manager-members-summary"),
    path("manager/members/", ManagerMemberListView.as_view(), name="manager-members-list"),
    path("manager/members/<str:member_code>/", ManagerMemberDetailView.as_view(), name="manager-members-detail"),
    path("manager/members/<str:member_code>/archive/", ManagerMemberArchiveView.as_view(), name="manager-members-archive"),
    path("manager/freeze-requests/", ManagerFreezeRequestListView.as_view(), name="manager-freeze-requests"),
    path("manager/freeze-requests/<int:freeze_id>/approve/", ManagerFreezeApproveView.as_view(), name="manager-freeze-approve"),
    path("manager/freeze-requests/<int:freeze_id>/reject/", ManagerFreezeRejectView.as_view(), name="manager-freeze-reject"),
    path("manager/freeze-end-requests/", ManagerFreezeEndRequestListView.as_view(), name="manager-freeze-end-requests"),
    path("manager/freeze-end-requests/<int:end_request_id>/approve/", ManagerFreezeEndApproveView.as_view(), name="manager-freeze-end-approve"),
    path("manager/freeze-end-requests/<int:end_request_id>/reject/", ManagerFreezeEndRejectView.as_view(), name="manager-freeze-end-reject"),
    path("manager/care/summary/", ManagerCareSummaryView.as_view(), name="manager-care-summary"),
    path("manager/care/tickets/", ManagerCareTicketListCreateView.as_view(), name="manager-care-tickets"),
    path("manager/care/tickets/<int:pk>/", ManagerCareTicketDetailUpdateView.as_view(), name="manager-care-ticket-detail"),
    path("manager/care/tickets/<int:pk>/contact/", ManagerCareTicketContactView.as_view(), name="manager-care-ticket-contact"),
    path("manager/care/tickets/<int:pk>/assign/", ManagerCareTicketAssignView.as_view(), name="manager-care-ticket-assign"),
    path("manager/care/tickets/<int:pk>/close-success/", ManagerCareTicketCloseSuccessView.as_view(), name="manager-care-ticket-close-success"),
    path("manager/care/tickets/<int:pk>/close-failed/", ManagerCareTicketCloseFailedView.as_view(), name="manager-care-ticket-close-failed"),
    path("manager/care/scan-risk/", ManagerCareScanRiskView.as_view(), name="manager-care-scan-risk"),
    path("manager/care/risk-members/", ManagerCareRiskMembersView.as_view(), name="manager-care-risk-members"),
    path("manager/care/reason-stats/", ManagerCareReasonStatsView.as_view(), name="manager-care-reason-stats"),
    path("manager/care/retention-stats/", ManagerCareRetentionStatsView.as_view(), name="manager-care-retention-stats"),
    path("manager/care/activity-logs/", ManagerCareActivityLogsView.as_view(), name="manager-care-activity-logs"),
    path("manager/staff/summary/", ManagerStaffSummaryView.as_view(), name="manager-staff-summary"),
    path("manager/staff/", ManagerStaffListCreateView.as_view(), name="manager-staff-list"),
    path("manager/staff/<int:pk>/", ManagerStaffDetailUpdateView.as_view(), name="manager-staff-detail"),
    path("manager/staff/<int:pk>/lock/", ManagerStaffLockView.as_view(), name="manager-staff-lock"),
    path("manager/staff/<int:pk>/unlock/", ManagerStaffUnlockView.as_view(), name="manager-staff-unlock"),
    path("manager/staff/<int:pk>/reset-password/", ManagerStaffResetPasswordView.as_view(), name="manager-staff-reset-password"),
    path("manager/staff/attention/", ManagerStaffAttentionView.as_view(), name="manager-staff-attention"),
    path("manager/staff/audit-logs/", ManagerStaffAuditLogsView.as_view(), name="manager-staff-audit-logs"),
]
