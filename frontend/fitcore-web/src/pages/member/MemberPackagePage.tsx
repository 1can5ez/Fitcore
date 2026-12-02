import { useEffect, useMemo, useState } from 'react';
import { Activity, BookOpenCheck, CalendarDays, History, PackageCheck } from 'lucide-react';
import { memberPortalApi, type MemberPortalEntitlement, type MemberPortalPackage, type MemberUsageLedgerItem } from '../../api/adapters/memberPortalApi';
import { MemberTopNav } from '../../components/member/MemberTopNav';
import { authService } from '../../services/authService';
import { DashboardShell, PageHeader } from '../../shared/components/layout';
import { Alert, DataTable, EmptyState, SectionCard, StatCard, StatusBadge } from '../../shared/components/business';

type PageState = {
  packages: MemberPortalPackage[];
  entitlements: MemberPortalEntitlement[];
  ledger: MemberUsageLedgerItem[];
};

const statusLabel: Record<string, string> = {
  ACTIVE: 'Đang hoạt động',
  FROZEN: 'Đang đóng băng',
  EXPIRED: 'Đã hết hạn',
  CANCELLED: 'Đã hủy',
  PENDING: 'Chờ kích hoạt',
  PAID: 'Đã thanh toán',
  EXHAUSTED: 'Hết lượt',
};

const benefitLabel: Record<string, string> = {
  GYM_ACCESS: 'Quyền vào phòng tập',
  PT_SESSION: 'Buổi PT 1-1',
  GROUP_CLASS: 'Lớp nhóm',
  BODY_METRICS: 'Đo chỉ số cơ thể',
};

const planKindLabel: Record<string, string> = {
  MEMBERSHIP: 'Gói hội viên',
  PT_PACKAGE: 'Gói PT',
  GROUP_CLASS_PACKAGE: 'Gói lớp nhóm',
  ADDON: 'Dịch vụ bổ sung',
};

const ledgerActionLabel: Record<string, string> = {
  INITIAL_GRANT: 'Cấp quyền lợi khi mua gói',
  USE: 'Sử dụng quyền lợi',
  REFUND: 'Hoàn lại quyền lợi',
  ADJUST: 'Điều chỉnh bởi hệ thống',
  EXPIRE: 'Hết hạn',
};

const statusTone = (status: string): 'green' | 'red' | 'amber' | 'slate' | 'blue' => {
  if (status === 'ACTIVE' || status === 'PAID') return 'green';
  if (status === 'FROZEN' || status === 'PENDING') return 'amber';
  if (status === 'EXPIRED' || status === 'CANCELLED' || status === 'EXHAUSTED') return 'red';
  return 'slate';
};

const formatDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '--';
const formatNumber = (value?: number | null) => typeof value === 'number' ? value.toLocaleString('vi-VN') : '--';

