// Mock data — PT: Training Plans & Body Metrics

// ─── Types ────────────────────────────────────────────────────────────────────

export type TrainingPlanStatus = 'ACTIVE' | 'NEEDS_UPDATE' | 'COMPLETED' | 'PAUSED';
export type TrainingGoal = 'MUSCLE' | 'FAT_LOSS' | 'YOGA' | 'RECOVERY';
export type WorkoutSessionStatus = 'PENDING' | 'DONE' | 'NEEDS_RECORD';
export type WorkoutDifficulty = 'LIGHT' | 'MEDIUM' | 'HARD';
export type BodyMetricTrend = 'MUSCLE_GAIN' | 'FAT_LOSS' | 'STABLE' | 'NEEDS_FOLLOW' | 'NOT_UPDATED';

export interface WeeklyWorkoutItem {
  session: number;
  name: string;
  exercises: string[];
  status: WorkoutSessionStatus;
  difficulty: WorkoutDifficulty;
  note: string;
}

export interface TrainingPlanRow {
  id: string;
  studentId: string;
  studentName: string;
  memberCode: string;
  goal: TrainingGoal;
  planName: string;
  currentWeek: number;
  totalWeeks: number;
  progressPct: number;
  status: TrainingPlanStatus;
  sessionsPerWeek: number;
  phase: number;
  packageName: string;
  ptSessionsLeft: number;
  lastCheckin: string;
  careStatus: string;
  planNote: string;
  weeklyWorkout: WeeklyWorkoutItem[];
}

export interface BodyMetricPrevious {
  weight: number;
  bodyFat: number;
  muscleMass: number;
  bmi: number;
}

export interface BodyMetricRow {
  studentId: string;
  studentName: string;
  memberCode: string;
  goal: TrainingGoal;
  weight: number;
  bodyFat: number;
  muscleMass: number;
  bmi: number;
  waist?: number;
  measuredAt: string;
  trend: BodyMetricTrend;
  packageName: string;
  planName: string;
  previous?: BodyMetricPrevious;
  ptNote: string;
}

export interface BodyMetricTrendItem {
  studentName: string;
  description: string;
  value: string;
  tone: 'green' | 'blue' | 'amber' | 'slate';
}

export interface PTTrainingTask {
  id: string;
  studentName: string;
  memberCode: string;
  type: 'PLAN_UPDATE' | 'METRICS' | 'PT_NEARLY_DONE' | 'LOW_PROGRESS';
  message: string;
  urgent: boolean;
}

// ─── Training Plan KPIs ────────────────────────────────────────────────────────

export const trainingPlanKpis = [
  { id: 'active',       label: 'Lộ trình đang chạy',      value: '5',  helper: 'Học viên đang tập',       tone: 'green'  as const },
  { id: 'needs_update', label: 'Cần cập nhật tuần này',   value: '2',  helper: 'Chưa cập nhật',            tone: 'amber'  as const },
  { id: 'phase_done',   label: 'Hoàn thành giai đoạn',    value: '1',  helper: 'Tuần này',                 tone: 'blue'   as const },
  { id: 'low_progress', label: 'Học viên ít tiến bộ',     value: '2',  helper: 'Cần chú ý',               tone: 'red'    as const },
  { id: 'sessions',     label: 'Buổi tập đã ghi nhận',    value: '18', helper: 'Tháng này',                tone: 'purple' as const },
];

// ─── Training Plan Rows ────────────────────────────────────────────────────────

