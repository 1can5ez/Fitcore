import { requestJson } from '../httpClient';
import type { Member360Detail, PayDebtPayload, PayDebtResponse, ReceptionistMemberRow } from '../types/member';

export const memberApi = {
  listReceptionistMembers: async (params?: { q?: string; status?: string }): Promise<ReceptionistMemberRow[]> => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set('q', params.q);
    if (params?.status) sp.set('status', params.status);
    const qs = sp.toString();
    return (await requestJson<{ items: ReceptionistMemberRow[] }>(`/api/v1/receptionist/members/${qs ? `?${qs}` : ''}`)).items;
  },
  getReceptionistMember360: async (memberCode: string): Promise<Member360Detail> => requestJson<Member360Detail>(`/api/v1/receptionist/members/${memberCode}/`),
  createReceptionistMember: async (payload: Record<string, unknown>): Promise<{ member_code: string }> => requestJson('/api/v1/receptionist/members/', { method: 'POST', body: payload }),
  updateReceptionistMember: async (memberCode: string, payload: Record<string, unknown>): Promise<{ detail: string }> => requestJson(`/api/v1/receptionist/members/${memberCode}/`, { method: 'PATCH', body: payload }),
  archiveReceptionistMember: async (memberCode: string): Promise<{ detail: string }> => requestJson(`/api/v1/receptionist/members/${memberCode}/archive/`, { method: 'POST' }),
  payDebt: async (memberCode: string, payload: PayDebtPayload): Promise<PayDebtResponse> => requestJson<PayDebtResponse>(`/api/v1/receptionist/members/${memberCode}/pay-debt/`, { method: 'POST', body: payload }),
};

export type FreezeRequestPayload = { member_package_id?: number; start_date: string; end_date: string; reason: string; note?: string };
export const freezeApi = {
  createReceptionistFreezeRequest: (memberCode: string, payload: FreezeRequestPayload) => requestJson(`/api/v1/receptionist/members/${memberCode}/freeze-requests/`, { method: 'POST', body: payload }),
  listReceptionistFreezeRequests: (memberCode: string) => requestJson<{ items: any[] }>(`/api/v1/receptionist/members/${memberCode}/freeze-requests/`),
  listManagerPendingFreezeRequests: () => requestJson<{ items: any[] }>(`/api/v1/manager/freeze-requests/?status=PENDING`),
  approveManagerFreezeRequest: (id: number) => requestJson(`/api/v1/manager/freeze-requests/${id}/approve/`, { method: 'POST' }),
  rejectManagerFreezeRequest: (id: number, note: string) => requestJson(`/api/v1/manager/freeze-requests/${id}/reject/`, { method: 'POST', body: { note } }),
  createReceptionistFreezeEndRequest: (memberCode: string, freezeId: number, payload: { requested_end_date: string; note?: string }) => requestJson(`/api/v1/receptionist/members/${memberCode}/freeze-requests/${freezeId}/end-requests/`, { method: 'POST', body: payload }),
  listManagerPendingFreezeEndRequests: () => requestJson<{ items: any[] }>(`/api/v1/manager/freeze-end-requests/?status=PENDING`),
  approveManagerFreezeEndRequest: (id: number) => requestJson(`/api/v1/manager/freeze-end-requests/${id}/approve/`, { method: 'POST' }),
  rejectManagerFreezeEndRequest: (id: number, note: string) => requestJson(`/api/v1/manager/freeze-end-requests/${id}/reject/`, { method: 'POST', body: { note } }),
};
