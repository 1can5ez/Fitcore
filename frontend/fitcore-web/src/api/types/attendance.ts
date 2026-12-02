export type ManagerAttendanceSummary = {
  checkins_today: number;
  checkins_month: number;
  valid_today: number;
  rejected_today: number;
  success_rate_today: number;
  peak_hour_label: string | null;
  duplicate_checkins_today: number | null;
  rejections_by_reason: { reason: string; reason_label: string; count: number }[];
  hourly_distribution: { hour_range: string; count: number }[];
  attention_members_count: number;
};
