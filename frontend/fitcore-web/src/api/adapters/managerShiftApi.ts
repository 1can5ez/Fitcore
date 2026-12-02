import { requestJson } from '../httpClient';
import type { PendingApprovalListResponse, ShiftApprovalDetailResponse, ShiftHistoryResponse, ShiftOverviewResponse } from '../types/managerShift';

const base = '/api/v1/manager/shifts';

const toQuery = (params?: Record<string, string | undefined>) => {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value) search.set(key, value);
  });
  const query = search.toString();
  return query ? `?${query}` : '';
};

export const managerShiftApi = {
  getOverview: (params?: { date_from?: string; date_to?: string }) => requestJson<ShiftOverviewResponse>(`${base}/overview/${toQuery(params)}`),
  getHistory: (params?: { q?: string; status?: string; date_from?: string; date_to?: string; page?: string; page_size?: string }) => requestJson<ShiftHistoryResponse>(`${base}/history/${toQuery(params)}`),
  getPendingApprovals: () => requestJson<PendingApprovalListResponse>(`${base}/pending-approvals/`),
  getApprovalDetail: (shiftId: number) => requestJson<ShiftApprovalDetailResponse>(`${base}/${shiftId}/approval-detail/`),
  approve: (closeId: number, manager_note: string) => requestJson<{ message: string }>(`${base}/${closeId}/approve/`, { method: 'POST', body: { manager_note } }),
  reject: (closeId: number, manager_note: string) => requestJson<{ message: string }>(`${base}/${closeId}/reject/`, { method: 'POST', body: { manager_note } }),
};
