import { requestJson } from '../httpClient';

export const fetchManagerMemberSummary = () => requestJson('/api/v1/manager/members/summary/');
export const fetchManagerMembers = (params: Record<string, string>) => requestJson(`/api/v1/manager/members/?${new URLSearchParams(params).toString()}`);
export const fetchManagerMemberDetail = (memberCode: string) => requestJson(`/api/v1/manager/members/${memberCode}/`);
export const createManagerMember = (payload: Record<string, unknown>) => requestJson('/api/v1/manager/members/', { method: 'POST', body: payload });
export const updateManagerMember = (memberCode: string, payload: Record<string, unknown>) => requestJson(`/api/v1/manager/members/${memberCode}/`, { method: 'PATCH', body: payload });
export const archiveManagerMember = (memberCode: string) => requestJson(`/api/v1/manager/members/${memberCode}/archive/`, { method: 'POST' });
