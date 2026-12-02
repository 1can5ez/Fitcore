from __future__ import annotations

from decimal import Decimal

from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from attendance.models import AttendanceLog, AttendanceStatus
from bookings.models import (
    ClassBookingStatus,
    ClassSessionStatus,
    GroupClassSession,
    PTBookingStatus,
    PTSessionBooking,
    ScheduleActivityAction,
    ScheduleActivityLog,
)
from entitlements.models import Entitlement, EntitlementType
from fitcore.permissions import IsPT
from sales.models import BodyMetric, CareTicket, CareTicketLog, Member, WorkoutExercise, WorkoutPlan
from sales.selectors import assert_assigned_pt, get_assigned_members_for_pt


STATUS_LABELS = {
    "PENDING": "Chờ xác nhận",
    "CONFIRMED": "Đã xác nhận",
    "CHECKED_IN": "Đã check-in",
    "COMPLETED": "Hoàn tất",
    "CANCELLED": "Đã hủy",
    "NO_SHOW": "Vắng mặt",
    "SCHEDULED": "Đã lên lịch",
    "IN_PROGRESS": "Đang diễn ra",
    "ACTIVE": "Đang hoạt động",
    "PAUSED": "Tạm dừng",
    "EXPIRED": "Đã hết hạn",
    "FROZEN": "Đang bảo lưu",
    "PENDING_PACKAGE": "Chờ thanh toán",
    "NONE": "Chưa có gói",
}

CARE_STATUS_LABELS = {
    CareTicket.Status.NEW: "Mới",
    CareTicket.Status.IN_PROGRESS: "Đang xử lý",
    CareTicket.Status.OVERDUE: "Quá hạn",
    CareTicket.Status.SUCCESSFUL: "Thành công",
    CareTicket.Status.FAILED: "Thất bại",
}

CARE_ACTION_LABELS = {
    CareTicketLog.Action.CREATED: "Tạo phiếu",
    CareTicketLog.Action.CONTACTED: "Ghi nhận liên hệ",
    CareTicketLog.Action.STATUS_CHANGED: "Cập nhật xử lý",
    CareTicketLog.Action.AUTO_OVERDUE: "Tự động quá hạn",
    CareTicketLog.Action.CLOSED_SUCCESS: "Hoàn tất chăm sóc",
    CareTicketLog.Action.CLOSED_FAILED: "Đánh dấu thất bại",
}

PLAN_TEXT_MARKER = "--- NỘI DUNG LỘ TRÌNH ---"


def _split_plan_note(note: str | None):
    raw = note or ""
    if PLAN_TEXT_MARKER not in raw:
        return raw.strip(), ""
    public_note, plan_text = raw.split(PLAN_TEXT_MARKER, 1)
    return public_note.strip(), plan_text.strip()


def _combine_plan_note(note: str | None, plan_text: str | None) -> str:
    note_part = (note or "").strip()
    plan_part = (plan_text or "").strip()
    if not plan_part:
        return note_part
    if note_part:
        return f"{note_part}\n\n{PLAN_TEXT_MARKER}\n{plan_part}"
    return f"{PLAN_TEXT_MARKER}\n{plan_part}"


def _parse_exercises_from_plan_text(plan_text: str | None):
    text = (plan_text or "").strip()
    if not text:
        return []
    exercises = []
    current_day = 1
    for line in text.splitlines():
        clean = line.strip()
        if not clean:
            continue
        lower = clean.lower()
        if lower.startswith(("ngày ", "day ")):
            digits = "".join(ch for ch in clean if ch.isdigit())
            if digits:
                current_day = max(1, int(digits[:2]))
            continue
        if lower.startswith(("tuần ", "week ")):
            digits = "".join(ch for ch in clean if ch.isdigit())
            if digits:
                current_day = max(1, int(digits[:2]))
            continue
        if clean.startswith(("-", "•", "+")):
            item = clean.lstrip("-•+ ").strip()
            if not item:
                continue
            name, _, detail = item.partition(":")
            exercises.append({
                "dayIndex": current_day,
                "exerciseName": (name or item)[:160],
                "sets": 3,
                "reps": detail.strip()[:40] or "Theo giáo án",
                "weight": "",
                "restSeconds": 60,
                "note": detail.strip() if detail else "",
            })
    return exercises[:80]


