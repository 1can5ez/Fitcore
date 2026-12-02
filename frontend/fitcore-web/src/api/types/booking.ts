export type BookingTypeCode = 'PT_SESSION' | 'GROUP_CLASS';

export type MemberOption = {
  member_code: string;
  full_name: string;
  phone: string;
  current_package_name: string;
  debt_amount: string;
  status_label: string;
};

export type SlotOption = {
  id: number;
  type_label: string;
  title: string;
  trainer_name: string;
  scheduled_start: string;
  scheduled_end: string;
  capacity: number;
  booked_count: number;
  remaining_capacity: number;
  status_label: string;
};

export type EligibilityEntitlement = {
  id: number;
  type_label: string;
  remaining_qty: number;
  total_qty: number;
  unit: string;
  expiry_date: string;
  status_label: string;
};

export type EligibilityResponse = {
  member: MemberOption;
  entitlements: EligibilityEntitlement[];
  can_book_pt: boolean;
  can_book_group_class: boolean;
  warnings: string[];
};

export type BookingRow = {
  id: number;
  booking_code: string;
  member_name: string;
  member_code: string;
  type_label: string;
  title: string;
  trainer_name: string;
  scheduled_start: string;
  scheduled_end: string;
  status_label: string;
  status: string;
};
