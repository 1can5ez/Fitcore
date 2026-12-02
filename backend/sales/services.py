from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from entitlements.models import Entitlement, EntitlementStatus, LedgerAction, SourceType, UsageLedger
from shifts.services import get_current_shift

from .models import AuditLog, Invoice, InvoiceItem, Member, MemberPackage, MembershipFreezeEndRequest, MembershipFreezeRequest, Payment, Plan

STATUS_LABELS = {"PAID": "Thanh toán hoàn tất", "PARTIAL": "Thanh toán một phần", "UNPAID": "Chưa thanh toán", "ACTIVE": "Đang hoạt động", "PENDING": "Chờ thanh toán"}
BENEFIT_LABELS = {"GYM_ACCESS": "Vào phòng tập", "PT_SESSION": "Buổi tập với PT", "GROUP_CLASS": "Lớp nhóm", "BODY_METRICS": "Lần đo chỉ số cơ thể"}


PLAN_KIND_TO_ITEM_TYPE = {
    Plan.PlanKind.MEMBERSHIP: InvoiceItem.ItemType.PACKAGE,
    Plan.PlanKind.PT_PACKAGE: InvoiceItem.ItemType.PT_PACKAGE,
    Plan.PlanKind.GROUP_CLASS_PACKAGE: InvoiceItem.ItemType.GROUP_CLASS,
    Plan.PlanKind.ADDON: InvoiceItem.ItemType.OTHER,
}


def _actor_name(user=None, fallback: str = "System") -> str:
    if user is not None and getattr(user, "is_authenticated", False):
        return user.get_full_name() or getattr(user, "username", "") or fallback
    return fallback


def _next_invoice_code() -> str:
    today = timezone.localdate().strftime("%Y%m%d")
    prefix = f"INV-{today}-"
    latest = Invoice.objects.filter(invoice_code__startswith=prefix).order_by("-invoice_code").values_list("invoice_code", flat=True).first()
    seq = 1
    if latest:
        try:
            seq = int(str(latest).split("-")[-1]) + 1
        except (TypeError, ValueError):
            seq = 1
    return f"{prefix}{seq:04d}"


def _next_payment_code() -> str:
    today = timezone.localdate().strftime("%Y%m%d")
    prefix = f"PAY-{today}-"
    latest = Payment.objects.filter(payment_code__startswith=prefix).order_by("-payment_code").values_list("payment_code", flat=True).first()
    seq = 1
    if latest:
        try:
            seq = int(str(latest).split("-")[-1]) + 1
        except (TypeError, ValueError):
            seq = 1
    return f"{prefix}{seq:04d}"


def _write_audit(*, actor=None, action: str, object_type: str, object_id: str = "", before=None, after=None, metadata=None):
    try:
        return AuditLog.objects.create(
            actor=actor if getattr(actor, "is_authenticated", False) else None,
            action=action,
            object_type=object_type,
            object_id=str(object_id or ""),
            before_data=before,
            after_data=after,
            metadata=metadata or {},
        )
    except Exception:
        return None




ACTION_LABELS_BY_KIND = {
    Plan.PlanKind.PT_PACKAGE: "Nạp thêm buổi PT",
    Plan.PlanKind.GROUP_CLASS_PACKAGE: "Nạp thêm lớp nhóm",
    Plan.PlanKind.ADDON: "Mua dịch vụ bổ sung",
}


def get_action_label(plan: Plan, *, has_active_or_future_membership: bool = False) -> str:
    if plan.plan_kind == Plan.PlanKind.MEMBERSHIP:
        return "Gia hạn gói hội viên" if has_active_or_future_membership else "Mua gói hội viên"
    return ACTION_LABELS_BY_KIND.get(plan.plan_kind, "Mua dịch vụ bổ sung")
def _invoice_remaining(invoice: Invoice) -> Decimal:
    return max(Decimal(invoice.total_amount) - Decimal(invoice.paid_amount), Decimal("0"))


