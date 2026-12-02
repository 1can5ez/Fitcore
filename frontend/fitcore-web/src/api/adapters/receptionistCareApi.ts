import { requestJson } from '../httpClient';
import type { CareActivityLog, CareTicketDetail, CareTicketListItem } from '../types/care';

const withParams = (path: string, params: Record<string, string | undefined> = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value) search.set(key, value); });
  const query = search.toString();
  return query ? `${path}?${query}` : path;
};

export type ReceptionistCareWorkspace = {
  summary: {
    open_tickets: number;
    due_today: number;
    renewal_soon: number;
    qr_support: number;
    done_today: number;
    debt_tickets: number;
  };
  tickets: CareTicketListItem[];
  due_today: CareTicketListItem[];
  debt_members: Array<{ member_code: string; member_name: string; phone: string; status: string; assigned_pt_name?: string; debt_amount: number }>;
  renewal_members: CareTicketListItem[];
  qr_members: CareTicketListItem[];
  recent_logs: CareActivityLog[];
};

export const fetchReceptionistCareWorkspace = () => requestJson<ReceptionistCareWorkspace>('/api/v1/receptionist/care/workspace/');
export const fetchReceptionistCareTickets = (params: Record<string, string | undefined>) => requestJson<{ results: CareTicketListItem[] }>(withParams('/api/v1/receptionist/care/tickets/', params));
export const fetchReceptionistCareTicketDetail = (id: number | string) => requestJson<CareTicketDetail>(`/api/v1/receptionist/care/tickets/${id}/`);
export const updateReceptionistCareProgress = (id: number | string, payload: Record<string, unknown>) => requestJson<CareTicketDetail>(`/api/v1/receptionist/care/tickets/${id}/progress/`, { method: 'PATCH', body: payload });
export const logReceptionistCareContact = (id: number | string, payload: Record<string, unknown>) => requestJson<CareTicketDetail>(`/api/v1/receptionist/care/tickets/${id}/log/`, { method: 'POST', body: payload });
export const closeReceptionistCareSuccess = (id: number | string, payload: Record<string, unknown>) => requestJson<CareTicketDetail>(`/api/v1/receptionist/care/tickets/${id}/success/`, { method: 'POST', body: payload });
export const closeReceptionistCareFail = (id: number | string, payload: Record<string, unknown>) => requestJson<CareTicketDetail>(`/api/v1/receptionist/care/tickets/${id}/fail/`, { method: 'POST', body: payload });
