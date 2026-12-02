export type PendingApprovalItem = {
  id: number;
  shift_id: number;
  shift_code: string;
  shift_name: string;
  closed_at: string;
  opened_by_name: string;
  closed_by_name: string;
  expected_cash_amount: string;
  counted_cash_amount: string;
  variance_amount: string;
  variance_reason: string;
  status: string;
  status_label: string;
};

export type PendingApprovalListResponse = { items: PendingApprovalItem[] };

export type ShiftOverviewResponse = {
  open_shifts: number;
  pending_approvals: number;
  approved_closes: number;
  rejected_closes: number;
  balanced_closes: number;
  total_expected_cash: string;
  total_counted_cash: string;
  total_variance: string;
  cash_total_in_range: string;
  cash_today: string;
  cash_month: string;
};

export type ShiftHistoryItem = PendingApprovalItem & {
  opened_at: string;
  approved_by_name: string;
  manager_note: string;
  approved_at: string | null;
};

export type ShiftHistoryResponse = { count: number; page: number; page_size: number; items: ShiftHistoryItem[] };

export type ShiftApprovalDetailResponse = {
  shift: {
    id: number;
    code: string;
    name: string;
    status: string;
    status_label: string;
    opened_at: string;
    opened_by_name: string;
    opening_cash_amount?: string;
  };
  close_summary: {
    id: number;
    closed_at: string;
    expected_cash_amount: string;
    counted_cash_amount: string;
    variance_amount: string;
    variance_reason: string;
    status: string;
    status_label: string;
    manager_note: string;
    closed_by_name: string;
    approved_by_name: string;
    approved_at: string | null;
  };
  cash_payments: Array<{
    id: number;
    payment_code: string;
    invoice_id: number;
    invoice_code: string;
    member_code: string;
    member_name: string;
    amount: string;
    paid_at: string;
    method: string;
    status: string;
    collected_by_name: string;
  }>;
};
