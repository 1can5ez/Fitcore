from django.db import IntegrityError, transaction
from django.db import OperationalError, ProgrammingError
from django.db.models import Count, F, Q, Sum, Exists, OuterRef, Subquery, DecimalField
from django.db.models.functions import Coalesce
from math import ceil
from django.utils import timezone
from django.contrib.auth.models import User
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework import status

from attendance.models import AttendanceLog
from entitlements.models import Entitlement
from shifts.models import Shift
from .models import CareTicket, Invoice, Member, MemberAuditLog, MemberPackage, MembershipFreezeEndRequest, MembershipFreezeRequest, Payment, Plan
from .serializers import ManagerPlanUpsertSerializer, MemberBasicUpsertSerializer, MemberListSerializer, MemberSerializer, PayDebtInputSerializer, PlanSerializer, SellPackageInputSerializer
from .services import calculate_member_debt, get_member_freezable_membership_packages, get_member_outstanding_invoices, pay_member_debt, sell_package
from fitcore.permissions import IsManager, IsReceptionistOrManager

try:
    from bookings.models import Booking
except Exception:  # bookings app might be unavailable in some envs
    Booking = None

STATUS_LABELS = {"ACTIVE": "Đang hoạt động", "PENDING": "Chờ thanh toán", "EXPIRED": "Đã hết hạn", "FROZEN": "Đang tạm ngưng", "ARCHIVED": "Đã lưu trữ", "INACTIVE": "Ngừng hoạt động"}
INVOICE_STATUS_LABELS = {"PAID": "Thanh toán hoàn tất", "PARTIAL": "Thanh toán một phần", "UNPAID": "Chưa thanh toán"}
ENTITLEMENT_LABELS = {"GYM_ACCESS": "Vào phòng tập", "PT_SESSION": "Buổi tập với PT", "GROUP_CLASS": "Lớp nhóm", "BODY_METRICS": "Lần đo chỉ số cơ thể"}
CHECKIN_LABELS = {"VALID": "Thành công", "REJECTED": "Bị từ chối"}
BOOKING_STATUS_LABELS = {"BOOKED": "Đã đặt", "CANCELLED": "Đã hủy", "COMPLETED": "Hoàn tất", "NO_SHOW": "Vắng mặt"}
PLAN_KIND_LABELS = {
    Plan.PlanKind.MEMBERSHIP: "Gói hội viên",
    Plan.PlanKind.PT_PACKAGE: "Gói PT",
    Plan.PlanKind.GROUP_CLASS_PACKAGE: "Gói lớp nhóm",
    Plan.PlanKind.ADDON: "Gói bổ sung",
}


def _invoice_debt_row(row):
    invoice = row["invoice"]
    remaining = row["remaining_amount"]
    return {
        "id": invoice.id,
        "invoice_id": invoice.id,
        "invoice_code": f"INV-{invoice.id}",
        "total_amount": invoice.total_amount,
        "paid_amount": invoice.paid_amount,
        "debt_amount": remaining,
        "remaining_amount": remaining,
        "status": invoice.status,
        "status_label": INVOICE_STATUS_LABELS.get(invoice.status, invoice.status),
        "created_at": invoice.created_at,
    }


def _freeze_request_row(request_obj):
    if request_obj is None:
        return None
    package = request_obj.member_package
    return {
        "id": request_obj.id,
        "member_package_id": package_id if (package_id := getattr(request_obj, "member_package_id", None)) else None,
        "package_name": package.plan.name if package else "",
        "start_date": request_obj.start_date,
        "end_date": request_obj.end_date,
        "reason": request_obj.reason,
        "note": request_obj.note,
        "status": request_obj.status,
        "status_label": "Đang bảo lưu" if request_obj.status == MembershipFreezeRequest.Status.ACTIVE else "Chờ duyệt" if request_obj.status == MembershipFreezeRequest.Status.PENDING else STATUS_LABELS.get(request_obj.status, request_obj.status),
    }


