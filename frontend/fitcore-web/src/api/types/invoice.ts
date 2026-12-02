export type InvoiceStatusFilter = 'PAID' | 'PARTIAL' | 'UNPAID' | '';

export type ReceptionistInvoiceListItem = {
  id: number; invoice_code: string; member_code: string; member_name: string; member_phone: string;
  total_amount: string; paid_amount: string; remaining_amount: string; status_label: string; created_at: string; latest_payment_method_label: string;
};

export type ReceptionistInvoiceDetail = {
  id: number; invoice_code: string; total_amount: string; paid_amount: string; remaining_amount: string; status_label: string; created_at: string;
  member: { id: number; member_code: string; full_name: string; phone: string };
  membership_paid_until?: string | null;
  payments: Array<{ id: number; amount: string; method_label: string; paid_at: string }>;
  items: Array<{ id:number; item_type_label:string; name:string; quantity:number; unit_price:string; line_total:string; action_label?: string }>;
};
