// Mock data — Manager Care / Chăm sóc hội viên

export type CareTicketStatus = 'NEW' | 'IN_PROGRESS' | 'OVERDUE' | 'SUCCESSFUL' | 'FAILED';
export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type RiskReason =
  | 'INFREQUENT_VISIT'
  | 'EXPIRING_PACKAGE'
  | 'DEBT'
  | 'SKIPPED_PT'
  | 'NO_RESPONSE';

// ─── KPI ──────────────────────────────────────────────────────────────────────

export interface CareKpi {
  id: string;
  label: string;
  value: string;
  helper: string;
  tone: 'blue' | 'green' | 'red' | 'purple' | 'amber' | 'cyan';
}

export const careKpis: CareKpi[] = [
  { id: 'risk_high',  label: 'Hội viên risk cao',       value: '87',     helper: 'Risk score ≥ 75',              tone: 'red'    },
  { id: 'in_prog',   label: 'Ticket đang xử lý',       value: '42',     helper: 'NEW + IN_PROGRESS',            tone: 'blue'   },
  { id: 'overdue',   label: 'Overdue',                  value: '9',      helper: 'Chưa follow-up đúng hạn',     tone: 'red'    },
  { id: 'retained',  label: 'Đã giữ chân thành công',  value: '31',     helper: 'Ticket SUCCESSFUL',            tone: 'green'  },
  { id: 'rate',      label: 'Tỷ lệ giữ chân',          value: '68.4%',  helper: 'Successful / (Succ + Failed)', tone: 'cyan'   },
  { id: 'call_today',label: 'Cần gọi hôm nay',         value: '18',     helper: 'Deadline trong ngày',          tone: 'amber'  },
];

// ─── Risk signals per ticket ───────────────────────────────────────────────────

export interface RiskSignal {
  label: string;
  severity: 'high' | 'medium' | 'low';
}

// ─── Care ticket rows ─────────────────────────────────────────────────────────

export interface CareTicketRow {
  id: string;
  ticketCode: string;
  memberName: string;
  memberId: string;
  memberCode: string;
  riskScore: number;
  riskLevel: RiskLevel;
  reason: string;
  primaryReason: RiskReason;
  status: CareTicketStatus;
  deadline: string;
  assignee: string;
  lastResult: string;
  // detail fields
  currentPackage: string;
  packageStatus: string;
  ptName: string;
  debt: string;
  lastCheckin: string;
  riskSignals: RiskSignal[];
}

