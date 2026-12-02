import { requestJson } from '../httpClient';
import type { MemberFeedback } from './memberPortalApi';

export type ManagerFeedbackSummary = {
  total: number;
  open: number;
  new: number;
  inProgress: number;
  replied: number;
  closed: number;
  urgent: number;
};

export type ManagerFeedbackQuery = {
  q?: string;
  status?: string;
  category?: string;
  priority?: string;
};

const qs = (query: ManagerFeedbackQuery = {}) => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const text = params.toString();
  return text ? `?${text}` : '';
};

export const managerFeedbackApi = {
  list: (query?: ManagerFeedbackQuery) => requestJson<{ summary: ManagerFeedbackSummary; items: MemberFeedback[] }>(`/api/v1/manager/feedback/${qs(query)}`),
  detail: (id: number) => requestJson<MemberFeedback>(`/api/v1/manager/feedback/${id}/`),
  update: (id: number, body: { status?: string; priority?: string; response?: string; note?: string }) => requestJson<MemberFeedback>(`/api/v1/manager/feedback/${id}/`, { method: 'PATCH', body }),
};