def iso_date(value):
    return value.isoformat() if value else None


def iso_dt(value):
    return value.isoformat() if value else None


def local_time(value):
    return timezone.localtime(value) if value else None


def person_name(user) -> str:
    if not user:
        return ""
    return (
        getattr(getattr(user, "staff_profile", None), "full_name", "")
        or getattr(getattr(user, "profile", None), "full_name", "")
        or user.get_full_name()
        or user.username
    )


def decimal_to_float(value):
    if value is None:
        return None
    if isinstance(value, Decimal):
        return float(value)
    return float(value)


def money_to_float(value):
    if value is None:
        return 0
    return float(value)


def _label(value: str | None) -> str:
    if not value:
        return "--"
    return STATUS_LABELS.get(value, value)


def _pt_profile(user):
    staff = getattr(user, "staff_profile", None)
    return {
        "id": user.id,
        "fullName": person_name(user),
        "code": getattr(staff, "staff_code", "") or user.username,
        "status": getattr(staff, "status", "ACTIVE"),
        "statusLabel": _label(getattr(staff, "status", "ACTIVE")),
        "title": getattr(staff, "title", "Huấn luyện viên"),
        "branchName": getattr(staff, "branch_name", "") or "FitCore Main",
        "phone": getattr(staff, "phone", "") or getattr(getattr(user, "profile", None), "phone", ""),
        "email": user.email,
    }


def _pt_sessions_left(member: Member) -> int:
    return int(
        Entitlement.objects.filter(
            Q(member_ref=member) | Q(member_code=member.member_code),
            entitlement_type=EntitlementType.PT_SESSION,
            status="ACTIVE",
        ).aggregate(total=Sum("remaining_qty"))["total"]
        or 0
    )


def _group_classes_left(member: Member) -> int:
    return int(
        Entitlement.objects.filter(
            Q(member_ref=member) | Q(member_code=member.member_code),
            entitlement_type=EntitlementType.GROUP_CLASS,
            status="ACTIVE",
        ).aggregate(total=Sum("remaining_qty"))["total"]
        or 0
    )


def _last_checkin(member: Member):
    log = AttendanceLog.objects.filter(member_code=member.member_code, status=AttendanceStatus.VALID).order_by("-check_in_time").first()
    return iso_date(local_time(log.check_in_time).date()) if log else None


def _latest_metric(member: Member):
    metric = member.body_metrics.order_by("-measured_at", "-id").first()
    if not metric:
        return None
    measured = local_time(metric.measured_at)
    return {
        "id": metric.id,
        "date": iso_date(measured.date()) if measured else None,
        "measuredAt": iso_dt(metric.measured_at),
        "weight": decimal_to_float(metric.weight),
        "height": decimal_to_float(metric.height),
        "bmi": decimal_to_float(metric.bmi),
        "bodyFat": decimal_to_float(metric.body_fat),
        "waist": decimal_to_float(metric.waist),
        "chest": decimal_to_float(metric.chest),
        "hip": decimal_to_float(metric.hip),
        "note": metric.note,
    }


def _latest_plan(member: Member):
    plan = member.workout_plans.order_by("-updated_at", "-id").first()
    if not plan:
        return None
    exercise_count = plan.exercises.count()
    return {
        "id": plan.id,
        "name": plan.title,
        "title": plan.title,
        "goal": plan.goal,
        "startDate": iso_date(plan.start_date),
        "endDate": iso_date(plan.end_date),
        "status": plan.status,
        "statusLabel": _label(plan.status),
        "exerciseCount": exercise_count,
        "note": plan.note,
    }


