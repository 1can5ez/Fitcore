import { requestJson } from '../httpClient';

export type ManagerOverviewDto = {
  revenue_month: number;
  active_members: number;
  checkins_today: number;
  open_debt_amount: number;
  pending_shift_approvals: number;
  pending_refunds: number;
  care_tickets_pending: number;
  entitlement_alerts: number;
  recent_activities: Array<Record<string, unknown>>;
  module_status: Record<string, string>;
};

export const fetchManagerOverview = async () => requestJson<ManagerOverviewDto>('/api/v1/manager/overview/');