def get_member_outstanding_invoices(member: Member):
    invoices = member.invoices.all().order_by("created_at", "id")
    result = []
    for invoice in invoices:
        remaining = _invoice_remaining(invoice)
        if remaining > 0:
            result.append({"invoice": invoice, "remaining_amount": remaining})
    return result


def calculate_member_debt(member: Member) -> Decimal:
    invoice_debt = sum((row["remaining_amount"] for row in get_member_outstanding_invoices(member)), Decimal("0"))
    legacy_debt = Decimal(member.debt_amount or 0)
    if legacy_debt < 0:
        legacy_debt = Decimal("0")
    return invoice_debt + legacy_debt


def ensure_legacy_debt_invoice(member: Member):
    legacy_amount = Decimal(member.debt_amount or 0)
    if legacy_amount <= 0:
        return

    existing = member.invoices.filter(
        status__in=[Invoice.Status.UNPAID, Invoice.Status.PARTIAL],
        items__item_type=InvoiceItem.ItemType.OTHER,
        items__name="Dư nợ đầu kỳ",
    ).distinct().exists()
    if not existing:
        invoice = Invoice.objects.create(
            invoice_code=_next_invoice_code(),
            member=member,
            total_amount=legacy_amount,
            paid_amount=0,
            balance_amount=legacy_amount,
            status=Invoice.Status.UNPAID,
            note="Dư nợ đầu kỳ",
        )
        InvoiceItem.objects.create(
            invoice=invoice,
            item_type=InvoiceItem.ItemType.OTHER,
            name="Dư nợ đầu kỳ",
            quantity=1,
            unit_price=legacy_amount,
            line_total=legacy_amount,
            note="Chuẩn hóa công nợ lịch sử",
        )
    member.debt_amount = 0
    member.save(update_fields=["debt_amount"])


def finalize_paid_invoice(invoice: Invoice, actor_name: str = "Receptionist", user=None):
    """Activate pending packages and grant entitlements after an invoice is fully paid."""
    if invoice.status != Invoice.Status.PAID:
        return
    package_items = invoice.items.filter(plan__isnull=False).select_related("plan")
    for item in package_items:
        member_package = (
            MemberPackage.objects.filter(member=invoice.member, plan=item.plan, status=MemberPackage.Status.PENDING, invoice=invoice)
            .order_by("id")
            .first()
        ) or (
            MemberPackage.objects.filter(
                member=invoice.member,
                plan=item.plan,
                status=MemberPackage.Status.PENDING,
                invoice__isnull=True,
            )
            .order_by("id")
            .first()
        )
        if not member_package:
            continue
        member_package.status = MemberPackage.Status.ACTIVE
        member_package.activated_at = timezone.now()
        if not member_package.created_by_id and getattr(user, "is_authenticated", False):
            member_package.created_by = user
        member_package.save(update_fields=["status", "activated_at", "created_by"])
        for benefit in item.plan.benefits.all():
            source_ref = f"member_package:{member_package.id}"
            existed = Entitlement.objects.filter(
                member_code=invoice.member.member_code,
                source_type=SourceType.PLAN,
                source_ref=source_ref,
                entitlement_type=benefit.benefit_type,
            ).exists()
            if existed:
                continue
            entitlement = Entitlement.objects.create(
                member_ref=invoice.member,
                member_package_ref=member_package,
                member_id=str(invoice.member.id),
                member_name=invoice.member.full_name,
                member_code=invoice.member.member_code,
                entitlement_type=benefit.benefit_type,
                source_type=SourceType.PLAN,
                source_ref=source_ref,
                total_qty=benefit.quantity,
                used_qty=0,
                remaining_qty=benefit.quantity,
                unit=benefit.unit,
                status=EntitlementStatus.ACTIVE,
                effective_date=member_package.start_date,
                expiry_date=member_package.end_date,
                note="Cấp quyền lợi sau khi hóa đơn thanh toán đủ",
            )
            UsageLedger.objects.create(
                entitlement=entitlement,
                action=LedgerAction.INITIAL_GRANT,
                delta=benefit.quantity,
                balance_before=0,
                balance_after=benefit.quantity,
                actor_name=actor_name,
                created_by=user if getattr(user, "is_authenticated", False) else None,
                reason="Cấp quyền lợi khi hóa đơn thanh toán đủ",
                reference_type="member_package",
                reference_id=str(member_package.id),
            )