def _build_freeze_state(member, freezable_packages):
    pending_requests = list(MembershipFreezeRequest.objects.filter(member=member, status=MembershipFreezeRequest.Status.PENDING).select_related("member_package__plan").order_by("-created_at")[:5])
    pending_end_requests = list(MembershipFreezeEndRequest.objects.filter(freeze_request__member=member, status=MembershipFreezeEndRequest.Status.PENDING).select_related("freeze_request").order_by("-created_at")[:5])
    active_freeze = MembershipFreezeRequest.objects.filter(member=member, status=MembershipFreezeRequest.Status.ACTIVE).select_related("member_package__plan").order_by("-created_at").first()
    pending_freeze_request = pending_requests[0] if pending_requests else None
    can_request_freeze = bool(freezable_packages) and not pending_freeze_request and not active_freeze and member.status != Member.Status.ARCHIVED
    if member.status == Member.Status.ARCHIVED:
        block_reason = "Hội viên đã lưu trữ."
    elif pending_freeze_request:
        block_reason = "Đã có yêu cầu bảo lưu chờ duyệt."
    elif active_freeze or member.status == Member.Status.FROZEN:
        block_reason = "Hội viên đang trong thời gian bảo lưu."
    elif not freezable_packages:
        block_reason = "Hội viên chưa có gói hội viên đang hoạt động để bảo lưu."
    else:
        block_reason = None
    return {
        "is_frozen": bool(active_freeze) or member.status == Member.Status.FROZEN,
        "active_freeze": _freeze_request_row(active_freeze),
        "pending_freeze_request": _freeze_request_row(pending_freeze_request),
        "pending_requests": [_freeze_request_row(x) for x in pending_requests],
        "pending_end_requests": [{"id": x.id, "freeze_request_id": x.freeze_request_id, "requested_end_date": x.requested_end_date, "note": x.note, "status_label": "Chờ duyệt"} for x in pending_end_requests],
        "history": [_freeze_request_row(x) for x in MembershipFreezeRequest.objects.filter(member=member).exclude(status=MembershipFreezeRequest.Status.PENDING).select_related("member_package__plan").order_by("-created_at")[:10]],
        "freezable_packages": freezable_packages,
        "can_request_freeze": can_request_freeze,
        "freeze_block_reason": block_reason,
    }


def _membership_state(member: Member):
    today = timezone.localdate()
    current = member.packages.filter(status=MemberPackage.Status.ACTIVE, plan__plan_kind=Plan.PlanKind.MEMBERSHIP, start_date__lte=today, end_date__gte=today).order_by("-end_date").first()
    paid_until = member.packages.filter(status=MemberPackage.Status.ACTIVE, plan__plan_kind=Plan.PlanKind.MEMBERSHIP).order_by("-end_date").values_list("end_date", flat=True).first()
    return current, paid_until




def _next_member_code() -> str:
    for _ in range(5):
        with transaction.atomic():
            last = Member.objects.select_for_update().filter(member_code__regex=r"^FC-\d{6}$").order_by("-member_code").values_list("member_code", flat=True).first()
            next_seq = (int(last.split("-")[1]) + 1) if last else 1
            code = f"FC-{next_seq:06d}"
            if not Member.objects.filter(member_code=code).exists():
                return code
    raise ValueError("Không thể tạo mã hội viên. Vui lòng thử lại.")

def _entitlement_summary(member_code: str, today):
    active_ents = Entitlement.objects.filter(member_code=member_code, status="ACTIVE", remaining_qty__gt=0).filter(Q(expiry_date__isnull=True) | Q(expiry_date__gte=today)).order_by("-created_at")
    aggregated = {}
    gym_expiries = set()
    for ent in active_ents:
        key = (ent.entitlement_type, ent.unit)
        row = aggregated.setdefault(key, {
            "type": ent.entitlement_type,
            "label": ENTITLEMENT_LABELS.get(ent.entitlement_type, "Quyền lợi"),
            "display_label": ENTITLEMENT_LABELS.get(ent.entitlement_type, "Quyền lợi"),
            "total": 0,
            "used": 0,
            "remaining": 0,
            "total_qty": 0,
            "used_qty": 0,
            "remaining_qty": 0,
            "unit": ent.unit,
            "expiry_date": ent.expiry_date,
            "status_label": "Đang hoạt động",
        })
        if ent.entitlement_type == "GYM_ACCESS":
            if ent.expiry_date not in gym_expiries:
                row["total"] += ent.total_qty
                row["used"] += ent.used_qty
                row["remaining"] += ent.remaining_qty
                gym_expiries.add(ent.expiry_date)
        else:
            row["total"] += ent.total_qty
            row["used"] += ent.used_qty
            row["remaining"] += ent.remaining_qty
        row["total_qty"] = row["total"]
        row["used_qty"] = row["used"]
        row["remaining_qty"] = row["remaining"]
        if ent.expiry_date and (row["expiry_date"] is None or ent.expiry_date > row["expiry_date"]):
            row["expiry_date"] = ent.expiry_date
    return sorted(aggregated.values(), key=lambda x: x["display_label"])


def _safe_date(value):
    return value.isoformat() if value else None


def _json_safe(value):
    return value.isoformat() if hasattr(value, "isoformat") else value