export const careTickets: CareTicketRow[] = [
  {
    id: 'TK-001',
    ticketCode: 'CT-1024',
    memberName: 'Phạm Minh Châu',
    memberId: 'HV-0088',
    memberCode: 'FC-000088',
    riskScore: 86,
    riskLevel: 'HIGH',
    reason: 'Ít đến phòng 7 ngày',
    primaryReason: 'INFREQUENT_VISIT',
    status: 'IN_PROGRESS',
    deadline: 'Hôm nay 17:00',
    assignee: 'Lê Hoàng Vy',
    lastResult: 'Đã gọi lần 1',
    currentPackage: 'Elite 12 Tháng',
    packageStatus: 'Còn 23 ngày',
    ptName: 'PT Lê Quốc',
    debt: '0đ',
    lastCheckin: '05/05/2026',
    riskSignals: [
      { label: 'Không đến phòng 7 ngày liên tiếp', severity: 'high' },
      { label: 'Gói sắp hết hạn trong 23 ngày', severity: 'medium' },
      { label: 'Không đặt lịch PT gần đây', severity: 'medium' },
    ],
  },
  {
    id: 'TK-002',
    ticketCode: 'CT-1025',
    memberName: 'Trần Nhật Minh',
    memberId: 'HV-0112',
    memberCode: 'FC-000112',
    riskScore: 78,
    riskLevel: 'HIGH',
    reason: 'Sắp hết hạn + ít check-in',
    primaryReason: 'EXPIRING_PACKAGE',
    status: 'NEW',
    deadline: '13/05/2026',
    assignee: 'Nguyễn Thị Hường',
    lastResult: 'Chưa liên hệ',
    currentPackage: 'Standard 6 Tháng',
    packageStatus: 'Còn 12 ngày',
    ptName: '—',
    debt: '0đ',
    lastCheckin: '08/05/2026',
    riskSignals: [
      { label: 'Gói hết hạn trong 12 ngày', severity: 'high' },
      { label: 'Check-in giảm 40% so với tháng trước', severity: 'medium' },
      { label: 'Không phản hồi tin nhắn nhắc gia hạn', severity: 'medium' },
    ],
  },
  {
    id: 'TK-003',
    ticketCode: 'CT-1026',
    memberName: 'Hoàng Đức Duy',
    memberId: 'HV-0067',
    memberCode: 'FC-000067',
    riskScore: 82,
    riskLevel: 'HIGH',
    reason: 'Công nợ + bỏ lịch PT',
    primaryReason: 'DEBT',
    status: 'OVERDUE',
    deadline: 'Quá hạn 1 ngày',
    assignee: 'Trần Minh Tuấn',
    lastResult: 'Chưa phản hồi',
    currentPackage: 'Premium 12 Tháng',
    packageStatus: 'Còn 45 ngày',
    ptName: 'PT Nguyễn Hùng',
    debt: '850.000đ',
    lastCheckin: '04/05/2026',
    riskSignals: [
      { label: 'Còn công nợ 850.000đ chưa thanh toán', severity: 'high' },
      { label: 'Hủy lịch PT 3 lần trong tháng', severity: 'high' },
      { label: 'Không phản hồi nhắc lịch 2 ngày', severity: 'medium' },
    ],
  },
  {
    id: 'TK-004',
    ticketCode: 'CT-1027',
    memberName: 'Võ Thanh Tùng',
    memberId: 'HV-0143',
    memberCode: 'FC-000143',
    riskScore: 61,
    riskLevel: 'MEDIUM',
    reason: 'Giảm tần suất check-in',
    primaryReason: 'INFREQUENT_VISIT',
    status: 'IN_PROGRESS',
    deadline: '14/05/2026',
    assignee: 'Lê Hoàng Vy',
    lastResult: 'Đã gửi ưu đãi',
    currentPackage: 'Standard 3 Tháng',
    packageStatus: 'Còn 38 ngày',
    ptName: '—',
    debt: '0đ',
    lastCheckin: '09/05/2026',
    riskSignals: [
      { label: 'Check-in giảm 50% so với tháng trước', severity: 'medium' },
      { label: 'Không đặt lịch lớp nhóm 2 tuần', severity: 'low' },
    ],
  },
  {
    id: 'TK-005',
    ticketCode: 'CT-1028',
    memberName: 'Nguyễn Hà Anh',
    memberId: 'HV-0055',
    memberCode: 'FC-000055',
    riskScore: 42,
    riskLevel: 'LOW',
    reason: 'Ít đặt lớp nhóm',
    primaryReason: 'SKIPPED_PT',
    status: 'SUCCESSFUL',
    deadline: 'Hoàn tất',
    assignee: 'Lê Hoàng Vy',
    lastResult: 'Gia hạn gói',
    currentPackage: 'Elite 12 Tháng',
    packageStatus: 'Vừa gia hạn',
    ptName: 'PT Lê Quốc',
    debt: '0đ',
    lastCheckin: '12/05/2026',
    riskSignals: [
      { label: 'Không đặt lớp nhóm trong 2 tuần', severity: 'low' },
    ],
  },
  {
    id: 'TK-006',
    ticketCode: 'CT-1029',
    memberName: 'Lê Quang Huy',
    memberId: 'HV-0099',
    memberCode: 'FC-000099',
    riskScore: 70,
    riskLevel: 'MEDIUM',
    reason: 'Công nợ một phần',
    primaryReason: 'DEBT',
    status: 'FAILED',
    deadline: 'Đóng ticket',
    assignee: 'Nguyễn Thị Hường',
    lastResult: 'Không liên hệ được',
    currentPackage: 'Standard 6 Tháng',
    packageStatus: 'Hết hạn',
    ptName: '—',
    debt: '300.000đ',
    lastCheckin: '28/04/2026',
    riskSignals: [
      { label: 'Gói đã hết hạn', severity: 'high' },
      { label: 'Không phản hồi 5 ngày liên tiếp', severity: 'high' },
      { label: 'Còn công nợ 300.000đ', severity: 'medium' },
    ],
  },
];

// ─── Pipeline cards ───────────────────────────────────────────────────────────

export interface PipelineCard {
  ticketCode: string;
  memberName: string;
  reason: string;
  riskScore: number;
  assignee: string;
}

