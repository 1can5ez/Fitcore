"""
Entitlement Service — FitCore business logic.

RULE: Không bao giờ cập nhật remaining_qty trực tiếp.
      Mọi biến động phải đi qua _apply_ledger().
"""

from django.db import transaction

from .models import (
    Entitlement,
    EntitlementStatus,
    EntitlementType,
    LedgerAction,
    UsageLedger,
)


class EntitlementError(Exception):
    """Raised khi vi phạm business rule."""


_USE_ACTION_MAP: dict[str, str] = {
    EntitlementType.PT_SESSION: LedgerAction.USE_PT_SESSION,
    EntitlementType.GROUP_CLASS: LedgerAction.USE_GROUP_CLASS,
    EntitlementType.BODY_METRICS: LedgerAction.USE_BODY_METRICS,
    EntitlementType.GUEST_PASS: LedgerAction.USE_GUEST_PASS,
}


def _actor_user(user):
    return user if getattr(user, "is_authenticated", False) else None


@transaction.atomic
def use_entitlement(
    entitlement: Entitlement,
    actor_name: str,
    reason: str = "",
    reference_type: str = "",
    reference_id: str = "",
    created_by=None,
) -> tuple[Entitlement, UsageLedger]:
    if entitlement.entitlement_type == EntitlementType.GYM_ACCESS:
        raise EntitlementError("GYM_ACCESS được đo theo thời hạn, không trừ từng lần qua use_entitlement.")

    _assert_usable(entitlement)

    action = _USE_ACTION_MAP.get(entitlement.entitlement_type)
    if action is None:
        raise EntitlementError(f"Không hỗ trợ use cho loại {entitlement.entitlement_type}.")

    return _apply_ledger(
        entitlement=entitlement,
        action=action,
        delta=-1,
        actor_name=actor_name,
        reason=reason,
        reference_type=reference_type,
        reference_id=reference_id,
        created_by=created_by,
    )


@transaction.atomic
def grant_entitlement(
    entitlement: Entitlement,
    qty: int,
    actor_name: str,
    reason: str,
    reference_type: str = "",
    reference_id: str = "",
    action: str = LedgerAction.MANUAL_GRANT,
    created_by=None,
) -> tuple[Entitlement, UsageLedger]:
    if qty <= 0:
        raise EntitlementError("Số lượng cấp phải lớn hơn 0.")
    if action in (LedgerAction.MANUAL_GRANT, LedgerAction.MANUAL_ADJUSTMENT) and not reason:
        raise EntitlementError("Lý do (reason) bắt buộc cho điều chỉnh thủ công.")

    return _apply_ledger(
        entitlement=entitlement,
        action=action,
        delta=qty,
        actor_name=actor_name,
        reason=reason,
        reference_type=reference_type,
        reference_id=reference_id,
        created_by=created_by,
    )


@transaction.atomic
def manual_adjustment(
    entitlement: Entitlement,
    delta: int,
    actor_name: str,
    reason: str,
    reference_type: str = "",
    reference_id: str = "",
    created_by=None,
) -> tuple[Entitlement, UsageLedger]:
    if not reason:
        raise EntitlementError("Lý do (reason) bắt buộc cho MANUAL_ADJUSTMENT.")

    return _apply_ledger(
        entitlement=entitlement,
        action=LedgerAction.MANUAL_ADJUSTMENT,
        delta=delta,
        actor_name=actor_name,
        reason=reason,
        reference_type=reference_type,
        reference_id=reference_id,
        created_by=created_by,
    )


@transaction.atomic
def refund_reversal(
    entitlement: Entitlement,
    delta: int,
    actor_name: str,
    reason: str,
    reference_type: str,
    reference_id: str,
    created_by=None,
) -> tuple[Entitlement, UsageLedger]:
    if not reference_type or not reference_id:
        raise EntitlementError("reference_type và reference_id bắt buộc cho REFUND_REVERSAL.")

    return _apply_ledger(
        entitlement=entitlement,
        action=LedgerAction.REFUND_REVERSAL,
        delta=delta,
        actor_name=actor_name,
        reason=reason,
        reference_type=reference_type,
        reference_id=reference_id,
        created_by=created_by,
    )


@transaction.atomic
def freeze_entitlement(
    entitlement: Entitlement,
    actor_name: str,
    reason: str = "",
    created_by=None,
) -> tuple[Entitlement, UsageLedger]:
    entitlement.status = EntitlementStatus.FROZEN
    entitlement.save(update_fields=["status", "updated_at"])

    ledger = UsageLedger.objects.create(
        entitlement=entitlement,
        action=LedgerAction.FREEZE_HOLD,
        delta=0,
        balance_before=entitlement.remaining_qty,
        balance_after=entitlement.remaining_qty,
        actor_name=actor_name,
        created_by=_actor_user(created_by),
        reason=reason,
    )
    return entitlement, ledger


@transaction.atomic
def grant_from_plan(
    entitlement: Entitlement,
    qty: int,
    actor_name: str = "System",
    reference_type: str = "INVOICE",
    reference_id: str = "",
    created_by=None,
) -> tuple[Entitlement, UsageLedger]:
    return _apply_ledger(
        entitlement=entitlement,
        action=LedgerAction.GRANT_FROM_PLAN,
        delta=qty,
        actor_name=actor_name,
        reason=f"Sinh từ gói {reference_id}",
        reference_type=reference_type,
        reference_id=reference_id,
        created_by=created_by,
    )


def _assert_usable(entitlement: Entitlement) -> None:
    if entitlement.status == EntitlementStatus.FROZEN:
        raise EntitlementError("Quyền lợi đang bị đóng băng (FROZEN), không thể sử dụng.")
    if entitlement.status == EntitlementStatus.EXHAUSTED:
        raise EntitlementError("Quyền lợi đã hết (EXHAUSTED).")
    if entitlement.status == EntitlementStatus.EXPIRED:
        raise EntitlementError("Quyền lợi đã hết hạn (EXPIRED).")


@transaction.atomic
def _apply_ledger(
    entitlement: Entitlement,
    action: str,
    delta: int,
    actor_name: str,
    reason: str = "",
    reference_type: str = "",
    reference_id: str = "",
    created_by=None,
) -> tuple[Entitlement, UsageLedger]:
    balance_before = entitlement.remaining_qty
    balance_after = balance_before + delta

    if balance_after < 0:
        raise EntitlementError(f"Không đủ quyền lợi. Còn lại: {balance_before}, yêu cầu trừ: {abs(delta)}.")

    ledger = UsageLedger.objects.create(
        entitlement=entitlement,
        action=action,
        delta=delta,
        balance_before=balance_before,
        balance_after=balance_after,
        actor_name=actor_name,
        created_by=_actor_user(created_by),
        reason=reason,
        reference_type=reference_type,
        reference_id=reference_id,
    )

    if delta > 0:
        entitlement.total_qty += delta
        entitlement.remaining_qty += delta
    elif delta < 0:
        entitlement.used_qty += abs(delta)
        entitlement.remaining_qty -= abs(delta)

    entitlement.refresh_status()
    entitlement.save(update_fields=["total_qty", "used_qty", "remaining_qty", "status", "updated_at"])
    return entitlement, ledger
