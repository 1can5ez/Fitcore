# FitCore Target Database

This file describes the target database shape. Do not rewrite all models at once. Add missing fields gradually by sprint.

## Accounts

UserProfile:
- user
- role: MANAGER / RECEPTIONIST / PT / MEMBER
- phone
- avatar
- status

## Member

Member:
- user: nullable OneToOne to auth user
- member_code: unique
- full_name
- phone
- email
- dob
- gender
- address
- status: ACTIVE / FROZEN / EXPIRED / ARCHIVED
- fitness_goal
- health_note
- source
- assigned_pt: nullable FK to User with PT role
- emergency_contact_name
- emergency_contact_phone
- joined_at
- archived_at
- archived_reason

Important:
- assigned_pt must be nullable.
- A new member can exist without PT.
- Member portal must read data through the linked user.

## Plans

MembershipPlan:
- code
- name
- plan_kind: MEMBERSHIP / PT_PACKAGE / GROUP_CLASS_PACKAGE / ADDON
- price
- duration_days
- status
- description
- display_order

PlanBenefit:
- plan
- benefit_type: GYM_ACCESS / PT_SESSION / GROUP_CLASS / BODY_METRICS
- quantity
- unit: day / session

## Packages

MemberPackage:
- member
- plan
- invoice
- start_date
- end_date
- status: PENDING / ACTIVE / FROZEN / EXPIRED / CANCELLED
- freeze_start_date
- total_frozen_days
- activated_at
- created_by

## Entitlements

Entitlement:
- member_package
- benefit_type
- total
- used
- remaining
- unit
- status
- effective_date
- expiry_date

UsageLedger:
- entitlement
- action: INITIAL_GRANT / PT_BOOKING / CLASS_BOOKING / BODY_METRIC / REFUND / MANUAL_ADJUSTMENT
- delta
- balance_before
- balance_after
- source_type
- source_id
- note
- created_by
- created_at

## Sales

Invoice:
- invoice_code
- member
- total_amount
- discount_amount
- paid_amount
- status: UNPAID / PAID / VOID / REFUNDED
- created_by
- created_at
- due_date
- note

InvoiceItem:
- invoice
- item_type: PACKAGE / PT_PACKAGE / GROUP_CLASS / PT_SESSION / OTHER
- plan
- name
- quantity
- unit_price
- discount_amount
- line_total

Payment:
- payment_code
- invoice
- amount
- method: CASH / CARD / TRANSFER
- status: PAID / VOID / REFUNDED
- paid_at
- shift: nullable
- collected_by
- transaction_ref
- provider
- note

Rule:
- method = CASH -> shift is required.
- method = CARD or TRANSFER -> shift must be null.

## Attendance

QrCheckinToken:
- member
- token_hash
- issued_at
- expires_at
- used_at

AttendanceLog:
- member
- check_in_time
- status: VALID / REJECTED
- reject_reason
- checked_by
- shift
- input_type: QR / PHONE / MEMBER_CODE
- raw_input_masked
- metadata

## Booking

PTBooking:
- member
- trainer
- start_time
- end_time
- status: BOOKED / COMPLETED / CANCELLED / NO_SHOW
- entitlement
- cancel_reason
- cancelled_at
- completed_note

GroupClass:
- name
- trainer
- room
- capacity
- status

GroupClassSession:
- group_class
- trainer
- start_time
- end_time
- capacity
- status

ClassBooking:
- session
- member
- status: BOOKED / CANCELLED / CHECKED_IN / NO_SHOW
- entitlement
- booked_at

WaitlistEntry:
- session
- member
- position
- status: WAITING / PROMOTED / CANCELLED / SKIPPED
- created_at

## Workout and Metrics

WorkoutPlan:
- member
- trainer
- title
- goal
- start_date
- end_date
- status

WorkoutExercise:
- workout_plan
- day_index
- exercise_name
- sets
- reps
- weight
- rest_seconds
- note

BodyMetric:
- member
- trainer
- measured_at
- weight
- height
- bmi
- body_fat
- waist
- chest
- hip
- note

## Care

CareTicket:
- member
- reason
- risk_level
- assigned_to
- status
- due_date
- result_note
- resolved_at

CareInteraction:
- ticket
- actor
- channel
- note
- created_at

## Shift

Shift:
- receptionist
- opened_at
- closed_at
- opening_cash
- counted_cash
- expected_cash
- difference
- status: OPEN / SUBMITTED / APPROVED / REJECTED
- close_reason
- approved_by
- approved_at

## Audit

AuditLog:
- actor
- action
- object_type
- object_id
- before_data
- after_data
- metadata
- timestamp