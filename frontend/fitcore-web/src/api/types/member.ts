export interface ReceptionistMemberRow {
  id: number;
  member_code: string;
  full_name: string;
  phone: string;
  email: string;
  gender: string;
  birthday: string | null;
  address: string;
  status: string;
  status_label: string;
  current_package_name: string;
  membership_paid_until: string | null;
  calculated_debt: number;
  latest_checkin_label: string;
  entitlement_summary: Array<{ display_label: string; remaining_qty: number; total_qty: number; unit: string; expiry_date: string | null }>;
}

export interface Member360Detail {
  basic_info: { member_code: string; full_name: string; phone: string; email: string; gender: string; birthday: string | null; address: string; note: string; status: string; status_label: string };
  current_package: null | { name: string; start_date: string; end_date: string };
  membership_paid_until: string | null;
  entitlements: Array<{ display_label: string; remaining_qty: number; total_qty: number; unit: string; expiry_date: string | null }>;
  outstanding_invoices: Array<{ invoice_id: number; invoice_code: string; remaining_amount: number; status_label: string }>;
  recent_invoices: Array<{ id: number; total_amount: number; paid_amount: number; status_label: string; created_at: string }>;
  recent_checkins: Array<{ check_in_time: string; result_label: string }>;
  recent_bookings: Array<{ booking_code: string; title: string; scheduled_start: string; status_label: string }>;
  freezable_packages?: Array<{ id: number; package_name: string; start_date: string; end_date: string; paid_until: string; status: string; status_label: string }>;
  calculated_debt: number;
  quick_action_flags: { can_sell_package: boolean; can_pay_debt: boolean; can_book_pt: boolean; can_checkin: boolean };
}

export interface PayDebtPayload { amount: number; payment_method: 'CASH' | 'TRANSFER' | 'CARD'; note?: string }
export interface PayDebtResponse { message: string; member_code: string; paid_amount: number; remaining_debt: number; payments: Array<{ payment_id: number; invoice_id: number; invoice_code: string; allocated_amount: number }> }