export function MemberPackagePage() {
  const user = authService.getCurrentUser()!;
  const [data, setData] = useState<PageState>({ packages: [], entitlements: [], ledger: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([memberPortalApi.packages(), memberPortalApi.entitlements(), memberPortalApi.usageLedger()])
      .then(([packagesRes, entitlementsRes, ledgerRes]) => {
        if (!mounted) return;
        setData({ packages: packagesRes.items, entitlements: entitlementsRes.items, ledger: ledgerRes.items });
      })
      .catch((err: Error) => mounted && setError(err.message || 'Không thể tải dữ liệu gói tập.'))
      .finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, []);

  const currentPackage = useMemo(() => data.packages.find((p) => p.status === 'ACTIVE' || p.status === 'FROZEN') ?? data.packages[0], [data.packages]);
  const ptRemaining = data.entitlements.find((item) => item.type === 'PT_SESSION')?.remaining ?? 0;
  const classRemaining = data.entitlements.find((item) => item.type === 'GROUP_CLASS')?.remaining ?? 0;
  const metricRemaining = data.entitlements.find((item) => item.type === 'BODY_METRICS')?.remaining ?? 0;

  return (
    <DashboardShell topNav={<MemberTopNav active="package" user={user} />}>
      <PageHeader
        title="Gói & quyền lợi"
        icon={<PackageCheck className="h-7 w-7" />}
        description="Dữ liệu lấy trực tiếp từ gói đã mua, quyền lợi và lịch sử sử dụng trong hệ thống."
      />

      {error ? <Alert variant="error" title="Không tải được dữ liệu">{error}</Alert> : null}
      {loading ? <Alert title="Đang tải dữ liệu">Hệ thống đang lấy thông tin gói và quyền lợi của bạn.</Alert> : null}

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Gói hiện tại" value={currentPackage?.planName ?? 'Chưa có'} helper={currentPackage ? `Hết hạn ${formatDate(currentPackage.endDate)}` : 'Liên hệ lễ tân để mua gói'} icon={PackageCheck} tone="blue" />
        <StatCard label="Buổi PT" value={formatNumber(ptRemaining)} helper="buổi còn lại" icon={Activity} tone="purple" />
        <StatCard label="Lớp nhóm" value={formatNumber(classRemaining)} helper="lượt còn lại" icon={CalendarDays} tone="green" />
        <StatCard label="Đo chỉ số" value={formatNumber(metricRemaining)} helper="lần còn lại" icon={BookOpenCheck} tone="amber" />
      </div>

      <div className="mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50"><PackageCheck className="h-5 w-5 text-blue-600" /></div> Danh sách gói đã mua</h2>
        {data.packages.length === 0 ? (
          <EmptyState title="Chưa có gói tập" description="Khi bạn mua hoặc gia hạn gói, thông tin sẽ hiển thị tại đây." />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-100">
            <DataTable headers={['Gói', 'Loại', 'Thời hạn', 'Trạng thái', 'Đóng băng']}>
              {data.packages.map((pkg) => (
                <tr key={pkg.id} className="transition-colors hover:bg-slate-50/50">
                  <td className="px-5 py-4 font-bold text-slate-900">{pkg.planName}<p className="mt-1 text-xs font-semibold text-slate-400">{pkg.planCode || `PKG-${pkg.id}`}</p></td>
                  <td className="px-5 py-4 font-medium text-slate-600">{planKindLabel[pkg.planKind || ''] || 'Gói tập'}</td>
                  <td className="px-5 py-4 font-medium text-slate-600"><CalendarDays className="inline h-4 w-4 mr-1 text-slate-400" /> {formatDate(pkg.startDate)} → {formatDate(pkg.endDate)}</td>
                  <td className="px-5 py-4"><StatusBadge tone={statusTone(pkg.status)}>{statusLabel[pkg.status] || pkg.status}</StatusBadge></td>
                  <td className="px-5 py-4 font-medium text-slate-600">{pkg.totalFrozenDays || 0} ngày</td>
                </tr>
              ))}
            </DataTable>
          </div>
        )}
      </div>

      <div className="mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50"><BookOpenCheck className="h-5 w-5 text-purple-600" /></div> Quyền lợi còn lại</h2>
        {data.entitlements.length === 0 ? (
          <EmptyState title="Chưa có quyền lợi" description="Quyền lợi sẽ được sinh tự động sau khi thanh toán gói thành công." />
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {data.entitlements.map((ent) => {
              const pct = ent.total && ent.remaining !== null && ent.remaining !== undefined ? Math.max(0, Math.min(100, Math.round((ent.remaining / ent.total) * 100))) : null;
              return (
                <article key={ent.id} className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm transition-all hover:shadow-md">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-black text-slate-900">{ent.label || benefitLabel[ent.type] || ent.type}</h3>
                      <p className="mt-1 flex items-center gap-1 text-xs font-bold text-slate-400"><CalendarDays className="h-3 w-3" /> Hết hạn: {formatDate(ent.expiryDate)}</p>
                    </div>
                    <StatusBadge tone={ent.status === 'ACTIVE' ? 'green' : 'slate'}>{statusLabel[ent.status] || ent.status}</StatusBadge>
                  </div>
                  <p className="mt-5 text-3xl font-black text-slate-900">{ent.type === 'GYM_ACCESS' ? `${ent.daysRemaining ?? 0} ngày` : `${formatNumber(ent.remaining)}/${formatNumber(ent.total)}`}</p>
                  {pct !== null ? <div className="mt-4 h-2.5 rounded-full bg-slate-100"><div className="h-2.5 rounded-full bg-blue-500" style={{ width: `${pct}%` }} /></div> : null}
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-6 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm">
        <h2 className="mb-6 flex items-center gap-3 text-xl font-black text-slate-900"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50"><History className="h-5 w-5 text-amber-600" /></div> Lịch sử sử dụng</h2>
        {data.ledger.length === 0 ? (
          <EmptyState title="Chưa có lịch sử sử dụng" description="Mỗi lần đặt PT, đặt lớp hoặc đo chỉ số sẽ tạo một dòng lịch sử tại đây." />
        ) : (
          <div className="max-h-[400px] overflow-auto rounded-2xl border border-slate-100 relative">
            <DataTable headers={['Thời gian', 'Quyền lợi', 'Hành động', 'Thay đổi', 'Còn lại']}>
              {data.ledger.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-slate-50/50">
                  <td className="px-5 py-4 font-medium text-slate-600"><CalendarDays className="inline h-4 w-4 mr-1 text-slate-400" /> {formatDate(row.createdAt)}</td>
                  <td className="px-5 py-4 font-bold text-slate-900">{row.entitlementLabel}</td>
                  <td className="px-5 py-4 font-medium text-slate-600">{row.reason || ledgerActionLabel[row.action] || 'Cập nhật quyền lợi'}</td>
                  <td className={`px-5 py-4 font-black ${row.delta < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{row.delta > 0 ? '+' : ''}{row.delta}</td>
                  <td className="px-5 py-4 font-bold text-slate-900">{formatNumber(row.balanceAfter)}</td>
                </tr>
              ))}
            </DataTable>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