@transaction.atomic
def sell_package(*, member_code: str, paid_amount: Decimal, payment_method: str, sale_mode: str = "FULL", plan_id: int | None = None, line_items: list | None = None, user=None):
    """Create a package invoice at the front desk.

    FULL: collect the full amount and activate package/entitlements immediately.
    PARTIAL: collect part of the amount, keep invoice/package pending until the debt is fully paid.
    DEBT: create an unpaid invoice, keep package pending, no entitlements are granted yet.
    """
    member = Member.objects.get(member_code=member_code)
    if member.status == "ARCHIVED":
        raise ValueError("Hội viên đã được lưu trữ. Vui lòng khôi phục hồ sơ trước khi bán/gia hạn gói.")
    ensure_legacy_debt_invoice(member)
    if calculate_member_debt(member) > 0:
        raise ValueError("Hội viên còn công nợ. Vui lòng thanh toán công nợ trước khi bán/gia hạn gói.")

    incoming_items = line_items or ([{"plan_id": plan_id, "quantity": 1}] if plan_id else [])
    if not incoming_items:
        raise ValueError("Vui lòng chọn ít nhất một gói dịch vụ.")

    computed_items = []
    total = Decimal("0")
    seen_plan_ids = set()
    for raw in incoming_items:
        qty = int(raw.get("quantity", 1))
        if qty != 1:
            raise ValueError("Mỗi gói chỉ được thêm một lần trong hóa đơn hiện tại.")
        plan = Plan.objects.get(id=raw["plan_id"], status="ACTIVE")
        if plan.id in seen_plan_ids:
            raise ValueError(f"Gói {plan.name} đã có trong hóa đơn hiện tại.")
        seen_plan_ids.add(plan.id)
        line_total = Decimal(plan.price) * qty
        total += line_total
        computed_items.append({"plan": plan, "quantity": qty, "unit_price": Decimal(plan.price), "line_total": line_total})

    if total <= 0:
        raise ValueError("Tổng hóa đơn phải lớn hơn 0.")

    paid_amount = Decimal(paid_amount or 0)
    sale_mode = (sale_mode or "FULL").upper()
    if paid_amount > total:
        raise ValueError("Số tiền thu không được vượt quá tổng hóa đơn.")
    if sale_mode == "FULL" and paid_amount != total:
        raise ValueError("Thanh toán đủ cần thu đúng bằng tổng hóa đơn.")
    if sale_mode == "PARTIAL" and not (Decimal("0") < paid_amount < total):
        raise ValueError("Thanh toán một phần cần thu lớn hơn 0 và nhỏ hơn tổng hóa đơn.")
    if sale_mode == "DEBT" and paid_amount != Decimal("0"):
        raise ValueError("Ghi công nợ không thu tiền tại thời điểm lập hóa đơn.")
    if sale_mode not in {"FULL", "PARTIAL", "DEBT"}:
        raise ValueError("Hình thức thu tiền không hợp lệ.")

    shift = None
    if paid_amount > 0 and payment_method == Payment.Method.CASH:
        shift = get_current_shift(user)
        if not shift or shift.status != "OPEN":
            raise ValueError("Chưa có ca thu ngân đang mở.")

    invoice_status = Invoice.Status.PAID if paid_amount == total else Invoice.Status.PARTIAL if paid_amount > 0 else Invoice.Status.UNPAID
    balance_amount = total - paid_amount
    invoice = Invoice.objects.create(
        invoice_code=_next_invoice_code(),
        member=member,
        total_amount=total,
        discount_amount=0,
        paid_amount=paid_amount,
        balance_amount=balance_amount,
        status=invoice_status,
        created_by=user if getattr(user, "is_authenticated", False) else None,
        due_date=timezone.localdate() + timedelta(days=7) if balance_amount > 0 else None,
        note="Bán/gia hạn gói tại quầy" if invoice_status == Invoice.Status.PAID else "Bán/gia hạn gói tại quầy - chờ thanh toán đủ để kích hoạt quyền lợi",
    )

    today = timezone.localdate()
    latest_membership = (
        member.packages.filter(
            status=MemberPackage.Status.ACTIVE,
            plan__plan_kind=Plan.PlanKind.MEMBERSHIP,
            end_date__gte=today,
        )
        .order_by("-end_date")
        .first()
    )
    membership_cursor = latest_membership.end_date + timedelta(days=1) if latest_membership else today

    created_packages = []
    for item in computed_items:
        plan = item["plan"]
        action_label = get_action_label(plan, has_active_or_future_membership=bool(latest_membership))
        InvoiceItem.objects.create(
            invoice=invoice,
            plan=plan,
            item_type=PLAN_KIND_TO_ITEM_TYPE.get(plan.plan_kind, InvoiceItem.ItemType.OTHER),
            name=plan.name,
            quantity=item["quantity"],
            unit_price=item["unit_price"],
            line_total=item["line_total"],
            note=action_label,
        )
        if plan.plan_kind == Plan.PlanKind.MEMBERSHIP:
            start_date = membership_cursor
            end_date = start_date + timedelta(days=plan.duration_days - 1)
            membership_cursor = end_date + timedelta(days=1)
        else:
            start_date = today
            end_date = start_date + timedelta(days=plan.duration_days - 1)
        created_packages.append(MemberPackage.objects.create(
            member=member,
            plan=plan,
            invoice=invoice,
            start_date=start_date,
            end_date=end_date,
            status=MemberPackage.Status.PENDING,
            created_by=user if getattr(user, "is_authenticated", False) else None,
        ))

    payment = None
    if paid_amount > 0:
        payment = Payment.objects.create(
            payment_code=_next_payment_code(),
            invoice=invoice,
            amount=paid_amount,
            method=payment_method,
            status=Payment.Status.PAID,
            collected_by=user if getattr(user, "is_authenticated", False) else None,
            shift=shift if payment_method == Payment.Method.CASH else None,
            shift_label=shift.name if shift else "",
            note="Thanh toán đủ hóa đơn bán gói" if invoice_status == Invoice.Status.PAID else "Thanh toán một phần hóa đơn bán gói",
        )

    if invoice.status == Invoice.Status.PAID:
        finalize_paid_invoice(invoice, actor_name=_actor_name(user, "Receptionist"), user=user)
    entitlements_qs = Entitlement.objects.filter(member_package_ref__in=created_packages)
    granted = [{"benefit_type": e.entitlement_type, "display_label": BENEFIT_LABELS.get(e.entitlement_type, e.entitlement_type), "quantity": e.total_qty, "unit": e.unit} for e in entitlements_qs]

    _write_audit(
        actor=user,
        action=AuditLog.Action.SALE_PACKAGE,
        object_type="Invoice",
        object_id=invoice.invoice_code or invoice.id,
        after={"invoice_id": invoice.id, "invoice_code": invoice.invoice_code, "member_code": member.member_code, "total_amount": str(total), "paid_amount": str(paid_amount), "balance_amount": str(balance_amount), "payment_method": payment_method, "sale_mode": sale_mode, "invoice_status": invoice.status},
        metadata={"payment_id": payment.id if payment else None, "payment_code": payment.payment_code if payment else "", "member_package_ids": [p.id for p in created_packages], "entitlement_count": entitlements_qs.count(), "debt_created": str(balance_amount)},
    )

    return {
        "invoice_id": invoice.id,
        "invoice_code": invoice.invoice_code,
        "invoice_status": invoice.status,
        "invoice_status_label": STATUS_LABELS[invoice.status],
        "member_package_status": MemberPackage.Status.ACTIVE if invoice.status == Invoice.Status.PAID else MemberPackage.Status.PENDING,
        "member_package_status_label": STATUS_LABELS[MemberPackage.Status.ACTIVE if invoice.status == Invoice.Status.PAID else MemberPackage.Status.PENDING],
        "payment_note": "Gắn với ca đang mở" if payment and payment_method == Payment.Method.CASH else "Không tính vào tiền mặt trong ca" if payment else "Chưa thu tiền, hóa đơn được đưa vào công nợ",
        "payment_id": payment.id if payment else None,
        "payment_code": payment.payment_code if payment else "",
        "paid_amount": paid_amount,
        "balance_amount": balance_amount,
        "sale_mode": sale_mode,
        "entitlements": granted,
        "ledger_note": "Cấp quyền lợi ban đầu qua lịch sử quyền lợi" if invoice.status == Invoice.Status.PAID else "Quyền lợi sẽ tự cấp sau khi hóa đơn được thanh toán đủ",
    }


