import { requestJson } from '../httpClient';
import type { CreateFreezeRequestPayload, MemberAuditLogRow, PaginatedReceptionistMembers, PayMemberDebtPayload, ReceptionistMemberDetail, ReceptionistMemberFilters, ReceptionistMemberPayload } from '../types/receptionistMember';

const withParams = (path: string, params?: ReceptionistMemberFilters) => {
  const sp = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') sp.set(key, String(value));
  });
  const qs = sp.toString();
  return `${path}${qs ? `?${qs}` : ''}`;
};

export const listReceptionistMembers = (filters?: ReceptionistMemberFilters) =>
  requestJson<PaginatedReceptionistMembers>(withParams('/api/v1/receptionist/members/', filters));

export const getReceptionistMemberDetail = (memberCode: string) =>
  requestJson<ReceptionistMemberDetail>(`/api/v1/receptionist/members/${memberCode}/`);

export const createReceptionistMember = (payload: ReceptionistMemberPayload) =>
  requestJson<{ member_code: string }>('/api/v1/receptionist/members/', { method: 'POST', body: payload });

export const updateReceptionistMember = (memberCode: string, payload: Partial<ReceptionistMemberPayload>) =>
  requestJson<{ detail: string }>(`/api/v1/receptionist/members/${memberCode}/`, { method: 'PATCH', body: payload });

export const archiveReceptionistMember = (memberCode: string, payload: { reason: string }) =>
  requestJson<{ detail: string }>(`/api/v1/receptionist/members/${memberCode}/archive/`, { method: 'POST', body: payload });

export const fetchReceptionistMemberAuditLogs = (memberCode: string) =>
  requestJson<{ items: MemberAuditLogRow[] }>(`/api/v1/receptionist/members/${memberCode}/audit-logs/`);


export const createFreezeRequest = (memberCode: string, payload: CreateFreezeRequestPayload) =>
  requestJson<{ id: number; status_label: string }>(`/api/v1/receptionist/members/${memberCode}/freeze-requests/`, { method: 'POST', body: payload });

export const createEarlyUnfreezeRequest = (memberCode: string, freezeId: number, payload: { requested_end_date: string; note?: string }) =>
  requestJson<{ id: number; status_label: string }>(`/api/v1/receptionist/members/${memberCode}/freeze-requests/${freezeId}/end-requests/`, { method: 'POST', body: payload });

export const payMemberDebt = (memberCode: string, payload: PayMemberDebtPayload) =>
  requestJson<{ message: string; remaining_debt: number }>(`/api/v1/receptionist/members/${memberCode}/pay-debt/`, { method: 'POST', body: payload });
