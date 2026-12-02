from __future__ import annotations

import hashlib
import secrets
from datetime import timedelta
from decimal import Decimal

from django.db.models import Q, Sum
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from attendance.models import AttendanceLog, AttendanceStatus, QrCheckinToken
from bookings.models import ClassBooking, ClassBookingStatus, GroupClassSession, PTSessionBooking, PTBookingStatus
from entitlements.models import Entitlement, UsageLedger
from fitcore.permissions import IsMember
from sales.models import BodyMetric, Invoice, Member, MemberPackage, WorkoutPlan
from sales.selectors import get_member_for_user


BENEFIT_LABELS = {
    "GYM_ACCESS": "Quyền vào phòng tập",
    "PT_SESSION": "Buổi PT 1-1",
    "GROUP_CLASS": "Lớp nhóm",
    "BODY_METRICS": "Đo chỉ số cơ thể",
    "GUEST_PASS": "Vé khách",
}

BENEFIT_TONES = {
    "GYM_ACCESS": "blue",
    "PT_SESSION": "purple",
    "GROUP_CLASS": "green",
    "BODY_METRICS": "amber",
    "GUEST_PASS": "slate",
}


def money(value) -> int:
    if value is None:
        return 0
    if isinstance(value, Decimal):
        return int(value)
    return int(value or 0)


def iso_date(value):
    return value.isoformat() if value else None


def iso_dt(value):
    return value.isoformat() if value else None


def staff_name(user) -> str:
    if not user:
        return ""
    return (
        getattr(getattr(user, "staff_profile", None), "full_name", "")
        or getattr(getattr(user, "profile", None), "full_name", "")
        or user.get_full_name()
        or user.username
    )


def _require_member(user) -> Member:
    member = get_member_for_user(user)
    if not member:
        raise serializers.ValidationError({"detail": "Tài khoản hội viên chưa được liên kết với hồ sơ Member."})
    return member


def _current_package(member: Member):
    today = timezone.localdate()
    pkg = (
        member.packages.select_related("plan")
        .filter(status__in=[MemberPackage.Status.ACTIVE, MemberPackage.Status.FROZEN], end_date__gte=today)
        .order_by("end_date", "id")
        .last()
    )
    if not pkg:
        pkg = member.packages.select_related("plan").order_by("-end_date", "-id").first()
    if not pkg:
        return None
    return {
        "id": pkg.id,
        "name": pkg.plan.name,
        "code": pkg.plan.code or f"PLAN-{pkg.plan_id}",
        "plan_kind": pkg.plan.plan_kind,
        "startDate": iso_date(pkg.start_date),
        "endDate": iso_date(pkg.end_date),
        "daysRemaining": max((pkg.end_date - today).days, 0) if pkg.end_date else 0,
        "status": pkg.status,
        "freezeStartDate": iso_date(pkg.freeze_start_date),
        "totalFrozenDays": pkg.total_frozen_days,
    }


def _entitlement_rows(member: Member):
    today = timezone.localdate()
    qs = (
        Entitlement.objects.filter(Q(member_ref=member) | Q(member_code=member.member_code))
        .order_by("entitlement_type", "expiry_date", "id")
    )
    rows = []
    for ent in qs:
        remaining = ent.remaining_qty
        total = ent.total_qty
        used = ent.used_qty
        is_gym = ent.entitlement_type == "GYM_ACCESS"
        rows.append(
            {
                "id": ent.id,
                "type": ent.entitlement_type,
                "label": BENEFIT_LABELS.get(ent.entitlement_type, ent.entitlement_type),
                "description": f"{BENEFIT_LABELS.get(ent.entitlement_type, ent.entitlement_type)} còn hiệu lực đến {ent.expiry_date.strftime('%d/%m/%Y') if ent.expiry_date else '--'}",
                "used": None if is_gym else used,
                "total": None if is_gym else total,
                "remaining": None if is_gym else remaining,
                "daysRemaining": max((ent.expiry_date - today).days, 0) if ent.expiry_date else None,
                "unit": ent.unit,
                "status": ent.status,
                "effectiveDate": iso_date(ent.effective_date),
                "expiryDate": iso_date(ent.expiry_date),
                "tone": BENEFIT_TONES.get(ent.entitlement_type, "slate"),
            }
        )
    return rows