def _member_row(member: Member):
    current_pkg = member.packages.select_related("plan").order_by("-end_date", "-id").first()
    upcoming = member.pt_session_bookings.filter(
        trainer=member.assigned_pt,
        start_time__gte=timezone.now(),
    ).exclude(status__in=[PTBookingStatus.CANCELLED, PTBookingStatus.NO_SHOW]).order_by("start_time").first()
    metric = _latest_metric(member)
    plan = _latest_plan(member)
    last_checkin = _last_checkin(member)
    pt_left = _pt_sessions_left(member)
    alert = None
    alert_tone = "green"
    if pt_left <= 1:
        alert = "PT gần hết"
        alert_tone = "amber"
    elif not last_checkin:
        alert = "Ít đến phòng"
        alert_tone = "amber"
    elif plan is None:
        alert = "Cần lộ trình"
        alert_tone = "blue"
    current_status = current_pkg.status if current_pkg else "NONE"
    return {
        "id": member.id,
        "fullName": member.full_name,
        "name": member.full_name,
        "memberCode": member.member_code,
        "code": member.member_code,
        "phone": member.phone,
        "email": member.email,
        "package": current_pkg.plan.name if current_pkg else "Chưa có gói",
        "packageStatus": current_status,
        "packageStatusLabel": _label(current_status),
        "packageEndDate": iso_date(current_pkg.end_date) if current_pkg else None,
        "debtAmount": money_to_float(getattr(member, "debt_amount", 0)),
        "ptSessionsLeft": pt_left,
        "groupClassesLeft": _group_classes_left(member),
        "lastCheckin": last_checkin,
        "goal": member.training_goal or "Chưa cập nhật",
        "healthNote": member.health_note or "Không có ghi chú sức khỏe",
        "alert": alert,
        "alertTone": alert_tone,
        "upcomingPt": {
            "date": iso_date(local_time(upcoming.start_time).date()),
            "time": local_time(upcoming.start_time).strftime("%H:%M"),
            "room": upcoming.room,
            "status": upcoming.status,
            "statusLabel": _label(upcoming.status),
        } if upcoming else None,
        "bodyMetrics": metric,
        "workoutPlan": plan,
        "recentNote": member.note or member.health_note,
    }


def _schedule_item_from_pt(booking: PTSessionBooking):
    start_local = local_time(booking.start_time)
    end_local = local_time(booking.end_time)
    return {
        "id": f"pt-{booking.id}",
        "rawId": booking.id,
        "bookingId": booking.booking_code,
        "date": iso_date(start_local.date()) if start_local else None,
        "dateLabel": start_local.strftime("%d/%m/%Y") if start_local else "--",
        "time": f"{start_local.strftime('%H:%M')} - {end_local.strftime('%H:%M')}" if start_local and end_local else "--",
        "startLabel": start_local.strftime("%H:%M") if start_local else "--",
        "endLabel": end_local.strftime("%H:%M") if end_local else "--",
        "type": "PT",
        "typeLabel": "PT 1-1",
        "title": booking.member.full_name,
        "memberName": booking.member.full_name,
        "memberCode": booking.member.member_code,
        "memberPhone": booking.member.phone,
        "memberOrClass": booking.member.full_name,
        "room": booking.room,
        "status": booking.status,
        "statusLabel": _label(booking.status),
        "startTime": iso_dt(booking.start_time),
        "endTime": iso_dt(booking.end_time),
        "enrolledCount": None,
        "capacity": 1,
        "note": booking.note,
        "canRecord": booking.status not in [PTBookingStatus.CANCELLED, PTBookingStatus.COMPLETED, PTBookingStatus.NO_SHOW],
    }


def _schedule_item_from_class(session: GroupClassSession):
    start_local = local_time(session.start_time)
    end_local = local_time(session.end_time)
    enrolled = session.class_bookings.filter(status__in=[ClassBookingStatus.BOOKED, ClassBookingStatus.CHECKED_IN]).count()
    return {
        "id": f"class-{session.id}",
        "rawId": session.id,
        "bookingId": session.session_code,
        "date": iso_date(start_local.date()) if start_local else None,
        "dateLabel": start_local.strftime("%d/%m/%Y") if start_local else "--",
        "time": f"{start_local.strftime('%H:%M')} - {end_local.strftime('%H:%M')}" if start_local and end_local else "--",
        "startLabel": start_local.strftime("%H:%M") if start_local else "--",
        "endLabel": end_local.strftime("%H:%M") if end_local else "--",
        "type": "GROUP_CLASS",
        "typeLabel": "Lớp nhóm",
        "title": session.group_class.name,
        "memberName": session.group_class.name,
        "memberCode": "",
        "memberOrClass": session.group_class.name,
        "room": session.room,
        "status": session.status,
        "statusLabel": _label(session.status),
        "startTime": iso_dt(session.start_time),
        "endTime": iso_dt(session.end_time),
        "enrolledCount": enrolled,
        "capacity": session.capacity,
        "note": session.note,
        "canRecord": session.status not in [ClassSessionStatus.CANCELLED, ClassSessionStatus.COMPLETED],
    }