export const trainingPlanRows: TrainingPlanRow[] = [
  {
    id: 'PLAN-001',
    studentId: 'STU-001',
    studentName: 'Nguyễn Văn An',
    memberCode: 'FC-000123',
    goal: 'MUSCLE',
    planName: 'Tăng cơ Giai đoạn 2',
    currentWeek: 6,
    totalWeeks: 12,
    progressPct: 50,
    status: 'ACTIVE',
    sessionsPerWeek: 4,
    phase: 2,
    packageName: 'Premium 12 Tháng',
    ptSessionsLeft: 4,
    lastCheckin: '14/05/2025',
    careStatus: 'Bình thường',
    planNote: 'Cần tăng tạ bài Bench Press lên 5kg tuần tới. Kỹ thuật đẹp.',
    weeklyWorkout: [
      { session: 1, name: 'Upper Body', exercises: ['Bench Press', 'Row', 'Shoulder Press'], status: 'DONE', difficulty: 'MEDIUM', note: 'Tăng tạ so với tuần trước.' },
      { session: 2, name: 'Lower Body', exercises: ['Squat', 'Deadlift nhẹ', 'Lunges'], status: 'DONE', difficulty: 'HARD', note: 'Squat form tốt.' },
      { session: 3, name: 'Cardio + Core', exercises: ['Treadmill', 'Plank', 'HIIT nhẹ'], status: 'NEEDS_RECORD', difficulty: 'MEDIUM', note: '' },
      { session: 4, name: 'Full Body', exercises: ['Compound + Mobility'], status: 'PENDING', difficulty: 'MEDIUM', note: '' },
    ],
  },
  {
    id: 'PLAN-002',
    studentId: 'STU-002',
    studentName: 'Trần Minh Khang',
    memberCode: 'FC-000124',
    goal: 'FAT_LOSS',
    planName: 'Giảm mỡ nền tảng',
    currentWeek: 4,
    totalWeeks: 8,
    progressPct: 50,
    status: 'NEEDS_UPDATE',
    sessionsPerWeek: 3,
    phase: 1,
    packageName: 'Pro 6 Tháng',
    ptSessionsLeft: 6,
    lastCheckin: '08/05/2025',
    careStatus: 'Ít đến phòng',
    planNote: 'Cần tăng cardio, giảm cheat meal. Vắng 14 ngày gần đây.',
    weeklyWorkout: [
      { session: 1, name: 'Cardio + Lower', exercises: ['Treadmill 30ph', 'Squat', 'Leg Press'], status: 'NEEDS_RECORD', difficulty: 'LIGHT', note: '' },
      { session: 2, name: 'Upper Body', exercises: ['Push-up', 'Dumbbell Row', 'Lateral Raise'], status: 'NEEDS_RECORD', difficulty: 'LIGHT', note: '' },
      { session: 3, name: 'Full Body + Cardio', exercises: ['Circuit training', 'Treadmill 20ph'], status: 'PENDING', difficulty: 'MEDIUM', note: '' },
    ],
  },
  {
    id: 'PLAN-003',
    studentId: 'STU-003',
    studentName: 'Lê Thị Bình',
    memberCode: 'FC-000125',
    goal: 'YOGA',
    planName: 'Mobility Recovery',
    currentWeek: 7,
    totalWeeks: 10,
    progressPct: 70,
    status: 'ACTIVE',
    sessionsPerWeek: 2,
    phase: 2,
    packageName: 'Yoga 3 Tháng',
    ptSessionsLeft: 8,
    lastCheckin: '13/05/2025',
    careStatus: 'Bình thường',
    planNote: 'Tiến triển tốt. Sắp sang giai đoạn nâng cao.',
    weeklyWorkout: [
      { session: 1, name: 'Yoga Buổi sáng', exercises: ['Sun Salutation', 'Warrior Pose', 'Downward Dog'], status: 'DONE', difficulty: 'LIGHT', note: 'Thực hiện tốt.' },
      { session: 2, name: 'Mobility & Stretch', exercises: ['Hip Flexor', 'Shoulder Mobility', 'Cool-down'], status: 'DONE', difficulty: 'LIGHT', note: '' },
    ],
  },
  {
    id: 'PLAN-004',
    studentId: 'STU-004',
    studentName: 'Phạm Minh Đức',
    memberCode: 'FC-000126',
    goal: 'MUSCLE',
    planName: 'Strength Beginner',
    currentWeek: 5,
    totalWeeks: 12,
    progressPct: 42,
    status: 'ACTIVE',
    sessionsPerWeek: 4,
    phase: 1,
    packageName: 'Premium 6 Tháng',
    ptSessionsLeft: 5,
    lastCheckin: '12/05/2025',
    careStatus: 'Bình thường',
    planNote: 'Kỹ thuật squat cần cải thiện thêm. Tiến độ tổng thể ổn.',
    weeklyWorkout: [
      { session: 1, name: 'Upper Body A', exercises: ['Bench Press', 'Barbell Row', 'OHP'], status: 'DONE', difficulty: 'MEDIUM', note: '' },
      { session: 2, name: 'Lower Body A', exercises: ['Squat', 'Romanian Deadlift', 'Calf Raise'], status: 'NEEDS_RECORD', difficulty: 'MEDIUM', note: 'Cần chú ý squat form.' },
      { session: 3, name: 'Upper Body B', exercises: ['Incline Press', 'Pull-down', 'Curl'], status: 'PENDING', difficulty: 'MEDIUM', note: '' },
      { session: 4, name: 'Lower Body B', exercises: ['Front Squat', 'Leg Press', 'Lunge'], status: 'PENDING', difficulty: 'HARD', note: '' },
    ],
  },
  {
    id: 'PLAN-005',
    studentId: 'STU-005',
    studentName: 'Hoàng Thị Lan',
    memberCode: 'FC-000127',
    goal: 'FAT_LOSS',
    planName: 'Fat Loss 101',
    currentWeek: 3,
    totalWeeks: 8,
    progressPct: 38,
    status: 'NEEDS_UPDATE',
    sessionsPerWeek: 3,
    phase: 1,
    packageName: 'Basic 3 Tháng',
    ptSessionsLeft: 1,
    lastCheckin: '10/05/2025',
    careStatus: 'PT sắp hết',
    planNote: 'PT còn 1 buổi — cần tư vấn gia hạn. Cần cập nhật lộ trình.',
    weeklyWorkout: [
      { session: 1, name: 'Cardio Nhẹ', exercises: ['Walking 30ph', 'Bike 15ph'], status: 'DONE', difficulty: 'LIGHT', note: '' },
      { session: 2, name: 'Circuit Training', exercises: ['Squat', 'Push-up', 'Crunch', 'Jumping Jack'], status: 'NEEDS_RECORD', difficulty: 'LIGHT', note: '' },
      { session: 3, name: 'Stretch + Core', exercises: ['Plank', 'Hip Bridge', 'Stretch'], status: 'PENDING', difficulty: 'LIGHT', note: '' },
    ],
  },
];

