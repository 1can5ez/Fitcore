export type ScheduleKind = 'PT_SESSION' | 'GROUP_CLASS';

export type ScheduleSummary = {
  today_events: number;
  pt_sessions_today: number;
  group_classes_today: number;
  pending_confirmations: number;
  busy_trainers: number;
  trainer_total: number;
  average_fill_rate: number;
  waitlist_count: number;
  pending_checkins: number;
  no_shows_today: number;
};

export type ScheduleEvent = {
  id: string;
  kind: ScheduleKind;
  title: string;
  code?: string;
  start_time: string;
  end_time: string;
  status: string;
  status_label: string;
  member_name?: string | null;
  member_code?: string | null;
  trainer_name?: string | null;
  instructor_name?: string | null;
  room?: string | null;
  resource_type?: 'TRAINER' | 'ROOM' | string | null;
  resource_id?: number | string | null;
  resource_label?: string | null;
  capacity?: number | null;
  booked_count?: number | null;
  waitlist_count?: number | null;
  fill_rate?: number | null;
  class_name?: string | null;
  entitlement_remaining?: number | null;
  note?: string | null;
  checked_in_at?: string | null;
  attendees?: { id: number | string; member_name: string; member_code: string; phone?: string; status: string }[];
};

export type ScheduleActivityLog = { id: number; time: string; action: string; action_label: string; target_type: string; target_id: string; note: string; actor: string };
export type ScheduleTrainer = { id: number; name: string; status: string };
export type ScheduleMember = { id: number; member_code: string; full_name: string; phone: string; current_package_name?: string };
export type WaitlistItem = { id: number; member_name: string; member_code: string; class_name: string; session_code: string; position: number; room: string; start_time: string; status: string };
export type GroupClassItem = { id: number; name: string; description: string; level: string; level_label: string; default_capacity: number; duration_minutes: number; status: string };

export type PTBookingPayload = { member_id: number; trainer_id: number; start_time: string; end_time: string; room?: string; note?: string };
export type GroupClassPayload = { name: string; level: string; default_capacity: number; duration_minutes: number; description?: string };
export type ClassSessionPayload = { group_class_id: number; instructor_id: number; start_time: string; end_time: string; room?: string; capacity: number; note?: string };
export type ClassBookingPayload = { session_id: number; member_id: number };
export type CancelPayload = { reason: string };

export type BookingEntitlementSummary = { total: number; used: number; remaining: number; unit: string; expiry_date?: string | null };
export type ScheduleMemberSearchItem = ScheduleMember & {
  email?: string;
  status: string;
  current_package_end_date?: string | null;
  debt_amount: number;
  has_debt: boolean;
  assigned_pt?: { id: number; name: string } | null;
  entitlements: {
    PT_SESSION: BookingEntitlementSummary;
    GROUP_CLASS: BookingEntitlementSummary;
  };
  warnings?: string[];
};
export type ScheduleTrainerSearchItem = ScheduleTrainer & { title?: string; branch_name?: string; busy?: boolean };
export type PTAvailableSlot = { start_time: string; end_time: string; label: string; available: boolean; reason?: string };
export type ClassSessionOption = {
  id: number;
  session_code: string;
  group_class_id: number;
  class_name: string;
  instructor: { id: number; name: string };
  start_time: string;
  end_time: string;
  room: string;
  capacity: number;
  booked_count: number;
  waitlist_count: number;
  fill_rate: number;
  status: string;
  status_label: string;
  is_full: boolean;
  available_slots: number;
};
