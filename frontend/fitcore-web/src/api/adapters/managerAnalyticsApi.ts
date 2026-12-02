import { requestJson } from '../httpClient';

export type ManagerDashboardData = {
  kpis: Record<string, number>;
  approval_items: Array<{ type: string; title: string; owner: string; amount: number; status: string; created_at?: string | null }>;
  attention_members: Array<{ member_name: string; member_code: string; phone: string; reason: string; risk_level: string; risk_score: number; status: string; assigned_to: string; due_at?: string | null }>;
  debt_members: Array<{ invoice_id: number; invoice_code: string; member_name: string; member_code: string; amount: number; due_date?: string | null; status: string }>;
  care_reason_breakdown: Array<{ reason: string; label: string; count: number }>;
  recent_activities: AuditLogRow[];
  schedule_today: { pt_bookings: number; class_sessions: number; class_bookings: number };
  module_status: Record<string, string>;
};

export type ManagerReportSummary = {
  period: string;
  date_from: string;
  date_to: string;
  kpis: Record<string, number>;
  revenue_series: Array<{ date: string; value: number }>;
  attendance_series: Array<{ date: string; valid: number; rejected: number }>;
  checkin_by_hour: Array<{ hour: string; count: number }>;
  plan_revenue: Array<{ kind: string; label: string; value: number }>;
  care_reason_breakdown: Array<{ reason: string; label: string; count: number }>;
  top_staff_revenue: Array<{ name: string; count: number; revenue: number }>;
  schedule_status: {
    pt: { total: number; completed: number; cancelled: number; no_show: number };
    classes: { sessions: number; bookings: number; average_fill_rate: number };
  };
};

export type AuditLogRow = {
  id: string;
  pk: number;
  timestamp: string | null;
  time_label: string;
  actor_name: string;
  actor_role: string;
  action: string;
  action_label: string;
  module: string;
  object_type: string;
  object_id: string;
  object_name: string;
  severity: 'INFO' | 'WARNING' | 'HIGH' | 'CRITICAL';
  result: string;
  object_type_label?: string;
  result_label?: string;
  actor_role_label?: string;
  client_summary?: string;
  before_data: Record<string, unknown>;
  after_data: Record<string, unknown>;
  metadata: Record<string, unknown>;
  change_summary?: Array<{ label: string; before: string; after: string }>;
  metadata_summary?: Array<{ label: string; value: string }>;
  before_summary?: Array<{ label: string; value: string }>;
  after_summary?: Array<{ label: string; value: string }>;
  note: string;
  ip: string;
};

export type ManagerAuditLogResponse = {
  summary: { total: number; today: number; filtered: number; high_or_critical: number };
  count: number;
  page: number;
  page_size: number;
  results: AuditLogRow[];
  module_stats: Array<{ module: string; count: number }>;
  severity_stats: Array<{ severity: string; count: number }>;
  action_stats: Array<{ action: string; label: string; count: number }>;
  filters: { actions: Array<{ value: string; label: string }>; modules?: Array<{ value: string; label: string }> };
};

const withQuery = (path: string, params?: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
};

export const managerAnalyticsApi = {
  dashboard: () => requestJson<ManagerDashboardData>('/api/v1/manager/dashboard/'),
  overview: () => requestJson<ManagerDashboardData>('/api/v1/manager/overview/'),
  reports: (params?: { period?: string }) => requestJson<ManagerReportSummary>(withQuery('/api/v1/manager/reports/summary/', params)),
  auditLogs: (params?: Record<string, string | number | undefined>) => requestJson<ManagerAuditLogResponse>(withQuery('/api/v1/manager/audit-logs/', params)),
};
