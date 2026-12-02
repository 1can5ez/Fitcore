export type ReceptionistMemberFilters = {
  q?: string;
  status?: string;
  package_status?: string;
  debt_status?: string;
  pt_id?: string;
  page?: number;
  page_size?: number;
};

export type ReceptionistMemberRow = {
  id: number;
  member_code: string;
  full_name: string;
  phone: string;
  email: string;
  gender: string;
  birthday?: string | null;
  date_of_birth?: string | null;
  address: string;
  status: string;
  status_label: string;
  current_package_name: string;
  package_end_date?: string | null;
  membership_paid_until?: string | null;
  package_status_label: string;
  debt_amount: number;
  calculated_debt?: number;
  last_checkin_at?: string | null;
  latest_checkin_label?: string;
  attention_tag?: string | null;
  remaining_days?: number | null;
};

export type PaginatedReceptionistMembers = {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: ReceptionistMemberRow[];
};

export type ReceptionistMemberPayload = {
  full_name: string;
  phone: string;
  email?: string;
  gender?: string;
  date_of_birth?: string | null;
  birthday?: string | null;
  address?: string;
  note?: string;
  training_goal?: string;
  health_note?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  source?: string;
};

export type EntitlementSummary = {
  type?: string;
  label?: string;
  display_label?: string;
  remaining?: number;
  remaining_qty?: number;
  used?: number;
  used_qty?: number;
  total?: number;
  total_qty?: number;
  unit: string;
  expiry_date: string | null;
  status_label: string;
};

export type MemberAuditLogRow = {
  id: number;
  action: string;
  action_label: string;
  actor_name: string;
  note?: string | null;
  created_at: string;
};

export type ReceptionistFreezePackage = {
  id: number;
  package_name: string;
  start_date: string;
  end_date: string;
  paid_until?: string;
  status: string;
  status_label?: string;
};

export type ReceptionistFreezeRequestRow = {
  id: number;
  member_package_id?: number | null;
  package_name?: string;
  start_date: string;
  end_date: string;
  reason: string;
  note?: string;
  status?: string;
  status_label: string;
};

export type ReceptionistFreezeState = {
  is_frozen?: boolean;
  active_freeze?: ReceptionistFreezeRequestRow | null;
  pending_freeze_request?: ReceptionistFreezeRequestRow | null;
  pending_requests?: ReceptionistFreezeRequestRow[];
  pending_end_requests?: Array<{ id: number; freeze_request_id: number; requested_end_date: string; note?: string; status_label: string }>;
  history?: ReceptionistFreezeRequestRow[];
  freezable_packages?: ReceptionistFreezePackage[];
  can_request_freeze?: boolean;
  freeze_block_reason?: string | null;
};

export type ReceptionistDebtInvoice = {
  id?: number;
  invoice_id: number;
  invoice_code: string;
  total_amount?: number;
  paid_amount?: number;
  debt_amount?: number;
  remaining_amount: number;
  status?: string;
  status_label: string;
  created_at?: string;
};

export type CreateFreezeRequestPayload = {
  member_package_id?: number;
  start_date: string;
  end_date: string;
  reason: string;
  note?: string;
};

export type PayMemberDebtPayload = {
  invoice_id?: number;
  amount: number;
  payment_method: 'CASH' | 'TRANSFER' | 'CARD';
  note?: string;
};

export type ReceptionistMemberDetail = {
  basic_info: ReceptionistMemberPayload & {
    member_code: string;
    status: string;
    status_label: string;
    created_at?: string | null;
    updated_at?: string | null;
  };
  current_package: null | { name: string; start_date: string; end_date: string; status_label: string; pt_name?: string; remaining_days?: number };
  entitlements_summary?: EntitlementSummary[];
  entitlements?: EntitlementSummary[];
  debt: { amount: number; debt_amount?: number; status_label: string; unpaid_invoices?: ReceptionistDebtInvoice[]; can_pay_debt?: boolean; payment_block_reason?: string | null };
  calculated_debt?: number;
  outstanding_invoices?: ReceptionistDebtInvoice[];
  recent_invoices: Array<{ id: number; invoice_code?: string; total_amount: number; paid_amount: number; remaining_amount?: number; status_label: string; created_at: string }>;
  recent_checkins: Array<{ check_in_time?: string; checked_at?: string; result_label: string; reason_label?: string }>;
  recent_bookings: Array<{ booking_code: string; title: string; scheduled_start: string; status_label: string }>;
  freeze?: ReceptionistFreezeState;
  care?: { open_ticket?: { ticket_code: string; status_label: string; risk_level: string; reason: string } | null };
  audit_logs: MemberAuditLogRow[];
  quick_action_flags?: { can_sell_package: boolean; can_pay_debt: boolean; payment_block_reason?: string | null; can_request_freeze?: boolean; freeze_block_reason?: string | null; can_book_pt: boolean; can_checkin: boolean };
};
