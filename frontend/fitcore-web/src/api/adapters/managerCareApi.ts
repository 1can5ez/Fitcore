import { requestJson } from '../httpClient';
import type { CareActivityLog, CareReasonStat, CareSummary, CareTicketDetail, CareTicketListItem, CareTicketListResponse, RetentionStats, ScanRiskResponse } from '../types/care';

const withParams = (path: string, params: Record<string, string | undefined> = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value) search.set(key, value); });
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
};

export const fetchCareSummary = () => requestJson<CareSummary>('/api/v1/manager/care/summary/');
export const fetchCareTickets = (params: Record<string, string | undefined>) => requestJson<CareTicketListResponse>(withParams('/api/v1/manager/care/tickets/', params));
export const fetchCareTicketDetail = (id: number | string) => requestJson<CareTicketDetail>(`/api/v1/manager/care/tickets/${id}/`);
export const createCareTicket = (payload: Record<string, unknown>) => requestJson<CareTicketListItem>('/api/v1/manager/care/tickets/', { method: 'POST', body: payload });
export const updateCareTicket = (id: number | string, payload: Record<string, unknown>) => requestJson<CareTicketListItem>(`/api/v1/manager/care/tickets/${id}/`, { method: 'PATCH', body: payload });
export const contactCareTicket = (id: number | string, payload: Record<string, unknown>) => requestJson<CareTicketDetail>(`/api/v1/manager/care/tickets/${id}/contact/`, { method: 'POST', body: payload });
export const assignCareTicket = (id: number | string, payload: Record<string, unknown>) => requestJson<CareTicketListItem>(`/api/v1/manager/care/tickets/${id}/assign/`, { method: 'POST', body: payload });
export const closeCareTicketSuccess = (id: number | string, payload: Record<string, unknown>) => requestJson<CareTicketDetail>(`/api/v1/manager/care/tickets/${id}/close-success/`, { method: 'POST', body: payload });
export const closeCareTicketFailed = (id: number | string, payload: Record<string, unknown>) => requestJson<CareTicketDetail>(`/api/v1/manager/care/tickets/${id}/close-failed/`, { method: 'POST', body: payload });
export const scanCareRisk = () => requestJson<ScanRiskResponse>('/api/v1/manager/care/scan-risk/', { method: 'POST' });
export const fetchRiskMembers = (params: Record<string, string | undefined>) => requestJson(withParams('/api/v1/manager/care/risk-members/', params));
export const fetchCareReasonStats = () => requestJson<{ results: CareReasonStat[] }>('/api/v1/manager/care/reason-stats/');
export const fetchRetentionStats = () => requestJson<RetentionStats>('/api/v1/manager/care/retention-stats/');
export const fetchCareActivityLogs = () => requestJson<{ results: CareActivityLog[] }>('/api/v1/manager/care/activity-logs/');

export const fetchManagerCareSummary = fetchCareSummary;
export const fetchManagerCareTickets = fetchCareTickets;
export const fetchManagerCareTicketDetail = fetchCareTicketDetail;
export const createManagerCareTicket = createCareTicket;
export const updateManagerCareTicket = updateCareTicket;
export const contactManagerCareTicket = contactCareTicket;
