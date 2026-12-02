import { requestJson } from '../httpClient';
import type { SellMember, SellPackagePayload, SellPackageResponse, SellPlan } from '../types/sellPackage';

export const sellPackageApi = {
  getMembers: async (): Promise<SellMember[]> => (await requestJson<{ items: SellMember[] }>('/api/v1/receptionist/sell-package/members/')).items,
  getPlans: async (): Promise<SellPlan[]> => (await requestJson<{ items: SellPlan[] }>('/api/v1/receptionist/sell-package/plans/')).items,
  create: async (payload: SellPackagePayload): Promise<SellPackageResponse> => requestJson('/api/v1/receptionist/sell-package/', { method: 'POST', body: payload }),
};