export const pipelineData: Record<CareTicketStatus, PipelineCard[]> = {
  NEW: [
    { ticketCode: 'CT-1025', memberName: 'Trần Nhật Minh', reason: 'Sắp hết hạn + ít check-in', riskScore: 78, assignee: 'Nguyễn Thị Hường' },
    { ticketCode: 'CT-1035', memberName: 'Đỗ Quốc Huy',    reason: 'Sắp hết hạn gói',           riskScore: 72, assignee: 'Chưa phân công'   },
  ],
  IN_PROGRESS: [
    { ticketCode: 'CT-1024', memberName: 'Phạm Minh Châu', reason: 'Ít đến phòng 7 ngày',        riskScore: 86, assignee: 'Lê Hoàng Vy' },
    { ticketCode: 'CT-1027', memberName: 'Võ Thanh Tùng',  reason: 'Giảm tần suất check-in',     riskScore: 61, assignee: 'Lê Hoàng Vy' },
  ],
  OVERDUE: [
    { ticketCode: 'CT-1026', memberName: 'Hoàng Đức Duy',  reason: 'Công nợ + bỏ lịch PT',       riskScore: 82, assignee: 'Trần Minh Tuấn' },
  ],
  SUCCESSFUL: [
    { ticketCode: 'CT-1028', memberName: 'Nguyễn Hà Anh',  reason: 'Ít đặt lớp nhóm',           riskScore: 42, assignee: 'Lê Hoàng Vy' },
  ],
  FAILED: [
    { ticketCode: 'CT-1033', memberName: 'Trần Minh Tuấn', reason: 'Không phản hồi',             riskScore: 65, assignee: 'Nguyễn Thị Hường' },
  ],
};

// ─── Care timeline per ticket ─────────────────────────────────────────────────

export interface CareTimelineItem {
  id: string;
  actor: string;
  action: string;
  date: string;
  note: string;
}

export const careTimelines: Record<string, CareTimelineItem[]> = {
  'TK-001': [
    { id: 'TL-001', actor: 'Hệ thống',     action: 'Tạo ticket từ Churn Scan',  date: '10/05/2026 08:00', note: 'Risk score 86 — Ít đến phòng 7 ngày' },
    { id: 'TL-002', actor: 'Lê Hoàng Vy',  action: 'Gọi lần 1',                date: '11/05/2026 10:30', note: 'Không nghe máy'                         },
    { id: 'TL-003', actor: 'Lê Hoàng Vy',  action: 'Gửi tin nhắn nhắc lịch',   date: '11/05/2026 14:00', note: 'Nhắc lịch qua Zalo'                     },
    { id: 'TL-004', actor: 'Hệ thống',     action: 'Nhắc follow-up hôm nay',   date: '12/05/2026 09:00', note: 'Deadline 17:00 hôm nay'                 },
  ],
  'TK-002': [
    { id: 'TL-005', actor: 'Hệ thống',          action: 'Tạo ticket từ Churn Scan', date: '11/05/2026 08:00', note: 'Gói hết hạn trong 12 ngày' },
    { id: 'TL-006', actor: 'Nguyễn Thị Hường',  action: 'Phân công ticket',         date: '11/05/2026 09:00', note: 'Phân công cho Nguyễn Thị Hường' },
  ],
  'TK-003': [
    { id: 'TL-007', actor: 'Hệ thống',       action: 'Tạo ticket từ Churn Scan', date: '09/05/2026 08:00', note: 'Công nợ + bỏ lịch PT' },
    { id: 'TL-008', actor: 'Trần Minh Tuấn', action: 'Gọi lần 1',               date: '10/05/2026 11:00', note: 'Không nghe máy'        },
    { id: 'TL-009', actor: 'Hệ thống',       action: 'Chuyển OVERDUE',           date: '11/05/2026 08:00', note: 'Quá 48h không follow-up' },
  ],
  'TK-004': [
    { id: 'TL-010', actor: 'Hệ thống',     action: 'Tạo ticket từ Churn Scan', date: '10/05/2026 08:00', note: 'Check-in giảm 50%'     },
    { id: 'TL-011', actor: 'Lê Hoàng Vy',  action: 'Gửi ưu đãi gia hạn',      date: '11/05/2026 15:00', note: 'Voucher giảm 10% gói kế' },
  ],
  'TK-005': [
    { id: 'TL-012', actor: 'Hệ thống',    action: 'Tạo ticket từ Churn Scan', date: '05/05/2026 08:00', note: 'Ít đặt lớp nhóm' },
    { id: 'TL-013', actor: 'Lê Hoàng Vy', action: 'Tư vấn và hẹn lịch',       date: '08/05/2026 10:00', note: 'Hội viên đồng ý gia hạn' },
    { id: 'TL-014', actor: 'Lê Hoàng Vy', action: 'Đóng thành công',           date: '10/05/2026 14:00', note: 'Gia hạn Elite 12 tháng thành công' },
  ],
  'TK-006': [
    { id: 'TL-015', actor: 'Hệ thống',          action: 'Tạo ticket từ Churn Scan',  date: '01/05/2026 08:00', note: 'Gói hết hạn + công nợ'       },
    { id: 'TL-016', actor: 'Nguyễn Thị Hường',  action: 'Gọi lần 1',                date: '02/05/2026 10:00', note: 'Không nghe máy'                },
    { id: 'TL-017', actor: 'Nguyễn Thị Hường',  action: 'Gọi lần 2',                date: '05/05/2026 11:00', note: 'Không nghe máy'                },
    { id: 'TL-018', actor: 'Nguyễn Thị Hường',  action: 'Đóng thất bại',            date: '10/05/2026 09:00', note: 'Không liên hệ được sau 3 lần' },
  ],
};

