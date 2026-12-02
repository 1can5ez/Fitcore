import type { ReactNode } from 'react';
import { AlertTriangle, Loader2, SearchX } from 'lucide-react';

export function PageLoadingState({ title = 'Đang tải dữ liệu...', description = 'FitCore đang lấy dữ liệu mới nhất từ hệ thống.' }: { title?: string; description?: string }) {
  return (
    <div className="fitcore-card p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
      <h2 className="mt-4 text-lg font-bold text-slate-950">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{description}</p>
      <div className="mx-auto mt-6 grid max-w-xl grid-cols-3 gap-3">
        <div className="h-16 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-16 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-16 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    </div>
  );
}

export function PageErrorState({ title = 'Không tải được dữ liệu', description = 'Vui lòng kiểm tra kết nối máy chủ hoặc thử tải lại trang.', onRetry }: { title?: string; description?: string; onRetry?: () => void }) {
  return (
    <div className="fitcore-card border-rose-100 bg-rose-50/50 p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-lg font-bold text-slate-950">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">{description}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="mt-5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700">
          Thử lại
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title = 'Chưa có dữ liệu', description = 'Khi có dữ liệu vận hành, khu vực này sẽ tự động cập nhật.', action }: { title?: string; description?: string; action?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50/80 p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-500 shadow-sm">
        <SearchX className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-bold text-slate-950">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