@transaction.atomic
def pay_member_debt(*, member_code: str, amount: Decimal, payment_method: str, note: str = "", user=None, invoice_id: int | None = None):
    member = Member.objects.get(member_code=member_code)
    ensure_legacy_debt_invoice(member)
    outstanding = get_member_outstanding_invoices(member)
    if invoice_id is not None:
        outstanding = [row for row in outstanding if row["invoice"].id == invoice_id]
        if not outstanding:
            raise ValueError("Không tìm thấy hóa đơn còn nợ của hội viên.")
    total_debt = sum((row["remaining_amount"] for row in outstanding), Decimal("0"))
    if total_debt <= 0:
        raise ValueError("Hội viên hiện không có công nợ để thanh toán.")
    if amount <= 0:
        raise ValueError("Số tiền thu phải lớn hơn 0.")
    if amount > total_debt:
        raise ValueError("Số tiền thu không được vượt quá công nợ hiện tại.")

    shift = None
    if payment_method == Payment.Method.CASH:
        shift = get_current_shift(user)
        if not shift or shift.status != "OPEN":
            raise ValueError("Chưa có ca thu ngân đang mở.")

    remaining_allocate = Decimal(amount)
    payment_rows = []
    for row in outstanding:
        if remaining_allocate <= 0:
            break
        invoice = row["invoice"]
        allocate = min(remaining_allocate, row["remaining_amount"])
        payment = Payment.objects.create(
            payment_code=_next_payment_code(),
            invoice=invoice,
            amount=allocate,
            method=payment_method,
            status=Payment.Status.PAID,
            collected_by=user if getattr(user, "is_authenticated", False) else None,
            shift=shift if payment_method == Payment.Method.CASH else None,
            shift_label=shift.name if shift else "",
            note=note or "Thanh toán công nợ",
        )
        invoice.paid_amount = Decimal(invoice.paid_amount) + allocate
        invoice.balance_amount = max(Decimal(invoice.total_amount) - Decimal(invoice.paid_amount), Decimal("0"))
        invoice.status = Invoice.Status.PAID if Decimal(invoice.paid_amount) >= Decimal(invoice.total_amount) else Invoice.Status.PARTIAL
        invoice.save(update_fields=["paid_amount", "balance_amount", "status"])
        if invoice.status == Invoice.Status.PAID:
            finalize_paid_invoice(invoice, actor_name=_actor_name(user, "Receptionist"), user=user)
        payment_rows.append({"payment_id": payment.id, "payment_code": payment.payment_code, "invoice_id": invoice.id, "invoice_code": invoice.invoice_code or f"INV-{invoice.id}", "allocated_amount": str(allocate)})
        remaining_allocate -= allocate
    total_debt_after = calculate_member_debt(member)
    _write_audit(
        actor=user,
        action=AuditLog.Action.RECORD_PAYMENT,
        object_type="MemberDebt",
        object_id=member.member_code,
        after={"member_code": member.member_code, "paid_amount": str(amount), "remaining_debt": str(total_debt_after), "payment_method": payment_method},
        metadata={"payments": payment_rows},
    )

    return {
        "message": "Đã ghi nhận thanh toán công nợ.",
        "member_code": member.member_code,
        "paid_amount": amount,
        "remaining_debt": total_debt_after,
        "payments": payment_rows,
    }


