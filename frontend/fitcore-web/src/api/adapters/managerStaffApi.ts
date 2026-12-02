import { requestJson } from '../httpClient';
import type { StaffDetail, StaffListResponse, StaffSummary } from '../types/staff';

export const fetchManagerStaffSummary = () => requestJson<StaffSummary>('/api/v1/manager/staff/summary/');
export const fetchManagerStaffList = (params: Record<string, string>) => requestJson<StaffListResponse>(`/api/v1/manager/staff/?${new URLSearchParams(params).toString()}`);
export const fetchManagerStaffDetail = (id: number | string) => requestJson<StaffDetail>(`/api/v1/manager/staff/${id}/`);
export const createManagerStaff = (payload: Record<string, unknown>) => requestJson<{ id: number; staff_code: string }>('/api/v1/manager/staff/', { method: 'POST', body: payload });
export const updateManagerStaff = (id: number | string, payload: Record<string, unknown>) => requestJson<{ detail: string }>(`/api/v1/manager/staff/${id}/`, { method: 'PATCH', body: payload });
export const lockManagerStaff = (id: number | string, payload: Record<string, unknown>) => requestJson<{ detail: string }>(`/api/v1/manager/staff/${id}/lock/`, { method: 'POST', body: payload });
export const unlockManagerStaff = (id: number | string, payload: Record<string, unknown>) => requestJson<{ detail: string }>(`/api/v1/manager/staff/${id}/unlock/`, { method: 'POST', body: payload });
export const resetManagerStaffPassword = (id: number | string, payload: Record<string, unknown>) => requestJson<{ detail: string }>(`/api/v1/manager/staff/${id}/reset-password/`, { method: 'POST', body: payload });
export const fetchManagerStaffAttention = () => requestJson<Array<{ staff_code: string; full_name: string; reason: string; last_login: string | null }>>('/api/v1/manager/staff/attention/');
export const fetchManagerStaffAuditLogs = () => requestJson<{ results: Array<{ actor: string | null; target_staff: string; action: string; note: string; created_at: string }> }>('/api/v1/manager/staff/audit-logs/');
