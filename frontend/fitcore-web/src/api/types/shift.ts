export interface ShiftDto {
  id: number;
  code: string;
  name: string;
  opened_at: string;
  opening_cash_amount: string;
  status: string;
  status_label: string;
  opened_by_name?: string;
  scheduled_start_time?: string | null;
  scheduled_end_time?: string | null;
}

export interface CashPaymentDto {
  id: number;
  payment_code?: string;
  invoice_id: number;
  invoice_code?: string;
  member_code?: string;
  member_name?: string;
  amount: string;
  paid_at: string;
  method: string;
  status?: string;
  collected_by_name?: string;
}

export interface CurrentShiftResponse {
  shift: ShiftDto;
  expected_cash_amount: string;
  cash_payment_count: number;
  cash_payment_total?: string;
  cash_payments: CashPaymentDto[];
}

export interface ShiftCloseSummaryDto {
  id?: number;
  status?: string;
  status_label: string;
  expected_cash_amount: string;
  counted_cash_amount: string;
  variance_amount: string;
  variance_reason?: string;
  manager_note?: string;
  closed_by_name?: string;
  approved_by_name?: string;
  approved_at?: string | null;
}
