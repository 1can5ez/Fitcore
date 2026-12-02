export type DeskStaff = {
  staff_code: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  role_label: string;
  status: string;
  status_label: string;
  branch_name: string;
};

export type DeskShift = {
  id: number;
  shift_code: string;
  name: string;
  time_range: string;
  opened_at: string;
  opened_by_name: string;
  status: string;
  status_label: string;
  opening_cash: number;
  cash_sales: number;
  transfer_sales: number;
  card_sales: number;
  expected_cash: number;
  transaction_count: number;
  branch_name?: string;
};

export type DeskPermissions = {
  can_checkin: boolean;
  can_sell_package: boolean;
  can_create_member: boolean;
  can_create_booking: boolean;
  can_close_shift: boolean;
};

export type DeskContext = {
  staff: DeskStaff;
  current_shift: DeskShift | null;
  permissions: DeskPermissions;
};

export type DeskSummaryResponse = {
  checkins_today: number;
  checkins_success: number;
  checkins_rejected: number;
  shift_revenue: number;
  shift_transactions: number;
  current_shift_name: string;
  current_shift_time: string;
};

export type RecentCheckInRow = {
  id: number;
  time: string;
  member_name: string;
  member_code: string;
  result: 'VALID' | 'REJECTED';
  result_label: string;
  reason_label: string;
  handled_by: string;
  shift_code: string;
};

export type DeskAlert = {
  type: string;
  title: string;
  description: string;
  count: number;
  severity: 'INFO' | 'WARNING' | 'DANGER' | 'SUCCESS';
};

export type DeskQueueItem = {
  id: number;
  queue_code: string;
  member_name: string;
  member_code: string;
  request_type: string;
  request_type_label: string;
  status: string;
  status_label: string;
  created_at: string;
  waiting_minutes: number;
  note: string;
};

export type DeskTransaction = {
  id: number;
  invoice_code: string;
  member_name: string;
  type_label: string;
  payment_method_label: string;
  amount: number;
  receptionist_name: string;
  time: string;
  status_label: string;
};

export type DeskActivityLog = {
  id: number;
  time: string;
  action_label: string;
  severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'DANGER';
};

export type CheckInRequest = { input_value: string };

export type DeskEntitlementSummary = {
  type: string;
  label: string;
  remaining: number;
  total_qty?: number;
  used_qty?: number;
  unit: string;
  status_label?: string;
  breakdown_count?: number;
  expiry_date?: string | null;
};

export type DeskCheckinPreview = {
  member: { name: string; member_code: string; phone?: string; status_label: string } | null;
  current_package: { name: string; end_date: string; active_membership_count?: number; latest_membership_end_date?: string; package_display_label?: string } | null;
  entitlements: Array<{ type?: string; label: string; remaining: number; unit: string; expiry_date?: string | null }>;
  entitlements_summary?: DeskEntitlementSummary[];
  debt_amount: number;
  freeze_active: boolean;
  can_checkin: boolean;
  result: 'VALID' | 'REJECTED';
  result_label: string;
  reason_label?: string;
  message: string;
};

export type ConfirmCheckinResponse = {
  attendance_id: number;
  result: 'VALID' | 'REJECTED';
  result_label: string;
  reason_label: string;
  shift_code: string;
};

export type OpenShiftPayload = { name: string; opening_cash: number; scheduled_start_time?: string; scheduled_end_time?: string; note?: string };
export type CloseShiftPayload = { shift_id?: number; closing_cash: number; note?: string };
export type QueueCreatePayload = { member_code?: string; member_name?: string; request_type: string; note?: string };

export type ResultsResponse<T> = { results: T[] };
