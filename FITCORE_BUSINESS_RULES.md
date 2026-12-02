# FitCore Business Rules

## Package Sale
A package sale should create:
- Invoice
- InvoiceItem
- Payment
- MemberPackage
- Entitlement
- UsageLedger INITIAL_GRANT
- AuditLog

Main sale flow should require full payment first.

## Payment
- CASH requires one open receptionist shift.
- CARD and TRANSFER must have shift = null.
- Payment should record collected_by.

## Entitlement
- Do not edit remaining directly.
- Every change must create UsageLedger.
- GYM_ACCESS is checked by package date, not consumed per check-in.
- PT_SESSION is consumed when PT booking is created.
- GROUP_CLASS is consumed when class booking is created or waitlist is promoted.
- BODY_METRICS is consumed when body metrics are recorded.

## Check-in
Check-in should validate:
1. Member exists.
2. Member has active package.
3. Package is not frozen.
4. Member has no unpaid invoice.
5. QR token is not expired if QR is used.
6. No successful check-in within 4 hours.

Reject reasons:
- NOT_FOUND
- EXPIRED
- FROZEN
- DEBT
- QR_EXPIRED
- DUPLICATE

## Booking
- PT booking checks trainer conflict and member entitlement.
- Group class checks capacity and entitlement.
- Waitlist does not consume entitlement until promoted.
- Freeze must not block PT/class booking.

## Shift
- Receptionist opens shift with opening cash.
- Cash payments attach to open shift.
- Closing shift calculates expected_cash and difference.
- Manager approves/rejects shift close.

## Audit
Create audit log for:
- sale
- payment
- refund
- package activation
- entitlement adjustment
- check-in sensitive rejection
- booking cancellation
- shift approval/rejection