FREEZE_STATUS_LABELS = {
    MembershipFreezeRequest.Status.PENDING: "Chờ duyệt",
    MembershipFreezeRequest.Status.APPROVED: "Đã duyệt",
    MembershipFreezeRequest.Status.REJECTED: "Đã từ chối",
    MembershipFreezeRequest.Status.ACTIVE: "Đang bảo lưu",
    MembershipFreezeRequest.Status.ENDED: "Đã kết thúc",
    MembershipFreezeRequest.Status.CANCELLED: "Đã hủy",
}

def get_member_freezable_membership_packages(member: Member):
    today = timezone.localdate()
    return MemberPackage.objects.filter(
        member=member,
        plan__plan_kind=Plan.PlanKind.MEMBERSHIP,
        status=MemberPackage.Status.ACTIVE,
        start_date__lte=today,
        end_date__gte=today,
    ).select_related("plan").order_by("start_date", "id")


def create_freeze_request(*, member: Member, member_package: MemberPackage, start_date, end_date, reason: str, note: str = "", actor=None):
    if member_package.member_id != member.id:
        raise ValueError("Gói được chọn không thuộc hội viên này.")
    if member_package.plan.plan_kind != Plan.PlanKind.MEMBERSHIP:
        raise ValueError("Chỉ có thể bảo lưu gói hội viên.")
    if member_package.status != MemberPackage.Status.ACTIVE:
        raise ValueError("Chỉ có thể bảo lưu gói đang hoạt động.")
    if start_date > end_date:
        raise ValueError("Ngày bắt đầu không được sau ngày kết thúc.")
    if not reason.strip():
        raise ValueError("Vui lòng nhập lý do bảo lưu.")
    overlaps = MembershipFreezeRequest.objects.filter(
        member_package=member_package,
        status__in=[MembershipFreezeRequest.Status.PENDING, MembershipFreezeRequest.Status.APPROVED, MembershipFreezeRequest.Status.ACTIVE],
        start_date__lte=end_date,
        end_date__gte=start_date,
    ).exists()
    if overlaps:
        raise ValueError("Khoảng ngày bảo lưu bị trùng với yêu cầu hiện có.")
    freeze_days = (end_date - start_date).days + 1
    return MembershipFreezeRequest.objects.create(member=member, member_package=member_package, start_date=start_date, end_date=end_date, freeze_days=freeze_days, reason=reason.strip(), note=note or "", status=MembershipFreezeRequest.Status.PENDING, requested_by=actor if getattr(actor, 'is_authenticated', False) else None)

