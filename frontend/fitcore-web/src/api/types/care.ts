export type CareRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type CareStatus = 'NEW' | 'IN_PROGRESS' | 'OVERDUE' | 'SUCCESSFUL' | 'FAILED' | 'CLOSED';
export type CareReason = 'CHURN_RISK' | 'LOW_ATTENDANCE' | 'NO_CHECKIN' | 'DEBT' | 'EXPIRING_PACKAGE' | 'EXPIRED_PACKAGE' | 'PACKAGE_EXPIRING' | 'PACKAGE_EXPIRED' | 'FREEZE' | 'REJECTED_CHECKIN' | 'ENTITLEMENT_WARNING' | 'ENTITLEMENT_EXHAUSTED' | 'OTHER';
export type CarePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type ContactMethod = 'CALL' | 'ZALO' | 'SMS' | 'IN_PERSON' | 'NOTE';

export type CareSummary = { high_risk_members: number; open_tickets: number; overdue_tickets: number; successful_tickets: number; success_rate: number; calls_due_today: number };

export type CareTicketListItem = {
  id: number;
  ticket_code: string;
  member_code: string;
  member_name: string;
  phone: string;
  risk_score: number;
  risk_level: CareRiskLevel;
  risk_level_label: string;
  reason: CareReason;
  reason_label: string;
  status: CareStatus;
  status_label: string;
  priority: CarePriority;
  priority_label: string;
  assigned_to: number | null;
  assigned_to_name: string | null;
  due_at: string | null;
  due_date?: string | null;
  last_contacted_at: string | null;
  latest_note: string;
  result_note: string;
  created_at: string;
};

export type CareTicketListResponse = { count: number; page: number; page_size: number; results: CareTicketListItem[] };

export type CareTicketDetail = CareTicketListItem & {
  member: { member_code: string; member_name: string; phone: string; email: string; status: string; current_package: null | { name: string; start_date: string; end_date: string; status: string }; debt_amount: number; last_checkin: string | null };
  risk_signals: Record<string, unknown>;
  debt_amount: number;
  last_checkin: string | null;
  attendance_context: { last_checkin: string | null; days_since_last_checkin: number | null; rejected_checkins_recent: Array<{ checked_at: string; reason_label: string }> };
  package_context: null | { name: string; start_date: string; end_date: string; status: string };
  entitlements: Array<{ type: string; remaining_qty: number; total_qty: number; unit: string; expiry_date: string; status: string }>;
  entitlement_warnings: string[];
  freeze: { active: boolean; start_date: string | null; end_date: string | null; pending: boolean };
  suggested_actions: string[];
  timeline_logs: Array<{ id: number; action: string; action_label: string; actor: string | null; old_status: string; new_status: string; contact_method: string | null; contact_method_label: string; note: string; created_at: string }>;
  allowed_actions: string[];
};

export type CareReasonStat = { reason: CareReason; reason_label: string; count: number; percentage: number };
export type RetentionStats = { successful: number; failed: number; tracking: number; success_rate: number };
export type CareActivityLog = { id: number; ticket_code: string; member_name: string; action: string; action_label?: string; actor: string | null; note: string; created_at: string };
export type ScanRiskResponse = { scanned_members: number; snapshots_created: number; high_risk_members: number; created_tickets: number; skipped_duplicates: number; message?: string };