// ─── Suggested care actions (per risk reason) ─────────────────────────────────

export const careSuggestions: string[] = [
  'Gọi điện hỏi thăm lý do ít đến phòng',
  'Đề xuất 1 buổi PT thử miễn phí',
  'Gửi ưu đãi gia hạn giảm 10%',
  'Hẹn lịch tái đo chỉ số cơ thể',
  'Nhắc lịch check-in trong tuần',
];

// ─── Today's tasks ────────────────────────────────────────────────────────────

export interface CareTask {
  id: string;
  description: string;
  urgent: boolean;
}

export const careTasks: CareTask[] = [
  { id: 'TASK-001', description: 'Gọi Phạm Minh Châu trước 17:00',        urgent: true  },
  { id: 'TASK-002', description: 'Nhắc Hoàng Đức Duy thanh toán công nợ', urgent: true  },
  { id: 'TASK-003', description: 'Gửi ưu đãi gia hạn cho Trần Nhật Minh', urgent: false },
  { id: 'TASK-004', description: 'Hẹn lịch PT cho Võ Thanh Tùng',         urgent: false },
];

// ─── Churn reason stats ────────────────────────────────────────────────────────

export interface ChurnReasonStat {
  reason: string;
  count: number;
}

export const churnReasonStats: ChurnReasonStat[] = [
  { reason: 'Ít đến phòng',    count: 38 },
  { reason: 'Sắp hết hạn',     count: 24 },
  { reason: 'Công nợ',         count: 17 },
  { reason: 'Bỏ lịch PT',      count: 12 },
  { reason: 'Không phản hồi',  count:  9 },
];

// ─── Care log ─────────────────────────────────────────────────────────────────

export interface CareLogEntry {
  id: string;
  actor: string;
  action: string;
  ticketCode?: string;
  note: string;
  createdAt: string;
}

export const careLog: CareLogEntry[] = [
  { id: 'CL-001', actor: 'Hệ thống',          action: 'Chạy Churn Scan',   ticketCode: undefined, note: '87 hội viên risk phát hiện',            createdAt: '12/05/2026 08:00' },
  { id: 'CL-002', actor: 'Lê Hoàng Vy',       action: 'Gọi hội viên',      ticketCode: 'CT-1024', note: 'Không nghe máy lần 1',                  createdAt: '11/05/2026 10:30' },
  { id: 'CL-003', actor: 'Nguyễn Thị Hường',  action: 'Gửi ưu đãi',        ticketCode: 'CT-1027', note: 'Voucher gia hạn giảm 10%',               createdAt: '11/05/2026 15:00' },
  { id: 'CL-004', actor: 'Lê Hoàng Vy',       action: 'Đóng ticket',        ticketCode: 'CT-1028', note: 'Gia hạn Elite 12 tháng thành công',      createdAt: '10/05/2026 14:00' },
];

// ─── Business rules ────────────────────────────────────────────────────────────

export const careBusinessRules: string[] = [
  'Churn Scan phát hiện rủi ro dựa trên check-in, gói sắp hết hạn, công nợ, lịch PT và phản hồi chăm sóc.',
  'CareTicket đi theo state machine: NEW → IN_PROGRESS → OVERDUE → SUCCESSFUL / FAILED.',
  'Ticket quá hạn tự chuyển OVERDUE nếu chưa follow-up đúng hạn.',
  'Mọi hành động gọi, gửi tin nhắn, cập nhật kết quả đều ghi ChurnCareLog / AuditLog.',
  'Chỉ quản lý và nhân sự được phân quyền mới xem được risk score.',
  'Chỉ quản lý được phân công nhân sự hoặc đóng ticket cuối cùng.',
  'Churn Care không tự xóa hội viên/gói — chỉ tạo cảnh báo và hành động chăm sóc.',
];
