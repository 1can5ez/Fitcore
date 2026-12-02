import { requestJson } from '../httpClient';

export type ManagerPlanBenefit = { id?: number; entitlement_type: string; quantity: number; unit: string };
export type ManagerPlan = {
  id: number; name: string; code?: string | null; plan_kind: string; plan_kind_label?: string; price: number; duration_days: number; status: string;
  active_members_count: number; revenue_total?: number; benefits_count?: number;
};

export const managerPlansApi = {
  list: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return requestJson<{ items: ManagerPlan[] }>(`/api/v1/manager/plans/${qs ? `?${qs}` : ''}`);
  },
  detail: (id: number) => requestJson<{ id:number; name:string; plan_kind:string; plan_kind_label?:string; price:number; duration_days:number; status:string; description:string; active_members_count:number; benefits: ManagerPlanBenefit[] }>(`/api/v1/manager/plans/${id}/`),
  create: (payload: Record<string, unknown>) => requestJson<{ id:number }>('/api/v1/manager/plans/', { method: 'POST', body: payload }),
  update: (id: number, payload: Record<string, unknown>) => requestJson<{ detail:string }>(`/api/v1/manager/plans/${id}/`, { method: 'PATCH', body: payload }),
  archive: (id: number) => requestJson<{ detail:string }>(`/api/v1/manager/plans/${id}/archive/`, { method: 'POST' }),
};