def _audit_payload(member: Member):
    return {field: _json_safe(getattr(member, field)) for field in MEMBER_BASIC_FIELDS}


MEMBER_BASIC_FIELDS = ["full_name", "phone", "email", "gender", "birthday", "date_of_birth", "address", "note", "training_goal", "health_note", "emergency_contact_name", "emergency_contact_phone", "source"]


def _audit_log_rows(member: Member, limit=10):
    label_map = {"CREATE": "Tạo hội viên", "UPDATE": "Cập nhật hồ sơ", "ARCHIVE": "Lưu trữ hội viên", "RESTORE": "Khôi phục hội viên", "NOTE": "Ghi chú", "STATUS_CHANGE": "Đổi trạng thái"}
    return [{"id": log.id, "action": log.action, "action_label": label_map.get(log.action, log.action), "actor_name": (log.actor.get_full_name() or log.actor.username) if log.actor else "Hệ thống", "old_values": log.old_values, "new_values": log.new_values, "note": log.note, "created_at": log.created_at} for log in member.audit_logs.select_related("actor").order_by("-created_at", "-id")[:limit]]


def _member_list_row(member: Member, today):
    last_checkin = AttendanceLog.objects.filter(Q(member_code=member.member_code) | Q(member_identifier=member.member_code)).order_by("-check_in_time").first()
    current_membership, paid_until = _membership_state(member)
    debt = calculate_member_debt(member)
    package_name = current_membership.plan.name if current_membership else (member.current_package_name or "Chưa có gói đang hoạt động")
    rejected_recent = AttendanceLog.objects.filter(Q(member_code=member.member_code) | Q(member_identifier=member.member_code), status="REJECTED", check_in_time__gte=timezone.now() - timezone.timedelta(days=7)).count()
    attention_tag = None
    if debt > 0:
        attention_tag = "Có công nợ"
    elif rejected_recent:
        attention_tag = "Check-in bị từ chối"
    elif current_membership and current_membership.end_date <= today + timezone.timedelta(days=7):
        attention_tag = "Sắp hết hạn"
    remaining_days = (current_membership.end_date - today).days if current_membership else None
    return {
        "id": member.id,
        "member_code": member.member_code,
        "full_name": member.full_name,
        "phone": member.phone,
        "email": member.email,
        "gender": member.gender,
        "birthday": member.birthday,
        "date_of_birth": member.date_of_birth or member.birthday,
        "address": member.address,
        "status": member.status,
        "status_label": STATUS_LABELS.get(member.status, member.status),
        "current_package_name": package_name,
        "package_end_date": paid_until,
        "membership_paid_until": paid_until,
        "package_status_label": STATUS_LABELS.get(current_membership.status, "Chưa có gói") if current_membership else "Chưa có gói",
        "debt_amount": debt,
        "calculated_debt": debt,
        "last_checkin_at": last_checkin.check_in_time if last_checkin else None,
        "latest_checkin_label": f"{CHECKIN_LABELS.get(last_checkin.status, last_checkin.status)} · {timezone.localtime(last_checkin.check_in_time).strftime('%d/%m %H:%M')}" if last_checkin else "",
        "attention_tag": attention_tag,
        "remaining_days": remaining_days,
        "entitlement_summary": _entitlement_summary(member.member_code, today),
    }


class SellPackageMembersView(APIView):
    permission_classes = [IsReceptionistOrManager]
    def get(self, request):
        return Response({"items": MemberSerializer(Member.objects.exclude(status=Member.Status.ARCHIVED).order_by("member_code"), many=True).data})


class SellPackagePlansView(APIView):
    permission_classes = [IsReceptionistOrManager]
    def get(self, request):
        return Response({"items": PlanSerializer(Plan.objects.prefetch_related("benefits").exclude(status="ARCHIVED"), many=True).data})


class SellPackageCreateView(APIView):
    permission_classes = [IsReceptionistOrManager]
    def post(self, request):
        serializer = SellPackageInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = sell_package(**serializer.validated_data, user=request.user)
        except Member.DoesNotExist:
            return Response({"detail": "Không tìm thấy hội viên. Vui lòng chọn lại hội viên hợp lệ."}, status=status.HTTP_400_BAD_REQUEST)
        except Plan.DoesNotExist:
            return Response({"detail": "Không tìm thấy gói tập. Vui lòng chọn lại gói hợp lệ."}, status=status.HTTP_400_BAD_REQUEST)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(result)


class ReceptionistPayDebtView(APIView):
    permission_classes = [IsReceptionistOrManager]
    def post(self, request, member_code):
        serializer = PayDebtInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            result = pay_member_debt(member_code=member_code, **serializer.validated_data, user=request.user)
        except Member.DoesNotExist:
            return Response({"detail": "Không tìm thấy hội viên."}, status=status.HTTP_400_BAD_REQUEST)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(result)


