import { requestJson } from '../httpClient';

export const managerFinanceApi = {
  summary: () => requestJson<any>('/api/v1/manager/finance/summary/'),
  invoices: (params = '') => requestJson<any>(`/api/v1/manager/finance/invoices/${params ? `?${params}` : ''}`),
  invoiceDetail: (id: number) => requestJson<any>(`/api/v1/manager/finance/invoices/${id}/`),
  payments: (params = '') => requestJson<any>(`/api/v1/manager/finance/payments/${params ? `?${params}` : ''}`),
  debts: (params = '') => requestJson<any>(`/api/v1/manager/finance/debts/${params ? `?${params}` : ''}`),
};