def _schedule_for_day(user, day):
    start = timezone.make_aware(timezone.datetime.combine(day, timezone.datetime.min.time()))
    end = start + timezone.timedelta(days=1)
    pt_qs = PTSessionBooking.objects.select_related("member").filter(trainer=user, start_time__gte=start, start_time__lt=end).order_by("start_time")
    class_qs = GroupClassSession.objects.select_related("group_class").filter(instructor=user, start_time__gte=start, start_time__lt=end).order_by("start_time")
    items = [_schedule_item_from_pt(b) for b in pt_qs] + [_schedule_item_from_class(s) for s in class_qs]
    return sorted(items, key=lambda item: item.get("startTime") or "")


def _today_schedule(user):
    return _schedule_for_day(user, timezone.localdate())


class PTOverviewView(APIView):
    permission_classes = [IsPT]

    def get(self, request):
        members = list(get_assigned_members_for_pt(request.user).prefetch_related("packages", "packages__plan")[:100])
        today_schedule = _today_schedule(request.user)
        week_start = timezone.localdate() - timezone.timedelta(days=timezone.localdate().weekday())
        week_end = week_start + timezone.timedelta(days=7)
        week_start_dt = timezone.make_aware(timezone.datetime.combine(week_start, timezone.datetime.min.time()))
        week_end_dt = timezone.make_aware(timezone.datetime.combine(week_end, timezone.datetime.min.time()))
        recent_metrics = BodyMetric.objects.select_related("member").filter(trainer=request.user).order_by("-measured_at")[:8]
        care_base_qs = CareTicket.objects.select_related("member").filter(Q(assigned_to=request.user) | Q(member__assigned_pt=request.user))
        care_qs = care_base_qs.order_by("due_at", "-created_at")[:10]
        plans_need_update = []
        for m in members[:50]:
            plan = m.workout_plans.order_by("-updated_at").first()
            if not plan or plan.updated_at < timezone.now() - timezone.timedelta(days=21):
                plans_need_update.append({
                    "memberId": m.id,
                    "memberName": m.full_name,
                    "planName": plan.title if plan else "Chưa có lộ trình",
                    "reason": "Cần cập nhật lộ trình tập",
                })
        data = {
            "profile": _pt_profile(request.user),
            "kpi": {
                "todaySessions": len(today_schedule),
                "assignedMembers": len(members),
                "weekSessions": PTSessionBooking.objects.filter(trainer=request.user, start_time__gte=week_start_dt, start_time__lt=week_end_dt).count()
                + GroupClassSession.objects.filter(instructor=request.user, start_time__gte=week_start_dt, start_time__lt=week_end_dt).count(),
                "plansNeedUpdate": len(plans_need_update),
                "metricsUpdated": BodyMetric.objects.filter(trainer=request.user, measured_at__gte=week_start_dt).count(),
                "careTicketsPending": care_base_qs.filter(status__in=[CareTicket.Status.NEW, CareTicket.Status.IN_PROGRESS, CareTicket.Status.OVERDUE]).count(),
            },
            "todaySchedule": today_schedule,
            "assignedMembers": [_member_row(m) for m in members[:12]],
            "plansNeedUpdate": plans_need_update[:8],
            "recentBodyMetrics": [
                {
                    "id": metric.id,
                    "date": iso_date(local_time(metric.measured_at).date()),
                    "memberName": metric.member.full_name,
                    "memberCode": metric.member.member_code,
                    "weight": decimal_to_float(metric.weight),
                    "bodyFat": decimal_to_float(metric.body_fat),
                    "bmi": decimal_to_float(metric.bmi),
                }
                for metric in recent_metrics
            ],
            "careTickets": [
                {
                    "id": ticket.id,
                    "memberName": ticket.member.full_name,
                    "memberCode": ticket.member.member_code,
                    "reason": ticket.reason_label or ticket.reason,
                    "status": ticket.status,
                    "statusLabel": CARE_STATUS_LABELS.get(ticket.status, ticket.status),
                    "riskLevel": ticket.risk_level,
                    "dueDate": iso_date(ticket.due_date),
                    "note": ticket.result_note or ticket.note or "",
                }
                for ticket in care_qs
            ],
        }
        return Response(data)