class MemberListView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        status_filter = (request.query_params.get("status") or "").strip()
        package_status = (request.query_params.get("package_status") or "").strip()
        debt_status = (request.query_params.get("debt_status") or "").strip()
        page = max(int(request.query_params.get("page", 1)), 1)
        page_size = max(min(int(request.query_params.get("page_size", 10)), 50), 1)
        today = timezone.localdate()

        qs = Member.objects.all().order_by("member_code") if status_filter == Member.Status.ARCHIVED else Member.objects.exclude(status=Member.Status.ARCHIVED).order_by("member_code")
        if q:
            qs = qs.filter(Q(full_name__icontains=q) | Q(phone__icontains=q) | Q(member_code__icontains=q) | Q(email__icontains=q))
        if status_filter:
            qs = qs.filter(status=status_filter)

        # Optimize: Filter on DB level using annotations instead of Python memory loop
        if package_status in ["ACTIVE", "NONE"]:
            active_packages = MemberPackage.objects.filter(
                member=OuterRef("pk"),
                status=MemberPackage.Status.ACTIVE,
                plan__plan_kind=Plan.PlanKind.MEMBERSHIP,
                start_date__lte=today,
                end_date__gte=today
            )
            qs = qs.annotate(has_active_package=Exists(active_packages))
            if package_status == "ACTIVE":
                qs = qs.filter(has_active_package=True)
            else:
                qs = qs.filter(has_active_package=False)

        if debt_status in ["DEBT", "PAID"]:
            unpaid_invoices = Invoice.objects.filter(
                member=OuterRef("pk"),
                status__in=[Invoice.Status.UNPAID, Invoice.Status.PARTIAL]
            ).annotate(
                invoice_debt=F("total_amount") - F("paid_amount")
            ).values("member")
            
            debt_sum = unpaid_invoices.annotate(total_debt=Sum("invoice_debt")).values("total_debt")
            # Total debt = Invoice debt + Legacy member.debt_amount
            qs = qs.annotate(calculated_debt=Coalesce(Subquery(debt_sum), 0, output_field=DecimalField()) + F("debt_amount"))
            
            if debt_status == "DEBT":
                qs = qs.filter(calculated_debt__gt=0)
            else:
                qs = qs.filter(calculated_debt__lte=0)

        count = qs.count()
        total_pages = max(ceil(count / page_size), 1)
        page = min(page, total_pages)
        start = (page - 1) * page_size
        
        # Paginate at DB level
        paginated_qs = qs[start:start + page_size]
        
        # Run heavy DTO build ONLY on the paginated 10 records (instead of N records)
        results = []
        for member in paginated_qs:
            results.append(_member_list_row(member, today))
            
        return Response({"count": count, "page": page, "page_size": page_size, "total_pages": total_pages, "results": results, "items": results})

    def post(self, request):
        serializer = MemberBasicUpsertSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        payload = {field: data.get(field, "") for field in MEMBER_BASIC_FIELDS if field not in ["birthday", "date_of_birth"]}
        payload["birthday"] = data.get("birthday") or data.get("date_of_birth")
        payload["date_of_birth"] = data.get("date_of_birth") or data.get("birthday")
        payload["member_code"] = data.get("member_code") or _next_member_code()
        payload["status"] = Member.Status.ACTIVE
        for _ in range(3):
            try:
                with transaction.atomic():
                    # Check if user with phone already exists, if not create one
                    phone = payload.get("phone", "")
                    user = None
                    if phone and not User.objects.filter(username=phone).exists():
                        user = User.objects.create_user(username=phone, password="123456", email=f"{phone}@fitcore.local")
                    elif phone:
                        user = User.objects.filter(username=phone).first()

                    payload["user"] = user
                    member = Member.objects.create(**payload)
                
                MemberAuditLog.objects.create(member=member, action=MemberAuditLog.Action.CREATE, actor=request.user if request.user.is_authenticated else None, new_values=_audit_payload(member), note="Tạo hội viên tại quầy lễ tân")
                return Response(MemberSerializer(member).data, status=status.HTTP_201_CREATED)
            except IntegrityError:
                if not data.get("member_code"):
                    payload["member_code"] = _next_member_code()
                    continue
                return Response({"detail": "Không thể tạo hội viên. Vui lòng thử lại."}, status=status.HTTP_409_CONFLICT)
        return Response({"detail": "Không thể tạo hội viên. Vui lòng thử lại."}, status=status.HTTP_409_CONFLICT)