@transaction.atomic
def approve_freeze_request(*, freeze_request: MembershipFreezeRequest, actor):
    if freeze_request.status != MembershipFreezeRequest.Status.PENDING:
        raise ValueError("Yêu cầu không còn ở trạng thái chờ duyệt.")
    today = timezone.localdate()
    freeze_request.status = MembershipFreezeRequest.Status.ACTIVE if freeze_request.start_date <= today <= freeze_request.end_date else MembershipFreezeRequest.Status.APPROVED
    freeze_request.approved_by = actor
    freeze_request.approved_at = timezone.now()
    freeze_request.save(update_fields=["status","approved_by","approved_at","updated_at"])

    package = freeze_request.member_package
    package.end_date = package.end_date + timedelta(days=freeze_request.freeze_days)
    if freeze_request.status == MembershipFreezeRequest.Status.ACTIVE:
        package.status = MemberPackage.Status.FROZEN
        package.save(update_fields=["end_date","status"])
        freeze_request.member.status = "FROZEN"
        freeze_request.member.save(update_fields=["status"])
    else:
        package.save(update_fields=["end_date"])

    for ent in Entitlement.objects.filter(source_ref=f"member_package:{package.id}"):
        if ent.expiry_date:
            ent.expiry_date = ent.expiry_date + timedelta(days=freeze_request.freeze_days)
            ent.save(update_fields=["expiry_date"])
    return freeze_request

def reject_freeze_request(*, freeze_request: MembershipFreezeRequest, actor, note: str = ""):
    if freeze_request.status != MembershipFreezeRequest.Status.PENDING:
        raise ValueError("Yêu cầu không còn ở trạng thái chờ duyệt.")
    freeze_request.status = MembershipFreezeRequest.Status.REJECTED
    freeze_request.rejected_by = actor
    freeze_request.rejected_at = timezone.now()
    if note:
        freeze_request.note = note
    freeze_request.save(update_fields=["status","rejected_by","rejected_at","note","updated_at"])
    return freeze_request


