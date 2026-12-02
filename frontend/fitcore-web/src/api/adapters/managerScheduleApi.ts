import { requestJson } from '../httpClient';
import { ROLES } from '../../constants/roles';
import { authService } from '../../services/authService';
import type { CancelPayload, ClassBookingPayload, ClassSessionPayload, GroupClassItem, GroupClassPayload, PTBookingPayload, ClassSessionOption, PTAvailableSlot, ScheduleActivityLog, ScheduleEvent, ScheduleMember, ScheduleMemberSearchItem, ScheduleSummary, ScheduleTrainer, ScheduleTrainerSearchItem, WaitlistItem } from '../types/schedule';

const query = (params?: Record<string, string | number | undefined | null>) => {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
};

const post = <T>(path: string, body?: unknown) => requestJson<T>(path, { method: 'POST', body: body || {} });

const scheduleBase = () => {
  const role = authService.getCurrentUser()?.role;
  return role === ROLES.RECEPTIONIST ? '/api/v1/receptionist/schedule' : '/api/v1/manager/schedule';
};

export const fetchScheduleSummary = (params?: Record<string, string | number | undefined>) => requestJson<ScheduleSummary>(`${scheduleBase()}/summary/${query(params)}`);
export const fetchScheduleEvents = (params?: Record<string, string | number | undefined>) => requestJson<ScheduleEvent[]>(`${scheduleBase()}/events/${query(params)}`);
export const fetchScheduleActivityLogs = (params?: Record<string, string | number | undefined>) => requestJson<ScheduleActivityLog[]>(`${scheduleBase()}/activity-logs/${query(params)}`);
export const fetchScheduleTrainers = () => requestJson<ScheduleTrainer[]>(`${scheduleBase()}/trainers/`);
export const fetchScheduleMembers = (params?: Record<string, string | number | undefined>) => requestJson<ScheduleMember[]>(`${scheduleBase()}/members/${query(params)}`);
export const fetchPTBookings = (params?: Record<string, string | number | undefined>) => requestJson<ScheduleEvent[]>(`${scheduleBase()}/pt-bookings/${query(params)}`);
export const createPTBooking = (payload: PTBookingPayload) => post(`${scheduleBase()}/pt-bookings/`, payload);
export const fetchPTBookingDetail = (id: number | string) => requestJson(`${scheduleBase()}/pt-bookings/${id}/`);
export const confirmPTBooking = (id: number | string) => post(`${scheduleBase()}/pt-bookings/${id}/confirm/`);
export const cancelPTBooking = (id: number | string, payload: CancelPayload) => post(`${scheduleBase()}/pt-bookings/${id}/cancel/`, payload);
export const checkinPTBooking = (id: number | string) => post(`${scheduleBase()}/pt-bookings/${id}/check-in/`);
export const completePTBooking = (id: number | string) => post(`${scheduleBase()}/pt-bookings/${id}/complete/`);
export const noShowPTBooking = (id: number | string) => post(`${scheduleBase()}/pt-bookings/${id}/no-show/`);
export const fetchGroupClasses = (params?: Record<string, string | number | undefined>) => requestJson<GroupClassItem[]>(`${scheduleBase()}/classes/${query(params)}`);
export const createGroupClass = (payload: GroupClassPayload) => post(`${scheduleBase()}/classes/`, payload);
export const fetchClassSessions = (params?: Record<string, string | number | undefined>) => requestJson<ScheduleEvent[]>(`${scheduleBase()}/class-sessions/${query(params)}`);
export const createClassSession = (payload: ClassSessionPayload) => post(`${scheduleBase()}/class-sessions/`, payload);
export const fetchClassSessionDetail = (id: number | string) => requestJson(`${scheduleBase()}/class-sessions/${id}/`);
export const cancelClassSession = (id: number | string, payload: CancelPayload) => post(`${scheduleBase()}/class-sessions/${id}/cancel/`, payload);
export const checkinAllClassSession = (id: number | string) => post(`${scheduleBase()}/class-sessions/${id}/check-in-all/`);
export const completeClassSession = (id: number | string) => post(`${scheduleBase()}/class-sessions/${id}/complete/`);

export const fetchClassBookings = (params?: Record<string, string | number | undefined>) => requestJson(`${scheduleBase()}/class-bookings/${query(params)}`);
export const createClassBooking = (payload: ClassBookingPayload) => post(`${scheduleBase()}/class-bookings/`, payload);
export const cancelClassBooking = (id: number | string, payload: CancelPayload) => post(`${scheduleBase()}/class-bookings/${id}/cancel/`, payload);
export const checkinClassBooking = (id: number | string) => post(`${scheduleBase()}/class-bookings/${id}/check-in/`);
export const noShowClassBooking = (id: number | string) => post(`${scheduleBase()}/class-bookings/${id}/no-show/`);
export const fetchWaitlist = (params?: Record<string, string | number | undefined>) => requestJson<WaitlistItem[]>(`${scheduleBase()}/waitlist/${query(params)}`);
export const promoteWaitlist = (id: number | string) => post(`${scheduleBase()}/waitlist/${id}/promote/`);


export const searchScheduleMembers = (params?: Record<string, string | number | undefined>) => requestJson<ScheduleMemberSearchItem[]>(`${scheduleBase()}/member-search/${query(params)}`);
export const searchScheduleTrainers = (params?: Record<string, string | number | undefined>) => requestJson<ScheduleTrainerSearchItem[]>(`${scheduleBase()}/trainer-search/${query(params)}`);
export const fetchMemberBookingContext = (params?: Record<string, string | number | undefined>) => requestJson<ScheduleMemberSearchItem>(`${scheduleBase()}/member-booking-context/${query(params)}`);
export const fetchPTAvailableSlots = (params?: Record<string, string | number | undefined>) => requestJson<PTAvailableSlot[]>(`${scheduleBase()}/pt-available-slots/${query(params)}`);
export const fetchClassSessionOptions = (params?: Record<string, string | number | undefined>) => requestJson<ClassSessionOption[]>(`${scheduleBase()}/class-session-options/${query(params)}`);
export const bookMemberToClassSession = (sessionId: number | string, payload: { member_id: number; note?: string }) => post(`${scheduleBase()}/class-sessions/${sessionId}/book-member/`, payload);
export const waitlistMemberToClassSession = (sessionId: number | string, payload: { member_id: number; note?: string }) => post(`${scheduleBase()}/class-sessions/${sessionId}/waitlist-member/`, payload);