// ─── Attention tasks ───────────────────────────────────────────────────────────

export const trainingAttentionTasks: PTTrainingTask[] = [
  { id: 'T-001', studentName: 'Trần Minh Khang', memberCode: 'FC-000124', type: 'LOW_PROGRESS',      message: 'Ít đến phòng, cần điều chỉnh cường độ cho phù hợp', urgent: false },
  { id: 'T-002', studentName: 'Hoàng Thị Lan',   memberCode: 'FC-000127', type: 'PT_NEARLY_DONE',   message: 'PT còn 1 buổi, cần tư vấn gia hạn sớm',             urgent: true  },
  { id: 'T-003', studentName: 'Nguyễn Văn An',   memberCode: 'FC-000123', type: 'PLAN_UPDATE',      message: 'Sắp sang giai đoạn 3, cần cập nhật bài tập',         urgent: false },
];

// ─── Template plans ────────────────────────────────────────────────────────────

export const planTemplates = [
  { name: 'Tăng cơ Beginner',    duration: '12 tuần', sessions: 4, goal: 'MUSCLE'   },
  { name: 'Fat Loss 8 tuần',     duration: '8 tuần',  sessions: 3, goal: 'FAT_LOSS' },
  { name: 'Mobility Recovery',   duration: '10 tuần', sessions: 2, goal: 'YOGA'     },
  { name: 'Strength Foundation', duration: '12 tuần', sessions: 4, goal: 'MUSCLE'   },
];

// ─── Training business rules ───────────────────────────────────────────────────

export const trainingBusinessRules: string[] = [
  'PT chỉ quản lý lộ trình của học viên được phân công.',
  'Lộ trình tập không tự trừ PT_SESSION.',
  'PT_SESSION chỉ trừ khi buổi PT được hoàn tất.',
  'Cập nhật lộ trình nên dựa trên lịch sử tập và chỉ số cơ thể.',
  'Nếu học viên ít đến phòng, PT nên tạo ghi chú chăm sóc.',
  'Mọi cập nhật quan trọng nên được ghi chú để hỗ trợ CareLog sau này.',
];

// ─── Body Metric KPIs ──────────────────────────────────────────────────────────

