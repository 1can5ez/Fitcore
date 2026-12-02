import { requestJson } from '../httpClient';

export type PTMetricItem = {
  id: number;
  memberName: string;
  memberCode: string;
  measuredAt?: string;
  date?: string;
  weight?: number | null;
  height?: number | null;
  bmi?: number | null;
  bodyFat?: number | null;
  waist?: number | null;
  chest?: number | null;
  hip?: number | null;
  note?: string;
};

export type PTWorkoutPlanItem = {
  id: number;
  memberName: string;
  memberCode: string;
  title: string;
  name?: string;
  goal: string;
  startDate?: string | null;
  endDate?: string | null;
  status: string;
  statusLabel?: string;
  note?: string;
  planText?: string;
  previewText?: string;
  planType?: string;
  exerciseCount?: number;
  exercises?: Array<{ id: number; dayIndex: number; exerciseName: string; sets: number; reps: string; weight: string; restSeconds: number; note?: string }>;
};

export type PTCareTicket = {
  id: number;
  memberName: string;
  memberCode: string;
  reason: string;
  status: string;
  statusLabel?: string;
  riskLevel?: string;
  dueDate?: string | null;
  note: string;
};

export type PTOverview = {
  profile: {
    id: number;
    fullName: string;
    code: string;
    status: string;
    statusLabel?: string;
    title: string;
    branchName: string;
    phone: string;
    email: string;
  };
  kpi: {
    todaySessions: number;
    assignedMembers: number;
    weekSessions: number;
    plansNeedUpdate: number;
    metricsUpdated: number;
    careTicketsPending: number;
  };
  todaySchedule: PTScheduleItem[];
  assignedMembers: PTStudent[];
  plansNeedUpdate: Array<{ memberId: number; memberName: string; planName: string; reason: string }>;
  recentBodyMetrics: Array<{ id: number; date: string; memberName: string; memberCode: string; weight?: number | null; bodyFat?: number | null; bmi?: number | null }>;
  careTickets: PTCareTicket[];
};

export type PTScheduleItem = {
  id: string;
  rawId?: number;
  date?: string | null;
  dateLabel?: string;
  time: string;
  startLabel?: string;
  endLabel?: string;
  type: 'PT' | 'GROUP' | 'GROUP_CLASS' | string;
  typeLabel?: string;
  title?: string;
  memberName?: string;
  memberCode?: string;
  memberPhone?: string;
  memberOrClass?: string;
  room: string;
  status: string;
  statusLabel?: string;
  bookingId?: string;
  startTime: string;
  endTime: string;
  enrolledCount?: number | null;
  capacity?: number | null;
  note?: string;
  canRecord?: boolean;
};

export type PTStudent = {
  id: number;
  fullName?: string;
  name?: string;
  memberCode?: string;
  code?: string;
  phone: string;
  email?: string;
  package?: string;
  packageStatus?: string;
  packageStatusLabel?: string;
  packageEndDate?: string | null;
  debtAmount?: number;
  ptSessionsLeft: number;
  groupClassesLeft?: number;
  lastCheckin?: string | null;
  goal: string;
  healthNote?: string;
  alert?: string | null;
  alertTone?: string;
  upcomingPt?: null | { date: string; time: string; room: string; status?: string; statusLabel?: string };
  bodyMetrics?: null | { date: string; weight?: number | null; bodyFat?: number | null; bmi?: number | null; note?: string };
  workoutPlan?: null | { id: number; name: string; title?: string; goal: string; status: string; statusLabel?: string; exerciseCount?: number; note?: string; startDate?: string | null; endDate?: string | null };
  recentNote?: string;
};

export const ptPortalApi = {
  overview: () => requestJson<PTOverview>('/api/v1/pt/overview/'),
  schedule: (date?: string) => requestJson<{ date: string; items: PTScheduleItem[] }>(`/api/v1/pt/schedule/${date ? `?date=${date}` : ''}`),
  recordSchedule: (itemId: string, payload: { action: 'COMPLETE' | 'NO_SHOW'; note?: string }) => requestJson<PTScheduleItem>(`/api/v1/pt/schedule/${itemId}/record/`, { method: 'POST', body: payload }),
  students: () => requestJson<{ items: PTStudent[] }>('/api/v1/pt/students/'),
  studentDetail: (memberCode: string) => requestJson<{ member: PTStudent; metrics: PTMetricItem[]; workoutPlan: PTWorkoutPlanItem | null }>(`/api/v1/pt/students/${memberCode}/`),
  bodyMetrics: () => requestJson<{ items: PTMetricItem[] }>('/api/v1/pt/body-metrics/'),
  createBodyMetric: (memberCode: string, payload: Record<string, unknown>) => requestJson<PTMetricItem>(`/api/v1/pt/students/${memberCode}/body-metrics/`, { method: 'POST', body: payload }),
  workoutPlans: () => requestJson<{ items: PTWorkoutPlanItem[] }>('/api/v1/pt/workout-plans/'),
  createWorkoutPlan: (memberCode: string, payload: Record<string, unknown>) => requestJson<PTWorkoutPlanItem>(`/api/v1/pt/students/${memberCode}/workout-plans/`, { method: 'POST', body: payload }),
  deleteWorkoutPlan: (planId: number) => requestJson<{ ok: boolean }>(`/api/v1/pt/workout-plans/${planId}/`, { method: 'DELETE' }),
  careTickets: () => requestJson<{ items: PTCareTicket[] }>('/api/v1/pt/care-tickets/'),
};
