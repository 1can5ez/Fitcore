import { requestJson } from '../httpClient';
import type { ManagerAttendanceSummary } from '../types/attendance';

export const fetchManagerAttendanceSummary = (params?: Record<string, string>) => requestJson<ManagerAttendanceSummary>(`/api/v1/manager/attendance/summary/${params ? `?${new URLSearchParams(params).toString()}` : ''}`);
export const fetchManagerAttendanceLogs = (params: Record<string, string>) => requestJson(`/api/v1/manager/attendance/logs/?${new URLSearchParams(params).toString()}`);
export const fetchManagerAttendanceLogDetail = (id: number | string) => requestJson(`/api/v1/manager/attendance/logs/${id}/`);
export const fetchManagerAttendanceRejections = (params: Record<string, string>) => requestJson(`/api/v1/manager/attendance/rejections/?${new URLSearchParams(params).toString()}`);
export const fetchManagerAttendanceAttentionMembers = (params: Record<string, string>) => requestJson(`/api/v1/manager/attendance/attention-members/?${new URLSearchParams(params).toString()}`);
