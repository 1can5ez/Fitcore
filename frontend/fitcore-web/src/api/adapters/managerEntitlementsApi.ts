import { requestJson } from '../httpClient';

const withQuery = (path: string, params?: Record<string, string>) => {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    if (v !== '') qs.set(k, v);
  });
  return qs.toString() ? `${path}?${qs.toString()}` : path;
};

export const fetchEntitlementSummary = () => requestJson('/api/v1/manager/entitlements/summary/');
export const fetchEntitlements = (params?: Record<string, string>) => requestJson(withQuery('/api/v1/manager/entitlements/', params));
export const fetchEntitlementDetail = (id: number | string) => requestJson(`/api/v1/manager/entitlements/${id}/`);
export const fetchEntitlementLedger = (id: number | string) => requestJson(`/api/v1/manager/entitlements/${id}/ledger/`);
export const fetchAllEntitlementLedger = (params?: Record<string, string>) => requestJson(withQuery('/api/v1/manager/entitlements/ledger/', params));
export const grantEntitlement = (id: number | string, payload: { qty: number; reason: string; reference_type?: string; reference_id?: string }) => requestJson(`/api/v1/manager/entitlements/${id}/grant/`, { method: 'POST', body: payload });
export const adjustEntitlement = (id: number | string, payload: { delta: number; reason: string; reference_type?: string; reference_id?: string }) => requestJson(`/api/v1/manager/entitlements/${id}/adjust/`, { method: 'POST', body: payload });