class MemberDetailView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request, member_code):
        try:
            member = Member.objects.get(member_code=member_code)
        except Member.DoesNotExist:
            return Response({"detail": "Không tìm thấy hội viên."}, status=404)
        today = timezone.localdate()
        current_package, membership_paid_until = _membership_state(member)
        outstanding = get_member_outstanding_invoices(member)
        recent_invoices = member.invoices.order_by("-created_at")[:5]
        recent_checkins = AttendanceLog.objects.filter(Q(member_code=member.member_code) | Q(member_identifier=member.member_code)).order_by("-check_in_time")[:5]
        recent_bookings = []
        if Booking is not None:
            recent_bookings = [{"booking_code": b.booking_code, "title": b.title, "scheduled_start": b.scheduled_start, "status_label": BOOKING_STATUS_LABELS.get(b.status, b.status)} for b in member.bookings.order_by("-scheduled_start")[:5]]
        freezable_packages = [{"id": p.id, "package_name": p.plan.name, "start_date": p.start_date, "end_date": p.end_date, "paid_until": p.end_date, "status": p.status, "status_label": STATUS_LABELS.get(p.status, p.status)} for p in get_member_freezable_membership_packages(member)]
        open_care = CareTicket.objects.filter(member=member, status__in=CareTicket.OPEN_STATUSES).order_by("-created_at").first()
        debt_amount = calculate_member_debt(member)
        unpaid_invoices = [_invoice_debt_row(x) for x in outstanding]
        can_pay_debt = debt_amount > 0
        freeze_state = _build_freeze_state(member, freezable_packages)
        basic = {"member_code": member.member_code, "full_name": member.full_name, "phone": member.phone, "email": member.email, "gender": member.gender, "birthday": member.birthday, "date_of_birth": member.date_of_birth or member.birthday, "address": member.address, "note": member.note, "training_goal": member.training_goal, "health_note": member.health_note, "emergency_contact_name": member.emergency_contact_name, "emergency_contact_phone": member.emergency_contact_phone, "source": member.source, "status": member.status, "status_label": STATUS_LABELS.get(member.status, member.status), "created_at": member.created_at, "updated_at": member.updated_at}
        current = None if not current_package else {"name": current_package.plan.name, "start_date": current_package.start_date, "end_date": current_package.end_date, "status_label": STATUS_LABELS.get(current_package.status, current_package.status), "pt_name": "", "remaining_days": (current_package.end_date - today).days}
        return Response({
            "basic_info": basic,
            "current_package": current,
            "membership_paid_until": membership_paid_until,
            "entitlements_summary": _entitlement_summary(member.member_code, today),
            "entitlements": _entitlement_summary(member.member_code, today),
            "debt": {"amount": debt_amount, "debt_amount": debt_amount, "status_label": "Đã thanh toán đủ" if debt_amount <= 0 else "Còn công nợ", "unpaid_invoices": unpaid_invoices, "can_pay_debt": can_pay_debt, "payment_block_reason": None if can_pay_debt else "Không có công nợ cần thanh toán."},
            "outstanding_invoices": unpaid_invoices,
            "recent_invoices": [{"id": i.id, "invoice_code": f"INV-{i.id}", "total_amount": i.total_amount, "paid_amount": i.paid_amount, "remaining_amount": max(i.total_amount - i.paid_amount, 0), "status_label": INVOICE_STATUS_LABELS.get(i.status, i.status), "created_at": i.created_at} for i in recent_invoices],
            "recent_checkins": [{"check_in_time": c.check_in_time, "checked_at": c.check_in_time, "result_label": CHECKIN_LABELS.get(c.status, c.status), "reason_label": c.reject_reason_label or c.note} for c in recent_checkins],
            "recent_bookings": recent_bookings,
            "freezable_packages": freezable_packages,
            "freeze": freeze_state,
            "care": {"open_ticket": None if not open_care else {"ticket_code": open_care.ticket_code, "status_label": STATUS_LABELS.get(open_care.status, open_care.status), "risk_level": open_care.risk_level, "reason": open_care.reason}},
            "audit_logs": _audit_log_rows(member),
            "calculated_debt": debt_amount,
            "quick_action_flags": {"can_sell_package": member.status != Member.Status.ARCHIVED, "can_pay_debt": can_pay_debt, "payment_block_reason": None if can_pay_debt else "Không có công nợ cần thanh toán.", "can_request_freeze": freeze_state["can_request_freeze"], "freeze_block_reason": freeze_state["freeze_block_reason"], "can_book_pt": member.status == Member.Status.ACTIVE, "can_checkin": member.status == Member.Status.ACTIVE},
        })

    def patch(self, request, member_code):
        try:
            member = Member.objects.get(member_code=member_code)
        except Member.DoesNotExist:
            return Response({"detail": "Không tìm thấy hội viên."}, status=404)
        serializer = MemberBasicUpsertSerializer(data=request.data, partial=True, instance=member)
        serializer.is_valid(raise_exception=True)
        old_values = _audit_payload(member)
        update_fields = []
        for field in MEMBER_BASIC_FIELDS:
            if field in serializer.validated_data:
                setattr(member, field, serializer.validated_data[field])
                update_fields.append(field)
        if "date_of_birth" in update_fields and "birthday" not in update_fields:
            member.birthday = member.date_of_birth
            update_fields.append("birthday")
        if update_fields:
            member.save(update_fields=update_fields + ["updated_at"])
            MemberAuditLog.objects.create(member=member, action=MemberAuditLog.Action.UPDATE, actor=request.user if request.user.is_authenticated else None, old_values=old_values, new_values=_audit_payload(member), note="Cập nhật hồ sơ cơ bản")
        return Response({"detail": "Đã cập nhật hồ sơ hội viên.", "basic_info": MemberSerializer(member).data})