export const bodyMetricKpis = [
  { id: 'measured_week', label: 'Lần đo tuần này',      value: '4',  helper: 'Học viên được đo',      tone: 'blue'   as const },
  { id: 'need_remeasure', label: 'Cần đo lại',          value: '3',  helper: 'Chưa đo đủ định kỳ',    tone: 'amber'  as const },
  { id: 'fat_loss_good',  label: 'Giảm mỡ tốt',         value: '2',  helper: 'Tiến triển đúng hướng', tone: 'green'  as const },
  { id: 'muscle_good',    label: 'Tăng cơ tốt',         value: '2',  helper: 'Tiến triển đúng hướng', tone: 'purple' as const },
  { id: 'outdated',       label: 'Chưa cập nhật 14 ngày', value: '2', helper: 'Cần đo lại sớm',       tone: 'red'    as const },
];

// ─── Body Metric Rows ──────────────────────────────────────────────────────────

export const bodyMetricRows: BodyMetricRow[] = [
  {
    studentId: 'STU-001',
    studentName: 'Nguyễn Văn An',
    memberCode: 'FC-000123',
    goal: 'MUSCLE',
    weight: 72.5, bodyFat: 18.2, muscleMass: 54.3, bmi: 22.1, waist: 78,
    measuredAt: '12/05/2025',
    trend: 'MUSCLE_GAIN',
    packageName: 'Premium 12 Tháng',
    planName: 'Tăng cơ Giai đoạn 2',
    previous: { weight: 73.7, bodyFat: 19.0, muscleMass: 53.7, bmi: 22.5 },
    ptNote: 'Tiến trình tốt. Tăng cơ đều, mỡ giảm nhẹ. Tiếp tục duy trì.',
  },
  {
    studentId: 'STU-002',
    studentName: 'Trần Minh Khang',
    memberCode: 'FC-000124',
    goal: 'FAT_LOSS',
    weight: 85.0, bodyFat: 24.5, muscleMass: 58.1, bmi: 26.3, waist: 92,
    measuredAt: '10/05/2025',
    trend: 'NEEDS_FOLLOW',
    packageName: 'Pro 6 Tháng',
    planName: 'Giảm mỡ nền tảng',
    previous: { weight: 86.5, bodyFat: 25.0, muscleMass: 58.0, bmi: 26.8 },
    ptNote: 'Cân giảm chậm do vắng tập. Cần tăng cardio và kiểm soát ăn uống.',
  },
  {
    studentId: 'STU-003',
    studentName: 'Lê Thị Bình',
    memberCode: 'FC-000125',
    goal: 'YOGA',
    weight: 55.0, bodyFat: 22.1, muscleMass: 38.5, bmi: 20.8,
    measuredAt: '13/05/2025',
    trend: 'STABLE',
    packageName: 'Yoga 3 Tháng',
    planName: 'Mobility Recovery',
    previous: { weight: 55.2, bodyFat: 22.3, muscleMass: 38.3, bmi: 20.9 },
    ptNote: 'Ổn định, phù hợp mục tiêu Yoga & linh hoạt. Không cần điều chỉnh.',
  },
  {
    studentId: 'STU-004',
    studentName: 'Phạm Minh Đức',
    memberCode: 'FC-000126',
    goal: 'MUSCLE',
    weight: 79.0, bodyFat: 20.3, muscleMass: 57.2, bmi: 24.4, waist: 84,
    measuredAt: '09/05/2025',
    trend: 'MUSCLE_GAIN',
    packageName: 'Premium 6 Tháng',
    planName: 'Strength Beginner',
    previous: { weight: 78.4, bodyFat: 20.9, muscleMass: 56.6, bmi: 24.2 },
    ptNote: 'Tăng cơ tốt. Cần cải thiện squat để hỗ trợ tăng cơ chân.',
  },
  {
    studentId: 'STU-005',
    studentName: 'Hoàng Thị Lan',
    memberCode: 'FC-000127',
    goal: 'FAT_LOSS',
    weight: 62.0, bodyFat: 28.0, muscleMass: 40.1, bmi: 24.1, waist: 80,
    measuredAt: '02/05/2025',
    trend: 'NOT_UPDATED',
    packageName: 'Basic 3 Tháng',
    planName: 'Fat Loss 101',
    previous: { weight: 63.0, bodyFat: 28.5, muscleMass: 39.8, bmi: 24.5 },
    ptNote: 'Chưa đo lại 15 ngày. Cần nhắc đo sớm trước khi PT hết.',
  },
];

// ─── Need remeasure tasks ──────────────────────────────────────────────────────