def _upcoming_schedule(member: Member, limit=5):
    now = timezone.now()
    pt_rows = [
        {
            "id": f"pt-{b.id}",
            "type": "PT",
            "title": "Buổi PT cá nhân",
            "trainer": staff_name(b.trainer),
            "date": iso_date(timezone.localtime(b.start_time).date()),
            "time": timezone.localtime(b.start_time).strftime("%H:%M"),
            "room": b.room,
            "status": b.status,
            "startTime": iso_dt(b.start_time),
            "endTime": iso_dt(b.end_time),
        }
        for b in PTSessionBooking.objects.select_related("trainer")
        .filter(member=member, start_time__gte=now)
        .exclude(status__in=[PTBookingStatus.CANCELLED, PTBookingStatus.NO_SHOW])
        .order_by("start_time")[:limit]
    ]
    class_rows = [
        {
            "id": f"class-{b.id}",
            "type": "GROUP",
            "title": b.session.group_class.name,
            "trainer": staff_name(b.session.instructor),
            "date": iso_date(timezone.localtime(b.session.start_time).date()),
            "time": timezone.localtime(b.session.start_time).strftime("%H:%M"),
            "room": b.session.room,
            "status": b.status,
            "startTime": iso_dt(b.session.start_time),
            "endTime": iso_dt(b.session.end_time),
        }
        for b in ClassBooking.objects.select_related("session", "session__group_class", "session__instructor")
        .filter(member=member, session__start_time__gte=now)
        .exclude(status__in=[ClassBookingStatus.CANCELLED, ClassBookingStatus.NO_SHOW])
        .order_by("session__start_time")[:limit]
    ]
    return sorted(pt_rows + class_rows, key=lambda item: item["startTime"] or "")[:limit]




ATTENDANCE_STATUS_LABELS = {
    AttendanceStatus.VALID: "Hợp lệ",
    AttendanceStatus.REJECTED: "Bị từ chối",
}


def _safe_int(value, default: int) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def _checkin_row(log: AttendanceLog):
    local_time = timezone.localtime(log.check_in_time)
    return {
        "id": log.id,
        "date": iso_date(local_time.date()),
        "time": local_time.strftime("%H:%M"),
        "checkedAt": iso_dt(log.check_in_time),
        "status": log.status,
        "statusLabel": ATTENDANCE_STATUS_LABELS.get(log.status, log.status),
        "rejectReason": log.reject_reason,
        "rejectReasonLabel": log.reject_reason_label,
        "note": log.note,
        "inputValue": log.input_value,
        "checkedBy": staff_name(log.checked_by),
        "shift": getattr(log.shift, "shift_code", "") if log.shift else "",
    }

def _recent_checkins(member: Member, limit=5):
    return [
        {
            "id": log.id,
            "date": iso_date(timezone.localtime(log.check_in_time).date()),
            "time": timezone.localtime(log.check_in_time).strftime("%H:%M"),
            "status": log.status,
            "rejectReason": log.reject_reason,
        }
        for log in AttendanceLog.objects.filter(member_code=member.member_code).order_by("-check_in_time")[:limit]
    ]


def _latest_metric(member: Member):
    metric = member.body_metrics.order_by("-measured_at", "-id").first()
    if not metric:
        return None
    return {
        "updatedAt": iso_date(timezone.localtime(metric.measured_at).date()),
        "weight": float(metric.weight) if metric.weight is not None else None,
        "bodyFat": float(metric.body_fat) if metric.body_fat is not None else None,
        "bmi": float(metric.bmi) if metric.bmi is not None else None,
        "waist": float(metric.waist) if metric.waist is not None else None,
    }


def _latest_workout(member: Member):
    plan = member.workout_plans.order_by("-updated_at", "-id").first()
    if not plan:
        return None
    return {
        "id": plan.id,
        "name": plan.title,
        "goal": plan.goal,
        "updatedAt": iso_date(timezone.localtime(plan.updated_at).date()),
        "startDate": iso_date(plan.start_date),
        "endDate": iso_date(plan.end_date),
        "status": plan.status,
    }


def _recent_invoices(member: Member, limit=5):
    return [
        {
            "id": inv.invoice_code or f"INV-{inv.id}",
            "description": ", ".join(inv.items.values_list("name", flat=True)[:3]) or "Hóa đơn FitCore",
            "amount": money(inv.total_amount),
            "paidAmount": money(inv.paid_amount),
            "balanceAmount": money(inv.balance_amount),
            "status": inv.status,
            "date": iso_date(timezone.localtime(inv.created_at).date()),
        }
        for inv in member.invoices.prefetch_related("items").order_by("-created_at")[:limit]
    ]


class MemberHomeView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        debt_amount = member.invoices.filter(status__in=[Invoice.Status.UNPAID, Invoice.Status.PARTIAL]).aggregate(total=Sum("balance_amount"))["total"] or 0
        data = {
            "profile": {
                "id": member.id,
                "fullName": member.full_name,
                "memberCode": member.member_code,
                "phone": member.phone,
                "email": member.email,
                "status": member.status,
                "avatarInitials": "".join(part[0] for part in member.full_name.split()[-2:]).upper()[:3],
                "assignedPt": staff_name(member.assigned_pt),
                "goal": member.training_goal,
            },
            "currentPackage": _current_package(member),
            "entitlements": _entitlement_rows(member),
            "upcomingSchedule": _upcoming_schedule(member),
            "recentCheckins": _recent_checkins(member),
            "bodyMetrics": _latest_metric(member),
            "workoutPlan": _latest_workout(member),
            "recentInvoices": _recent_invoices(member),
            "hasDebt": money(debt_amount) > 0,
            "debtAmount": money(debt_amount),
        }
        return Response(data)