class MemberArchiveView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def post(self, request, member_code):
        try:
            member = Member.objects.get(member_code=member_code)
        except Member.DoesNotExist:
            return Response({"detail": "Không tìm thấy hội viên."}, status=404)
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            return Response({"reason": "Vui lòng nhập lý do lưu trữ."}, status=status.HTTP_400_BAD_REQUEST)
        active_package = member.packages.filter(status=MemberPackage.Status.ACTIVE, end_date__gte=timezone.localdate()).exists()
        if active_package or calculate_member_debt(member) > 0:
            return Response({"detail": "Không thể lưu trữ hội viên đang có gói hoạt động hoặc công nợ. Vui lòng xử lý nghiệp vụ trước."}, status=status.HTTP_400_BAD_REQUEST)
        old_values = {"status": member.status, "archive_reason": member.archive_reason}
        member.status = Member.Status.ARCHIVED
        member.archived_at = timezone.now()
        member.archived_by = request.user if request.user.is_authenticated else None
        member.archive_reason = reason
        member.save(update_fields=["status", "archived_at", "archived_by", "archive_reason", "updated_at"])
        MemberAuditLog.objects.create(member=member, action=MemberAuditLog.Action.ARCHIVE, actor=request.user if request.user.is_authenticated else None, old_values=old_values, new_values={"status": member.status, "archive_reason": reason}, note=reason)
        return Response({"detail": "Đã lưu trữ hội viên.", "member_code": member.member_code})


class MemberAuditLogsView(APIView):
    permission_classes = [IsReceptionistOrManager]

    def get(self, request, member_code):
        try:
            member = Member.objects.get(member_code=member_code)
        except Member.DoesNotExist:
            return Response({"detail": "Không tìm thấy hội viên."}, status=404)
        return Response({"items": _audit_log_rows(member, limit=50)})


