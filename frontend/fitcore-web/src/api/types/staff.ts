export type StaffRole = 'MANAGER' | 'RECEPTIONIST' | 'PT';
export type StaffStatus = 'ACTIVE' | 'LOCKED' | 'INACTIVE' | 'ON_LEAVE';

export type StaffSummary = {
  total_staff: number;
  receptionists: number;
  pts: number;
  managers: number;
  locked_accounts: number;
  on_shift_today: number;
  accounts_need_attention: number;
};

export type StaffListItem = {
  id: number;
  staff_code: string;
  full_name: string;
  role: StaffRole;
  role_label: string;
  title: string;
  phone: string | null;
  email: string;
  branch_name: string;
  status: StaffStatus;
  status_label: string;
  last_login: string | null;
  today_shift_label: string | null;
  is_on_shift_now: boolean;
};

export type StaffListResponse = { count: number; page: number; page_size: number; results: StaffListItem[] };

export type StaffDetail = {
  id: number;
  staff_code: string;
  full_name: string;
  role: StaffRole;
  role_label: string;
  title: string;
  phone: string | null;
  email: string;
  branch_name: string;
  status: StaffStatus;
  status_label: string;
  hire_date: string | null;
  basic_info: Record<string, unknown>;
  account: { username: string; email: string; is_active: boolean; is_locked: boolean; last_login: string | null; login_note: string };
  permissions: { code: string; label: string; enabled: boolean }[];
  today_work: { shift_label: string | null; is_on_shift_now: boolean };
  receptionist_context: Record<string, unknown>;
  pt_context: Record<string, unknown>;
  care_context: { assigned_tickets: number; open_tickets: number; overdue_tickets: number; successful_tickets: number };
  recent_audit_logs: { action: string; note: string; created_at: string }[];
};
