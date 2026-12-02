import { requestJson } from '../httpClient';

export type MemberPortalEntitlement = {
  id: number;
  type: string;
  label: string;
  description: string;
  used: number | null;
  total: number | null;
  remaining?: number | null;
  daysRemaining?: number | null;
  unit: string;
  status: string;
  effectiveDate?: string | null;
  expiryDate?: string | null;
  tone?: string;
};

export type MemberPortalPackage = {
  id: number;
  planName: string;
  planCode?: string | null;
  planKind?: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  freezeStartDate?: string | null;
  totalFrozenDays?: number;
};

export type MemberUsageLedgerItem = {
  id: number;
  entitlementType: string;
  entitlementLabel: string;
  action: string;
  delta: number;
  balanceBefore?: number | null;
  balanceAfter?: number | null;
  reason?: string | null;
  createdAt: string;
};

export type MemberInvoice = {
  id: string;
  description: string;
  amount: number;
  paidAmount: number;
  balanceAmount: number;
  status: string;
  date: string | null;
};

export type MemberScheduleItem = {
  id: string;
  type: 'PT' | 'GROUP';
  title: string;
  trainer: string;
  date: string | null;
  time: string;
  room: string;
  status: string;
  startTime: string | null;
  endTime: string | null;
};

export type MemberProfile = {
  id: number;
  fullName: string;
  memberCode: string;
  phone: string;
  email: string;
  gender: string;
  genderLabel: string;
  birthday: string | null;
  address: string;
  trainingGoal: string;
  healthNote: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  source: string;
  sourceLabel: string;
  status: string;
  assignedPt: string;
  createdAt?: string | null;
};

export type MemberFeedback = {
  id: number;
  title: string;
  message: string;
  category: string;
  categoryLabel: string;
  priority: string;
  priorityLabel: string;
  status: string;
  statusLabel: string;
  response: string;
  createdAt: string;
  updatedAt: string;
  respondedAt?: string | null;
  closedAt?: string | null;
  member: { id: number; fullName: string; memberCode: string; phone: string };
  assignedTo?: string;
  respondedBy?: string;
  logs?: Array<{ id: number; action: string; actionLabel: string; oldStatus?: string; newStatus?: string; oldStatusLabel?: string; newStatusLabel?: string; note: string; actor: string; createdAt: string }>;
};

export type MemberWorkoutPlan = {
  id: number;
  title: string;
  goal: string;
  trainer: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  statusLabel: string;
  note: string;
  planText: string;
  exerciseCount: number;
  updatedAt: string;
  exercises: Array<{ id: number; dayIndex: number; exerciseName: string; sets: number; reps: string; weight: string; restSeconds: number; note: string }>;
};

export type MemberPortalHome = {
  profile: {
    id: number;
    fullName: string;
    memberCode: string;
    phone: string;
    email: string;
    status: string;
    avatarInitials: string;
    assignedPt: string;
    goal: string;
  };
  currentPackage: null | {
    id: number;
    name: string;
    code: string;
    plan_kind: string;
    startDate: string | null;
    endDate: string | null;
    daysRemaining: number;
    status: string;
    freezeStartDate?: string | null;
    totalFrozenDays?: number;
  };
  entitlements: MemberPortalEntitlement[];
  upcomingSchedule: MemberScheduleItem[];
  recentCheckins: Array<{ id: number; date: string | null; time: string; status: string; rejectReason?: string | null }>;
  bodyMetrics: null | { updatedAt: string; weight?: number | null; bodyFat?: number | null; bmi?: number | null; waist?: number | null };
  workoutPlan: null | { id: number; name: string; goal: string; updatedAt: string; startDate: string | null; endDate?: string | null; status: string };
  recentInvoices: MemberInvoice[];
  hasDebt: boolean;
  debtAmount: number;
};


export type MemberCheckinItem = {
  id: number;
  date: string | null;
  time: string;
  checkedAt: string;
  status: string;
  statusLabel: string;
  rejectReason?: string | null;
  rejectReasonLabel?: string | null;
  note?: string | null;
  inputValue?: string;
  checkedBy?: string;
  shift?: string;
};

export type MemberCheckinHistory = {
  summary: { total: number; valid: number; rejected: number; thisMonth: number; latestAt?: string | null; filtered: number };
  items: MemberCheckinItem[];
  pagination: { page: number; pageSize: number; total: number; hasNext: boolean; hasPrevious: boolean };
};

export type MemberCheckinQuery = {
  status?: string;
  from?: string;
  to?: string;
  page?: number;
  page_size?: number;
};

const queryString = (query: Record<string, string | number | undefined> = {}) => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  const text = params.toString();
  return text ? `?${text}` : '';
};

export type MemberFeedbackPayload = {
  title: string;
  message: string;
  category: string;
  priority: string;
};

export type MemberProfilePayload = Partial<Pick<MemberProfile, 'fullName' | 'phone' | 'email' | 'gender' | 'birthday' | 'address' | 'trainingGoal' | 'healthNote' | 'emergencyContactName' | 'emergencyContactPhone'>>;

export const memberPortalApi = {
  home: () => requestJson<MemberPortalHome>('/api/v1/member/home/'),
  me: () => requestJson<{ member: MemberPortalHome['profile'] }>('/api/v1/member/me/'),
  profile: () => requestJson<{ profile: MemberProfile }>('/api/v1/member/profile/'),
  updateProfile: (body: MemberProfilePayload) => requestJson<{ profile: MemberProfile }>('/api/v1/member/profile/', { method: 'PATCH', body }),
  changePassword: (body: { currentPassword: string; newPassword: string; confirmPassword: string }) => requestJson<{ detail: string }>('/api/v1/member/change-password/', { method: 'POST', body }),
  packages: () => requestJson<{ items: MemberPortalPackage[] }>('/api/v1/member/packages/'),
  entitlements: () => requestJson<{ items: MemberPortalEntitlement[] }>('/api/v1/member/entitlements/'),
  usageLedger: () => requestJson<{ items: MemberUsageLedgerItem[] }>('/api/v1/member/usage-ledger/'),
  payments: () => requestJson<{ items: MemberInvoice[] }>('/api/v1/member/payments/'),
  schedule: () => requestJson<{ items: MemberScheduleItem[] }>('/api/v1/member/schedule/'),
  checkins: (query?: MemberCheckinQuery) => requestJson<MemberCheckinHistory>(`/api/v1/member/checkins/${queryString(query)}`),
  workoutPlans: () => requestJson<{ summary: { total: number; active: number; completed: number; exerciseCount: number }; items: MemberWorkoutPlan[] }>('/api/v1/member/workout-plans/'),
  feedback: () => requestJson<{ items: MemberFeedback[] }>('/api/v1/member/feedback/'),
  createFeedback: (body: MemberFeedbackPayload) => requestJson<MemberFeedback>('/api/v1/member/feedback/', { method: 'POST', body }),
  qrToken: () => requestJson<{ token: string; checkinPayload?: string; issuedAt?: string; expiresAt: string; expiresInSeconds: number; tokenType?: string }>('/api/v1/member/qr-token/', { method: 'POST' }),
};