class MemberMeView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        return Response({"member": MemberHomeView().get(request).data["profile"]})


class MemberPackagesView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        packages = [
            {
                "id": p.id,
                "planName": p.plan.name,
                "planCode": p.plan.code,
                "planKind": p.plan.plan_kind,
                "startDate": iso_date(p.start_date),
                "endDate": iso_date(p.end_date),
                "status": p.status,
                "freezeStartDate": iso_date(p.freeze_start_date),
                "totalFrozenDays": p.total_frozen_days,
            }
            for p in member.packages.select_related("plan").order_by("-end_date", "-id")
        ]
        return Response({"items": packages})


class MemberEntitlementsView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        return Response({"items": _entitlement_rows(member)})


class MemberUsageLedgerView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        entries = UsageLedger.objects.select_related("entitlement").filter(
            Q(entitlement__member_ref=member) | Q(entitlement__member_code=member.member_code)
        ).order_by("-created_at")[:100]
        return Response(
            {
                "items": [
                    {
                        "id": e.id,
                        "entitlementType": e.entitlement.entitlement_type,
                        "entitlementLabel": BENEFIT_LABELS.get(e.entitlement.entitlement_type, e.entitlement.entitlement_type),
                        "action": e.action,
                        "delta": e.delta,
                        "balanceBefore": e.balance_before,
                        "balanceAfter": e.balance_after,
                        "reason": e.reason,
                        "createdAt": iso_dt(e.created_at),
                    }
                    for e in entries
                ]
            }
        )


class MemberPaymentsView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        return Response({"items": _recent_invoices(member, limit=50)})


class MemberScheduleView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        return Response({"items": _upcoming_schedule(member, limit=100)})




class MemberCheckinHistoryView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        qs = AttendanceLog.objects.select_related("checked_by", "shift").filter(member_code=member.member_code).order_by("-check_in_time", "-id")

        status_filter = (request.query_params.get("status") or "").strip().upper()
        if status_filter in AttendanceStatus.values:
            qs = qs.filter(status=status_filter)

        date_from = parse_date(request.query_params.get("from") or "")
        date_to = parse_date(request.query_params.get("to") or "")
        if date_from:
            qs = qs.filter(check_in_time__date__gte=date_from)
        if date_to:
            qs = qs.filter(check_in_time__date__lte=date_to)

        page_size = max(min(_safe_int(request.query_params.get("page_size"), 20), 50), 5)
        page = max(_safe_int(request.query_params.get("page"), 1), 1)
        offset = (page - 1) * page_size

        all_member_logs = AttendanceLog.objects.filter(member_code=member.member_code)
        today = timezone.localdate()
        month_start = today.replace(day=1)
        total_count = qs.count()
        summary = {
            "total": all_member_logs.count(),
            "valid": all_member_logs.filter(status=AttendanceStatus.VALID).count(),
            "rejected": all_member_logs.filter(status=AttendanceStatus.REJECTED).count(),
            "thisMonth": all_member_logs.filter(check_in_time__date__gte=month_start).count(),
            "latestAt": iso_dt(all_member_logs.order_by("-check_in_time").values_list("check_in_time", flat=True).first()),
            "filtered": total_count,
        }

        items = [_checkin_row(log) for log in qs[offset: offset + page_size]]
        return Response({
            "summary": summary,
            "items": items,
            "pagination": {
                "page": page,
                "pageSize": page_size,
                "total": total_count,
                "hasNext": offset + page_size < total_count,
                "hasPrevious": page > 1,
            },
        })


class MemberQrTokenView(APIView):
    permission_classes = [IsMember]

    def post(self, request):
        member = _require_member(request.user)
        now = timezone.now()
        # Keep only the newest QR active. Older un-used tokens are invalidated to
        # avoid screenshots/reuse when the member taps refresh repeatedly.
        QrCheckinToken.objects.filter(member=member, used_at__isnull=True, expires_at__gt=now).update(used_at=now)
        raw_token = f"FCQR.{member.member_code}.{secrets.token_urlsafe(32)}"
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        expires_at = now + timedelta(seconds=60)
        QrCheckinToken.objects.create(member=member, token_hash=token_hash, issued_at=now, expires_at=expires_at)
        return Response(
            {
                "token": raw_token,
                "checkinPayload": raw_token,
                "issuedAt": iso_dt(now),
                "expiresAt": iso_dt(expires_at),
                "expiresInSeconds": 60,
                "tokenType": "FCQR",
            },
            status=status.HTTP_201_CREATED,
        )
