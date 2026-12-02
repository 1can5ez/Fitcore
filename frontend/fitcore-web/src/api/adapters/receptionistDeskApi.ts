import { requestJson } from '../httpClient';
import type { CheckInRequest, CloseShiftPayload, ConfirmCheckinResponse, DeskActivityLog, DeskAlert, DeskCheckinPreview, DeskContext, DeskQueueItem, DeskSummaryResponse, DeskTransaction, OpenShiftPayload, QueueCreatePayload, RecentCheckInRow, ResultsResponse } from '../types/receptionistDesk';

export const receptionistDeskApi = {
  fetchDeskContext: () => requestJson<DeskContext>('/api/v1/receptionist/desk/context/'),
  fetchDeskSummary: () => requestJson<DeskSummaryResponse>('/api/v1/receptionist/desk/summary/'),
  fetchRecentCheckins: () => requestJson<ResultsResponse<RecentCheckInRow>>('/api/v1/receptionist/desk/recent-checkins/'),
  fetchDeskAlerts: () => requestJson<ResultsResponse<DeskAlert>>('/api/v1/receptionist/desk/alerts/'),
  fetchDeskQueue: () => requestJson<ResultsResponse<DeskQueueItem>>('/api/v1/receptionist/desk/queue/'),
  fetchDeskTransactions: () => requestJson<ResultsResponse<DeskTransaction>>('/api/v1/receptionist/desk/transactions/'),
  fetchDeskActivityLogs: () => requestJson<ResultsResponse<DeskActivityLog>>('/api/v1/receptionist/desk/activity-logs/'),
  validateDeskCheckin: (payload: CheckInRequest) => requestJson<DeskCheckinPreview>('/api/v1/receptionist/desk/checkin/validate/', { method: 'POST', body: payload }),
  confirmDeskCheckin: (payload: CheckInRequest) => requestJson<ConfirmCheckinResponse>('/api/v1/receptionist/desk/checkin/confirm/', { method: 'POST', body: payload }),
  openDeskShift: (payload: OpenShiftPayload) => requestJson<DeskContext>('/api/v1/receptionist/desk/open-shift/', { method: 'POST', body: payload }),
  closeDeskShift: (payload: CloseShiftPayload) => requestJson('/api/v1/receptionist/desk/close-shift/', { method: 'POST', body: payload }),
  createQueueItem: (payload: QueueCreatePayload) => requestJson<DeskQueueItem>('/api/v1/receptionist/desk/queue/', { method: 'POST', body: payload }),
  startQueueItem: (id: number) => requestJson<DeskQueueItem>(`/api/v1/receptionist/desk/queue/${id}/start/`, { method: 'POST', body: {} }),
  completeQueueItem: (id: number) => requestJson<DeskQueueItem>(`/api/v1/receptionist/desk/queue/${id}/done/`, { method: 'POST', body: {} }),
  cancelQueueItem: (id: number) => requestJson<DeskQueueItem>(`/api/v1/receptionist/desk/queue/${id}/cancel/`, { method: 'POST', body: {} }),
};