class MemberSummaryView(APIView):
    permission_classes = [IsReceptionistOrManager]
    def get(self, request, member_code):
        try:
            member = Member.objects.get(member_code=member_code)
        except Member.DoesNotExist:
            return Response({"detail": "Không tìm thấy hội viên."}, status=404)
        today = timezone.localdate()
        current_package, membership_paid_until = _membership_state(member)
        invoices = list(member.invoices.order_by("-created_at")[:5])
        total_debt = calculate_member_debt(member)
        outstanding_invoices = get_member_outstanding_invoices(member)
        if member.debt_amount and member.debt_amount > 0:
            outstanding_invoices.append({"invoice": None, "remaining_amount": member.debt_amount})
        active_ents = Entitlement.objects.filter(member_code=member.member_code, status="ACTIVE", remaining_qty__gt=0).filter(Q(expiry_date__isnull=True) | Q(expiry_date__gte=today)).order_by("-created_at")
        aggregated = {}
        for ent in active_ents:
            key = (ent.entitlement_type, ent.unit)
            row = aggregated.setdefault(key, {"display_label": ENTITLEMENT_LABELS.get(ent.entitlement_type, "Quyền lợi"), "total_qty": 0, "used_qty": 0, "remaining_qty": 0, "unit": ent.unit, "expiry_date": ent.expiry_date, "status_label": "Đang hoạt động"})
            row["total_qty"] += ent.total_qty
            row["used_qty"] += ent.used_qty
            row["remaining_qty"] += ent.remaining_qty
            if ent.expiry_date and (row["expiry_date"] is None or ent.expiry_date > row["expiry_date"]):
                row["expiry_date"] = ent.expiry_date
        checkins = AttendanceLog.objects.filter(Q(member_code=member.member_code) | Q(member_identifier=member.member_code)).order_by("-check_in_time")[:5]
        return Response({
            "member": {"member_code": member.member_code, "full_name": member.full_name, "phone": member.phone, "email": member.email, "status_label": STATUS_LABELS.get(member.status, member.status)},
            "current_package": None if not current_package else {"name": current_package.plan.name, "start_date": current_package.start_date, "end_date": current_package.end_date, "status_label": STATUS_LABELS.get(current_package.status, current_package.status)},
            "membership_paid_until": membership_paid_until,
            "payment_summary": {"total_debt": total_debt, "debt_label": "Còn công nợ" if total_debt > 0 else "Không có công nợ"},
            "recent_invoices": [{"id": i.id, "total_amount": i.total_amount, "paid_amount": i.paid_amount, "status_label": INVOICE_STATUS_LABELS.get(i.status, i.status), "created_at": i.created_at} for i in invoices],
            "outstanding_invoices": [{"invoice_id": x["invoice"].id if x["invoice"] else None, "invoice_code": f"INV-{x['invoice'].id}" if x["invoice"] else "LEGACY-DEBT", "item_name": "Dư nợ đầu kỳ" if not x["invoice"] else "", "total_amount": x["invoice"].total_amount if x["invoice"] else x["remaining_amount"], "paid_amount": x["invoice"].paid_amount if x["invoice"] else 0, "remaining_amount": x["remaining_amount"], "status_label": INVOICE_STATUS_LABELS.get(x["invoice"].status, x["invoice"].status) if x["invoice"] else "Chưa thanh toán", "created_at": x["invoice"].created_at if x["invoice"] else None} for x in outstanding_invoices],
            "entitlements": sorted(aggregated.values(), key=lambda x: x["display_label"]),
            "raw_entitlements_count": active_ents.count(),
            "recent_checkins": [{"check_in_time": c.check_in_time, "result_label": CHECKIN_LABELS.get(c.status, c.status), "note": c.reject_reason_label or c.note} for c in checkins],
        })


class ManagerOverviewView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        now = timezone.localtime()
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        today = timezone.localdate()

        revenue_month = Payment.objects.filter(paid_at__gte=month_start).aggregate(total=Sum("amount"))["total"] or 0
        active_members = Member.objects.filter(status="ACTIVE").count()
        checkins_today = AttendanceLog.objects.filter(check_in_time__date=today).count()
        invoice_debt = (
            Invoice.objects.annotate(remaining_amount=F("total_amount") - F("paid_amount"))
            .filter(remaining_amount__gt=0)
            .aggregate(total=Sum("remaining_amount"))["total"]
            or 0
        )
        legacy_debt = Member.objects.aggregate(total=Sum("debt_amount"))["total"] or 0
        open_debt_amount = invoice_debt + legacy_debt
        pending_shift_approvals = Shift.objects.filter(status=Shift.Status.PENDING_APPROVAL).count()
        entitlement_alerts = Entitlement.objects.filter(
            status="ACTIVE",
        ).filter(
            Q(remaining_qty__lte=2) | Q(expiry_date__lte=today + timezone.timedelta(days=7))
        ).count()

        recent_activities = []
        latest_payments = Payment.objects.select_related("invoice__member").order_by("-paid_at")[:3]
        latest_checkins = AttendanceLog.objects.order_by("-check_in_time")[:3]
        latest_shifts = Shift.objects.order_by("-updated_at")[:3]
        for item in latest_payments:
            recent_activities.append({
                "time": timezone.localtime(item.paid_at).isoformat(),
                "event": "payment",
                "actor": item.invoice.member.full_name if item.invoice_id and item.invoice.member_id else "Hệ thống",
                "description": f"Ghi nhận thanh toán {item.amount}đ",
                "source": "synthetic",
            })
        for item in latest_checkins:
            recent_activities.append({
                "time": timezone.localtime(item.check_in_time).isoformat(),
                "event": "attendance",
                "actor": item.member_name or item.member_code or "Hội viên",
                "description": "Check-in tại quầy",
                "source": "synthetic",
            })
        for item in latest_shifts:
            recent_activities.append({
                "time": timezone.localtime(item.updated_at).isoformat(),
                "event": "shift",
                "actor": item.opened_by.username if item.opened_by else "Hệ thống",
                "description": f"Cập nhật ca {item.code}",
                "source": "synthetic",
            })
        recent_activities.sort(key=lambda x: x["time"], reverse=True)

        return Response({
            "revenue_month": revenue_month,
            "active_members": active_members,
            "checkins_today": checkins_today,
            "open_debt_amount": open_debt_amount,
            "pending_shift_approvals": pending_shift_approvals,
            "pending_refunds": 0,
            "care_tickets_pending": 0,
            "entitlement_alerts": entitlement_alerts,
            "recent_activities": recent_activities[:10],
            "module_status": {
                "members": "api_backed",
                "plans": "partial",
                "payments": "api_backed",
                "attendance": "api_backed",
                "care": "pending",
                "entitlements": "api_backed",
                "schedule": "pending",
                "staff": "pending",
                "shift_reconciliation": "api_backed",
                "reports": "partial",
                "audit_log": "pending",
            },
        })


class ManagerPlanListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        status_filter = (request.query_params.get("status") or "").strip()
        plan_kind = (request.query_params.get("plan_kind") or "").strip()
        qs = Plan.objects.all().order_by("-id")
        if q:
            qs = qs.filter(Q(name__icontains=q))
        if status_filter:
            qs = qs.filter(status=status_filter)
        if plan_kind:
            qs = qs.filter(plan_kind=plan_kind)
        plans = qs.annotate(
            active_members_count=Count("memberpackage", filter=Q(memberpackage__status=MemberPackage.Status.ACTIVE), distinct=True),
            benefits_count=Count("benefits", distinct=True),
            revenue_total=Sum("invoice_items__line_total", filter=Q(invoice_items__invoice__status=Invoice.Status.PAID), distinct=False),
        )
        items = [{
            "id": p.id,
            "name": p.name,
            "code": getattr(p, "code", None),
            "plan_kind": p.plan_kind,
            "plan_kind_label": PLAN_KIND_LABELS.get(p.plan_kind, p.plan_kind),
            "price": p.price,
            "duration_days": p.duration_days,
            "status": p.status,
            "active_members_count": p.active_members_count,
            "revenue_total": p.revenue_total or 0,
            "benefits_count": p.benefits_count,
        } for p in plans]
        return Response({"items": items})

    def post(self, request):
        serializer = ManagerPlanUpsertSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if Plan.objects.filter(name=data["name"]).exists():
            return Response({"name": "Tên gói đã tồn tại."}, status=400)
        with transaction.atomic():
            plan = Plan.objects.create(
                name=data["name"],
                plan_kind=data.get("plan_kind", Plan.PlanKind.MEMBERSHIP),
                price=data.get("price", 0),
                duration_days=data.get("duration_days", 30),
                description=data.get("description", ""),
                status=data.get("status", "DRAFT"),
            )
            for benefit in data.get("benefits", []):
                plan.benefits.create(**benefit)
        return Response({"id": plan.id}, status=201)


class ManagerPlanDetailView(APIView):
    permission_classes = [IsManager]

    def get(self, request, plan_id: int):
        plan = Plan.objects.prefetch_related("benefits").get(id=plan_id)
        active_members = MemberPackage.objects.filter(plan=plan, status=MemberPackage.Status.ACTIVE).count()
        return Response({
            "id": plan.id, "name": plan.name, "code": None, "plan_kind": plan.plan_kind, "plan_kind_label": PLAN_KIND_LABELS.get(plan.plan_kind, plan.plan_kind),
            "price": plan.price, "duration_days": plan.duration_days, "status": plan.status, "description": plan.description,
            "active_members_count": active_members,
            "benefits": [{"id": b.id, "entitlement_type": b.benefit_type, "quantity": b.quantity, "unit": b.unit} for b in plan.benefits.all()],
            "change_history": [],
        })

    def patch(self, request, plan_id: int):
        plan = Plan.objects.get(id=plan_id)
        serializer = ManagerPlanUpsertSerializer(instance=plan, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if "name" in data and Plan.objects.filter(name=data["name"]).exclude(id=plan.id).exists():
            return Response({"name": "Tên gói đã tồn tại."}, status=400)
        for field in ["name", "plan_kind", "price", "duration_days", "description", "status"]:
            if field in data:
                setattr(plan, field, data[field])
        with transaction.atomic():
            plan.save()
            if "benefits" in data:
                plan.benefits.all().delete()
                for benefit in data["benefits"]:
                    plan.benefits.create(**benefit)
        return Response({"detail": "Đã cập nhật gói tập."})


class ManagerPlanArchiveView(APIView):
    permission_classes = [IsManager]

    def post(self, request, plan_id: int):
        plan = Plan.objects.get(id=plan_id)
        plan.status = "ARCHIVED"
        plan.save(update_fields=["status"])
        return Response({"detail": "Đã lưu trữ gói tập."})
