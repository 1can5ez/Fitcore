import { requestJson } from '../httpClient';
import type { CurrentShiftResponse, ShiftCloseSummaryDto } from '../types/shift';

export const shiftApi = {
  getCurrent: () => requestJson<CurrentShiftResponse>('/api/v1/receptionist/shifts/current/'),
  open: (payload:{name:string; opening_cash_amount:number; scheduled_start_time:string; scheduled_end_time:string}) =>
    requestJson<{shift:{id:number}}>('/api/v1/receptionist/shifts/open/', { method:'POST', body: payload }),
  close: (payload:{shift_id:number; counted_cash_amount:number; variance_reason:string}) =>
    requestJson<{close_summary: ShiftCloseSummaryDto}>('/api/v1/receptionist/shifts/close/', { method:'POST', body: payload }),
};