class PTScheduleView(APIView):
    permission_classes = [IsPT]

    def get(self, request):
        date = request.query_params.get("date")
        try:
            day = timezone.datetime.strptime(date, "%Y-%m-%d").date() if date else timezone.localdate()
        except ValueError:
            return Response({"detail": "Ngày xem lịch không hợp lệ."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"date": iso_date(day), "items": _schedule_for_day(request.user, day)})


class PTScheduleRecordView(APIView):
    permission_classes = [IsPT]

    def post(self, request, item_id: str):
        action = (request.data.get("action") or "").upper()
        note = request.data.get("note") or ""
        if item_id.startswith("pt-"):
            booking_id = item_id.replace("pt-", "", 1)
            booking = PTSessionBooking.objects.select_related("member").get(id=booking_id, trainer=request.user)
            if action == "COMPLETE":
                booking.status = PTBookingStatus.COMPLETED
                booking.completed_at = timezone.now()
                if note:
                    booking.note = note
                booking.save(update_fields=["status", "completed_at", "note", "updated_at"])
                log_action = ScheduleActivityAction.COMPLETE_PT_BOOKING
            elif action == "NO_SHOW":
                booking.status = PTBookingStatus.NO_SHOW
                if note:
                    booking.note = note
                booking.save(update_fields=["status", "note", "updated_at"])
                log_action = ScheduleActivityAction.NO_SHOW_PT_BOOKING
            else:
                return Response({"detail": "Hành động không hợp lệ."}, status=status.HTTP_400_BAD_REQUEST)
            ScheduleActivityLog.objects.create(actor=request.user, action=log_action, target_type="PTSessionBooking", target_id=booking.booking_code, note=note)
            return Response(_schedule_item_from_pt(booking))
        if item_id.startswith("class-"):
            session_id = item_id.replace("class-", "", 1)
            session = GroupClassSession.objects.select_related("group_class").get(id=session_id, instructor=request.user)
            if action == "COMPLETE":
                session.status = ClassSessionStatus.COMPLETED
                if note:
                    session.note = note
                session.save(update_fields=["status", "note", "updated_at"])
                ScheduleActivityLog.objects.create(actor=request.user, action=ScheduleActivityAction.CREATE_CLASS_SESSION, target_type="GroupClassSession", target_id=session.session_code, note=f"PT hoàn tất lớp. {note}".strip())
                return Response(_schedule_item_from_class(session))
            return Response({"detail": "Lớp nhóm chỉ hỗ trợ đánh dấu hoàn tất."}, status=status.HTTP_400_BAD_REQUEST)
        return Response({"detail": "Không tìm thấy lịch."}, status=status.HTTP_404_NOT_FOUND)


class PTStudentsView(APIView):
    permission_classes = [IsPT]

    def get(self, request):
        members = get_assigned_members_for_pt(request.user).prefetch_related("packages", "packages__plan")
        return Response({"items": [_member_row(m) for m in members]})


class PTStudentDetailView(APIView):
    permission_classes = [IsPT]

    def get(self, request, member_code):
        member = Member.objects.get(member_code=member_code)
        assert_assigned_pt(request.user, member)
        metrics = [self._metric_row(metric) for metric in member.body_metrics.filter(trainer=request.user).order_by("-measured_at")[:12]]
        return Response({"member": _member_row(member), "metrics": metrics, "workoutPlan": _latest_plan(member)})

    def _metric_row(self, metric):
        return {
            "id": metric.id,
            "memberName": metric.member.full_name,
            "memberCode": metric.member.member_code,
            "measuredAt": iso_dt(metric.measured_at),
            "date": iso_date(local_time(metric.measured_at).date()),
            "weight": decimal_to_float(metric.weight),
            "height": decimal_to_float(metric.height),
            "bmi": decimal_to_float(metric.bmi),
            "bodyFat": decimal_to_float(metric.body_fat),
            "waist": decimal_to_float(metric.waist),
            "chest": decimal_to_float(metric.chest),
            "hip": decimal_to_float(metric.hip),
            "note": metric.note,
        }


