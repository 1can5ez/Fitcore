from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from sales.models import AuditLog, Payment

from .models import Shift, ShiftClose

SHIFT_STATUS_LABELS = {
    Shift.Status.OPEN: "Đang mở",
    Shift.Status.CLOSED: "Đã đóng",
    Shift.Status.PENDING_APPROVAL: "Chờ quản lý duyệt",
}
SHIFT_CLOSE_STATUS_LABELS = {
    ShiftClose.Status.BALANCED: "Khớp tiền",
    ShiftClose.Status.PENDING_APPROVAL: "Chờ quản lý duyệt",
    ShiftClose.Status.APPROVED: "Đã duyệt",
    ShiftClose.Status.REJECTED: "Từ chối",
}


def gen_shift_code(name: str):
    today = timezone.localdate().strftime("%Y%m%d")
    suffix = name.strip()[:1].upper() or "A"
    return f"SHIFT-{today}-{suffix}"


def calculate_expected_cash(shift: Shift) -> Decimal:
    cash_sum = (
        Payment.objects.filter(shift=shift, method=Payment.Method.CASH, status=Payment.Status.PAID)
        .aggregate(total=Sum("amount"))["total"]
        or Decimal("0")
    )
    return shift.opening_cash_amount + cash_sum


def get_current_shift(user=None):
    qs = Shift.objects.filter(status=Shift.Status.OPEN).order_by("-opened_at")
    if user and user.is_authenticated:
        qs = qs.filter(opened_by=user)
    return qs.first()


def audit_shift(*, actor, action_label: str, shift: Shift, before=None, after=None, metadata=None):
    AuditLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        action=AuditLog.Action.SHIFT,
        object_type="Shift",
        object_id=str(shift.id),
        before_data=before,
        after_data=after,
        metadata={"event": action_label, "shift_code": shift.code, **(metadata or {})},
    )


@transaction.atomic
def open_shift(*, name: str, opening_cash_amount: Decimal, user, scheduled_start_time=None, scheduled_end_time=None):
    if not getattr(user, "is_authenticated", False):
        raise ValueError("Vui lòng đăng nhập để mở ca.")
    if Shift.objects.filter(opened_by=user, status=Shift.Status.OPEN).exists():
        raise ValueError("Bạn đang có một ca mở. Vui lòng đóng ca hiện tại trước.")

    code = gen_shift_code(name)
    if Shift.objects.filter(code=code).exists():
        code = f"{code}-{int(timezone.now().timestamp())}"

    shift = Shift.objects.create(
        code=code,
        name=name,
        opened_by=user,
        opened_at=timezone.now(),
        scheduled_start_time=scheduled_start_time,
        scheduled_end_time=scheduled_end_time,
        opening_cash_amount=opening_cash_amount,
        status=Shift.Status.OPEN,
    )
    audit_shift(
        actor=user,
        action_label="OPEN_SHIFT",
        shift=shift,
        after={"status": shift.status, "opening_cash_amount": str(shift.opening_cash_amount)},
    )
    return shift


@transaction.atomic
def close_shift(*, shift: Shift, counted_cash_amount: Decimal, variance_reason: str, user=None):
    if shift.status == Shift.Status.CLOSED:
        raise ValueError("Ca này đã được đóng trước đó.")
    if shift.status == Shift.Status.PENDING_APPROVAL:
        raise ValueError("Ca này đang chờ quản lý duyệt, không thể gửi lại.")
    if hasattr(shift, "close_record"):
        raise ValueError("Ca này đã có biên bản đóng ca.")
    if user and getattr(user, "is_authenticated", False) and shift.opened_by_id and shift.opened_by_id != user.id:
        raise ValueError("Bạn chỉ có thể đóng ca do chính mình mở.")

    expected = calculate_expected_cash(shift)
    variance = counted_cash_amount - expected
    if variance != 0 and not variance_reason.strip():
        raise ValueError("Vui lòng nhập lý do chênh lệch khi số tiền thực đếm không khớp.")

    close_status = ShiftClose.Status.BALANCED if variance == 0 else ShiftClose.Status.PENDING_APPROVAL
    old_status = shift.status
    shift.status = Shift.Status.CLOSED if variance == 0 else Shift.Status.PENDING_APPROVAL
    shift.save(update_fields=["status", "updated_at"])

    close_record = ShiftClose.objects.create(
        shift=shift,
        closed_by=user if getattr(user, "is_authenticated", False) else None,
        closed_at=timezone.now(),
        expected_cash_amount=expected,
        counted_cash_amount=counted_cash_amount,
        variance_amount=variance,
        variance_reason=variance_reason,
        status=close_status,
    )
    audit_shift(
        actor=user,
        action_label="SUBMIT_SHIFT_CLOSE" if variance else "CLOSE_SHIFT_BALANCED",
        shift=shift,
        before={"status": old_status},
        after={
            "status": shift.status,
            "close_status": close_record.status,
            "expected_cash_amount": str(expected),
            "counted_cash_amount": str(counted_cash_amount),
            "variance_amount": str(variance),
        },
    )
    return close_record


def _validate_pending_close(close_record: ShiftClose):
    if close_record.status != ShiftClose.Status.PENDING_APPROVAL:
        raise ValueError("Chỉ có thể xử lý các ca đang chờ duyệt.")


@transaction.atomic
def approve_shift_close(*, close_record: ShiftClose, manager_note: str = "", user=None):
    _validate_pending_close(close_record)
    before = {"status": close_record.status, "shift_status": close_record.shift.status}
    close_record.status = ShiftClose.Status.APPROVED
    close_record.manager_note = manager_note.strip()
    close_record.approved_by = user if getattr(user, "is_authenticated", False) else None
    close_record.approved_at = timezone.now()
    close_record.save(update_fields=["status", "manager_note", "approved_by", "approved_at", "updated_at"])

    shift = close_record.shift
    shift.status = Shift.Status.CLOSED
    shift.save(update_fields=["status", "updated_at"])
    audit_shift(
        actor=user,
        action_label="APPROVE_SHIFT_CLOSE",
        shift=shift,
        before=before,
        after={"status": close_record.status, "shift_status": shift.status, "manager_note": close_record.manager_note},
        metadata={"close_id": close_record.id, "variance_amount": str(close_record.variance_amount)},
    )
    return close_record


@transaction.atomic
def reject_shift_close(*, close_record: ShiftClose, manager_note: str, user=None):
    _validate_pending_close(close_record)
    if not manager_note.strip():
        raise ValueError("Vui lòng nhập ghi chú khi từ chối.")

    before = {"status": close_record.status, "shift_status": close_record.shift.status}
    close_record.status = ShiftClose.Status.REJECTED
    close_record.manager_note = manager_note.strip()
    close_record.approved_by = user if getattr(user, "is_authenticated", False) else None
    close_record.approved_at = timezone.now()
    close_record.save(update_fields=["status", "manager_note", "approved_by", "approved_at", "updated_at"])

    # Shift remains pending so receptionist/manager can keep tracking the rejected discrepancy.
    shift = close_record.shift
    shift.status = Shift.Status.PENDING_APPROVAL
    shift.save(update_fields=["status", "updated_at"])
    audit_shift(
        actor=user,
        action_label="REJECT_SHIFT_CLOSE",
        shift=shift,
        before=before,
        after={"status": close_record.status, "shift_status": shift.status, "manager_note": close_record.manager_note},
        metadata={"close_id": close_record.id, "variance_amount": str(close_record.variance_amount)},
    )
    return close_record
