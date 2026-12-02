import { requestJson } from '../httpClient';
import type { ApiLoginRequest, ApiLoginResponse } from '../types/auth';

export const authApi = {
  staffLogin(payload: ApiLoginRequest) {
    return requestJson<ApiLoginResponse>('/api/v1/auth/staff-login/', { method: 'POST', body: payload });
  },
  memberLogin(payload: ApiLoginRequest) {
    return requestJson<ApiLoginResponse>('/api/v1/auth/member-login/', { method: 'POST', body: payload });
  },
  me(token: string) {
    return requestJson<ApiLoginResponse['user']>('/api/v1/auth/me/', { token });
  },
  logout(token: string) {
    return requestJson<{ detail: string }>('/api/v1/auth/logout/', { method: 'POST', token });
  },
};