class PTBodyMetricsView(APIView):
    permission_classes = [IsPT]

    def get(self, request, member_code=None):
        qs = BodyMetric.objects.select_related("member").filter(trainer=request.user)
        if member_code:
            member = Member.objects.get(member_code=member_code)
            assert_assigned_pt(request.user, member)
            qs = qs.filter(member=member)
        return Response({"items": [self._row(metric) for metric in qs.order_by("-measured_at")[:100]]})

    def post(self, request, member_code):
        member = Member.objects.get(member_code=member_code)
        assert_assigned_pt(request.user, member)
        data = request.data
        weight = data.get("weight")
        height = data.get("height")
        bmi = data.get("bmi")
        if not bmi and weight and height:
            h_m = Decimal(str(height)) / Decimal("100")
            if h_m > 0:
                bmi = Decimal(str(weight)) / (h_m * h_m)
        metric = BodyMetric.objects.create(
            member=member,
            trainer=request.user,
            weight=weight or None,
            height=height or None,
            bmi=bmi or None,
            body_fat=data.get("body_fat") or data.get("bodyFat") or None,
            waist=data.get("waist") or None,
            chest=data.get("chest") or None,
            hip=data.get("hip") or None,
            note=data.get("note", ""),
        )
        return Response(self._row(metric), status=status.HTTP_201_CREATED)

    def _row(self, metric):
        return {
            "id": metric.id,
            "memberName": metric.member.full_name,
            "memberCode": metric.member.member_code,
            "measuredAt": iso_dt(metric.measured_at),
            "date": iso_date(local_time(metric.measured_at).date()),
            "weight": decimal_to_float(metric.weight),
            "height": decimal_to_float(metric.height),
            "bmi": decimal_to_float(metric.bmi),
            "bodyFat": decimal_to_float(metric.body_fat),
            "waist": decimal_to_float(metric.waist),
            "chest": decimal_to_float(metric.chest),
            "hip": decimal_to_float(metric.hip),
            "note": metric.note,
        }