export const remeasureTasks: PTTrainingTask[] = [
  { id: 'M-001', studentName: 'Hoàng Thị Lan',  memberCode: 'FC-000127', type: 'METRICS', message: 'Chưa đo 15 ngày — cần đo sớm',                             urgent: true  },
  { id: 'M-002', studentName: 'Trần Minh Khang', memberCode: 'FC-000124', type: 'METRICS', message: 'Body fat chưa giảm như kỳ vọng — cần đo lại và điều chỉnh', urgent: false },
  { id: 'M-003', studentName: 'Nguyễn Văn An',  memberCode: 'FC-000123', type: 'METRICS', message: 'Sắp chuyển giai đoạn 3 — cần đo trước khi cập nhật lộ trình', urgent: false },
];

// ─── Body metric trends ────────────────────────────────────────────────────────

export const bodyMetricTrends: BodyMetricTrendItem[] = [
  { studentName: 'Nguyễn Văn An',  description: 'Cơ bắp tăng trong 30 ngày', value: '+0.8kg',   tone: 'green' },
  { studentName: 'Trần Minh Khang', description: 'Cân nặng giảm trong 30 ngày', value: '-1.5kg', tone: 'blue'  },
  { studentName: 'Phạm Minh Đức',  description: 'Cơ bắp tăng trong 30 ngày', value: '+0.6kg',   tone: 'green' },
  { studentName: 'Lê Thị Bình',    description: 'BMI ổn định',                 value: '20.8',    tone: 'slate' },
];

// ─── Body metric business rules ────────────────────────────────────────────────

export const bodyMetricBusinessRules: string[] = [
  'PT chỉ ghi chỉ số cho học viên được phân công.',
  'Chỉ số cơ thể không tự thay đổi quyền lợi.',
  'BODY_METRICS là quyền lợi đo chỉ số, chỉ trừ khi lượt đo được xác nhận hoàn tất.',
  'PT không chỉnh trực tiếp số lần đo còn lại.',
  'Chỉ số mới nên được dùng để điều chỉnh lộ trình tập.',
  'Nếu chỉ số bất thường, PT nên tạo ghi chú chăm sóc.',
];

// ─── Status helpers ────────────────────────────────────────────────────────────

export const planStatusLabel: Record<TrainingPlanStatus, string> = {
  ACTIVE:       'Đang chạy',
  NEEDS_UPDATE: 'Cần cập nhật',
  COMPLETED:    'Hoàn thành',
  PAUSED:       'Tạm dừng',
};

export const planStatusTone: Record<TrainingPlanStatus, 'green' | 'amber' | 'blue' | 'slate'> = {
  ACTIVE:       'green',
  NEEDS_UPDATE: 'amber',
  COMPLETED:    'blue',
  PAUSED:       'slate',
};

export const goalLabel: Record<TrainingGoal, string> = {
  MUSCLE:   'Tăng cơ',
  FAT_LOSS: 'Giảm cân',
  YOGA:     'Yoga & linh hoạt',
  RECOVERY: 'Phục hồi',
};

export const sessionStatusLabel: Record<WorkoutSessionStatus, string> = {
  PENDING:      'Chưa tập',
  DONE:         'Hoàn tất',
  NEEDS_RECORD: 'Cần ghi nhận',
};

export const sessionStatusTone: Record<WorkoutSessionStatus, 'slate' | 'green' | 'amber'> = {
  PENDING:      'slate',
  DONE:         'green',
  NEEDS_RECORD: 'amber',
};

export const difficultyLabel: Record<WorkoutDifficulty, string> = {
  LIGHT:  'Nhẹ',
  MEDIUM: 'Vừa',
  HARD:   'Nặng',
};

export const trendLabel: Record<BodyMetricTrend, string> = {
  MUSCLE_GAIN:  'Tăng cơ tốt',
  FAT_LOSS:     'Giảm mỡ tốt',
  STABLE:       'Ổn định',
  NEEDS_FOLLOW: 'Cần theo dõi',
  NOT_UPDATED:  'Chưa cập nhật',
};

export const trendTone: Record<BodyMetricTrend, 'green' | 'blue' | 'slate' | 'amber' | 'red'> = {
  MUSCLE_GAIN:  'green',
  FAT_LOSS:     'blue',
  STABLE:       'slate',
  NEEDS_FOLLOW: 'amber',
  NOT_UPDATED:  'red',
};
