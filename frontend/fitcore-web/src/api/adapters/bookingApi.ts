import { requestJson } from '../httpClient';
import type { BookingRow, BookingTypeCode, EligibilityResponse, MemberOption, SlotOption } from '../types/booking';

export const bookingApi = {
  listMembers: () => requestJson<MemberOption[]>('/api/v1/receptionist/bookings/members/'),
  listSlots: (params?: { type?: BookingTypeCode; date?: string }) => {
    const query = new URLSearchParams();
    if (params?.type) query.set('type', encodeURIComponent(params.type));
    if (params?.date) query.set('date', params.date);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    return requestJson<SlotOption[]>(`/api/v1/receptionist/bookings/slots/${suffix}`);
  },
  getEligibility: (memberCode: string) =>
    requestJson<EligibilityResponse>(`/api/v1/receptionist/bookings/eligibility/?member_code=${encodeURIComponent(memberCode)}`),
  listBookings: () => requestJson<BookingRow[]>('/api/v1/receptionist/bookings/'),
  createBooking: (payload: { member_code: string; slot_id: number; booking_type: BookingTypeCode; note?: string }) =>
    requestJson<{ message: string }>('/api/v1/receptionist/bookings/', { method: 'POST', body: payload }),
  cancelBooking: (id: number, cancel_reason: string) =>
    requestJson<{ message: string }>(`/api/v1/receptionist/bookings/${id}/cancel/`, { method: 'POST', body: { cancel_reason } }),
};