class PTWorkoutPlansView(APIView):
    permission_classes = [IsPT]

    def get(self, request, member_code=None, plan_id=None):
        qs = WorkoutPlan.objects.select_related("member").prefetch_related("exercises").filter(trainer=request.user)
        if plan_id:
            plan = get_object_or_404(qs, id=plan_id)
            assert_assigned_pt(request.user, plan.member)
            return Response(self._row(plan))
        if member_code:
            member = Member.objects.get(member_code=member_code)
            assert_assigned_pt(request.user, member)
            qs = qs.filter(member=member)
        return Response({"items": [self._row(plan) for plan in qs.order_by("-updated_at")[:100]]})

    def post(self, request, member_code):
        member = Member.objects.get(member_code=member_code)
        assert_assigned_pt(request.user, member)
        data = request.data
        start_date = data.get("start_date") or data.get("startDate") or timezone.localdate()
        start_obj = timezone.datetime.strptime(str(start_date), "%Y-%m-%d").date() if isinstance(start_date, str) else start_date
        end_date = data.get("end_date") or data.get("endDate")
        if end_date:
            end_date = timezone.datetime.strptime(str(end_date), "%Y-%m-%d").date() if isinstance(end_date, str) else end_date
        else:
            end_date = start_obj + timezone.timedelta(weeks=12)
        plan_text = data.get("plan_text") or data.get("planText") or ""
        plan = WorkoutPlan.objects.create(
            member=member,
            trainer=request.user,
            title=data.get("title") or data.get("name") or "Lộ trình tập mới",
            goal=data.get("goal", member.training_goal or ""),
            start_date=start_obj,
            end_date=end_date,
            note=_combine_plan_note(data.get("note", ""), plan_text),
        )
        exercises = data.get("exercises", []) or _parse_exercises_from_plan_text(plan_text)
        if not exercises:
            exercises = [
                {"exerciseName": "Khởi động và kiểm tra thể trạng", "sets": 2, "reps": "10 phút", "weight": "", "restSeconds": 45, "note": "Tùy chỉnh theo tình trạng học viên"},
                {"exerciseName": "Bài tập chính theo mục tiêu", "sets": 4, "reps": "8-12", "weight": "Theo RPE", "restSeconds": 90, "note": "PT cập nhật sau buổi đầu"},
                {"exerciseName": "Giãn cơ và phục hồi", "sets": 1, "reps": "5-10 phút", "weight": "", "restSeconds": 30, "note": "Ghi nhận mức độ mệt sau buổi tập"},
            ]
        for idx, ex in enumerate(exercises, start=1):
            WorkoutExercise.objects.create(
                workout_plan=plan,
                day_index=ex.get("day_index") or ex.get("dayIndex") or idx,
                exercise_name=ex.get("exercise_name") or ex.get("exerciseName") or ex.get("name") or "Bài tập",
                sets=ex.get("sets") or 3,
                reps=ex.get("reps") or "10-12",
                weight=ex.get("weight", ""),
                rest_seconds=ex.get("rest_seconds") or ex.get("restSeconds") or 60,
                note=ex.get("note", ""),
            )
        return Response(self._row(plan), status=status.HTTP_201_CREATED)

    def delete(self, request, member_code=None, plan_id=None):
        if not plan_id:
            return Response({"detail": "Thiếu mã lộ trình."}, status=status.HTTP_400_BAD_REQUEST)
        plan = get_object_or_404(WorkoutPlan.objects.select_related("member").filter(trainer=request.user), id=plan_id)
        assert_assigned_pt(request.user, plan.member)
        plan.delete()
        return Response({"ok": True})

    def _row(self, plan):
        public_note, plan_text = _split_plan_note(plan.note)
        exercises = list(plan.exercises.all())
        preview_lines = []
        if plan.goal:
            preview_lines.append(f"Mục tiêu: {plan.goal}")
        for ex in exercises[:3]:
            preview_lines.append(f"Ngày {ex.day_index}: {ex.exercise_name} — {ex.sets} hiệp x {ex.reps}")
        return {
            "id": plan.id,
            "memberName": plan.member.full_name,
            "memberCode": plan.member.member_code,
            "memberPhone": plan.member.phone,
            "title": plan.title,
            "name": plan.title,
            "goal": plan.goal,
            "startDate": iso_date(plan.start_date),
            "endDate": iso_date(plan.end_date),
            "status": plan.status,
            "statusLabel": _label(plan.status),
            "note": public_note,
            "planText": plan_text,
            "previewText": "\n".join(preview_lines),
            "exerciseCount": len(exercises),
            "updatedAt": iso_dt(plan.updated_at),
            "exercises": [
                {
                    "id": ex.id,
                    "dayIndex": ex.day_index,
                    "exerciseName": ex.exercise_name,
                    "sets": ex.sets,
                    "reps": ex.reps,
                    "weight": ex.weight,
                    "restSeconds": ex.rest_seconds,
                    "note": ex.note,
                }
                for ex in exercises
            ],
        }


class PTCareTicketsView(APIView):
    permission_classes = [IsPT]

    def get(self, request):
        tickets = CareTicket.objects.select_related("member").filter(Q(assigned_to=request.user) | Q(member__assigned_pt=request.user)).order_by("due_at", "-created_at")[:100]
        return Response({
            "items": [
                {
                    "id": t.id,
                    "memberName": t.member.full_name,
                    "memberCode": t.member.member_code,
                    "reason": t.reason_label or t.reason,
                    "status": t.status,
                    "statusLabel": CARE_STATUS_LABELS.get(t.status, t.status),
                    "riskLevel": t.risk_level,
                    "dueDate": iso_date(t.due_date),
                    "note": t.result_note or t.note or "",
                }
                for t in tickets
            ]
        })
