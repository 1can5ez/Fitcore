import { requestJson } from '../httpClient';
import type { InvoiceStatusFilter, ReceptionistInvoiceDetail, ReceptionistInvoiceListItem } from '../types/invoice';

export const invoiceApi = {
  list: async (params: { q?: string; status?: InvoiceStatusFilter }) => {
    const search = new URLSearchParams();
    if (params.q) search.set('q', params.q);
    if (params.status) search.set('status', params.status);
    const suffix = search.toString() ? `?${search.toString()}` : '';
    return (await requestJson<{ items: ReceptionistInvoiceListItem[] }>(`/api/v1/receptionist/invoices/${suffix}`)).items;
  },
  detail: (id: number) => requestJson<ReceptionistInvoiceDetail>(`/api/v1/receptionist/invoices/${id}/`),
};