FREEZE_END_STATUS_LABELS = {MembershipFreezeEndRequest.Status.PENDING: "Chờ duyệt", MembershipFreezeEndRequest.Status.APPROVED: "Đã duyệt", MembershipFreezeEndRequest.Status.REJECTED: "Đã từ chối"}

def create_freeze_end_request(*, freeze_request: MembershipFreezeRequest, requested_end_date, note: str = "", actor=None):
    if freeze_request.status not in [MembershipFreezeRequest.Status.APPROVED, MembershipFreezeRequest.Status.ACTIVE]:
        raise ValueError("Chỉ có thể mở lại sớm khi bảo lưu đã được duyệt hoặc đang hiệu lực.")
    if requested_end_date < freeze_request.start_date:
        raise ValueError("Ngày mở lại phải từ ngày bắt đầu bảo lưu.")
    if requested_end_date > freeze_request.end_date:
        raise ValueError("Ngày mở lại không được sau ngày kết thúc bảo lưu.")
    if freeze_request.end_requests.filter(status=MembershipFreezeEndRequest.Status.PENDING).exists():
        raise ValueError("Đã có yêu cầu mở lại gói chờ duyệt.")
    return MembershipFreezeEndRequest.objects.create(freeze_request=freeze_request, requested_end_date=requested_end_date, note=note or "", status=MembershipFreezeEndRequest.Status.PENDING, requested_by=actor if getattr(actor, "is_authenticated", False) else None)

@transaction.atomic
def approve_freeze_end_request(*, end_request: MembershipFreezeEndRequest, actor):
    if end_request.status != MembershipFreezeEndRequest.Status.PENDING:
        raise ValueError("Yêu cầu mở lại không còn ở trạng thái chờ duyệt.")
    fr = end_request.freeze_request
    actual_freeze_days = (end_request.requested_end_date - fr.start_date).days + 1
    unused_days = max(fr.freeze_days - actual_freeze_days, 0)
    if unused_days > 0:
        pkg = fr.member_package
        pkg.end_date = pkg.end_date - timedelta(days=unused_days)
        pkg.status = MemberPackage.Status.ACTIVE
        pkg.save(update_fields=["end_date","status"])
        for ent in Entitlement.objects.filter(source_ref=f"member_package:{pkg.id}"):
            if ent.expiry_date:
                ent.expiry_date = ent.expiry_date - timedelta(days=unused_days)
                ent.save(update_fields=["expiry_date"])
        fr.member.status = "ACTIVE"
        fr.member.save(update_fields=["status"])
    fr.status = MembershipFreezeRequest.Status.ENDED
    fr.ended_at = timezone.now()
    fr.ended_by = actor
    fr.note = ((fr.note + "\n") if fr.note else "") + f"Kết thúc sớm ngày {end_request.requested_end_date}"
    fr.save(update_fields=["status","ended_at","ended_by","note","updated_at"])

    end_request.status = MembershipFreezeEndRequest.Status.APPROVED
    end_request.approved_by = actor
    end_request.approved_at = timezone.now()
    end_request.save(update_fields=["status","approved_by","approved_at","updated_at"])
    return end_request

def reject_freeze_end_request(*, end_request: MembershipFreezeEndRequest, actor, note: str = ""):
    if end_request.status != MembershipFreezeEndRequest.Status.PENDING:
        raise ValueError("Yêu cầu mở lại không còn ở trạng thái chờ duyệt.")
    if not (note or "").strip():
        raise ValueError("Vui lòng nhập lý do từ chối.")
    end_request.status = MembershipFreezeEndRequest.Status.REJECTED
    end_request.rejected_by = actor
    end_request.rejected_at = timezone.now()
    if note:
        end_request.note = note
    end_request.save(update_fields=["status","rejected_by","rejected_at","note","updated_at"])
    return end_request
