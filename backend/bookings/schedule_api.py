from datetime import datetime

from django.contrib.auth import get_user_model
from django.db.models import Q
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet

from fitcore.permissions import IsScheduleNamespaceAllowed
from sales.models import Member, StaffProfile
from entitlements.models import EntitlementType

from .models import ClassBooking, ClassBookingStatus, GroupClass, GroupClassLevel, GroupClassSession, PTSessionBooking, WaitlistEntry, WaitlistStatus
from . import schedule_services as svc

User = get_user_model()


def parse_dt(value):
    dt = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    return dt if timezone.is_aware(dt) else timezone.make_aware(dt)


def parse_date(value):
    return datetime.strptime(value, "%Y-%m-%d").date() if value else None


def person_name(user):
    return getattr(getattr(user, "staff_profile", None), "full_name", "") or getattr(getattr(user, "profile", None), "full_name", "") or user.get_full_name() or user.username


class PTCreateSerializer(serializers.Serializer):
    member = serializers.IntegerField(required=False)
    member_id = serializers.IntegerField(required=False)
    member_code = serializers.CharField(required=False, allow_blank=True)
    trainer = serializers.IntegerField(required=False)
    trainer_id = serializers.IntegerField(required=False)
    start_time = serializers.DateTimeField()
    end_time = serializers.DateTimeField()
    room = serializers.CharField(required=False, allow_blank=True)
    note = serializers.CharField(required=False, allow_blank=True)


class CancelSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True)
    cancel_reason = serializers.CharField(required=False, allow_blank=True)


class GroupClassCreateSerializer(serializers.Serializer):
    name = serializers.CharField()
    level = serializers.ChoiceField(choices=GroupClassLevel.choices, default=GroupClassLevel.ALL)
    capacity = serializers.IntegerField(required=False, min_value=1)
    default_capacity = serializers.IntegerField(required=False, min_value=1)
    duration = serializers.IntegerField(required=False, min_value=1)
    duration_minutes = serializers.IntegerField(required=False, min_value=1)
    description = serializers.CharField(required=False, allow_blank=True)


class ClassSessionCreateSerializer(serializers.Serializer):
    group_class = serializers.IntegerField(required=False)
    group_class_id = serializers.IntegerField(required=False)
    instructor = serializers.IntegerField(required=False)
    instructor_id = serializers.IntegerField(required=False)
    start_time = serializers.DateTimeField()
    end_time = serializers.DateTimeField()
    room = serializers.CharField(required=False, allow_blank=True)
    capacity = serializers.IntegerField(min_value=1)
    note = serializers.CharField(required=False, allow_blank=True)


class ClassBookingCreateSerializer(serializers.Serializer):
    session = serializers.IntegerField(required=False)
    session_id = serializers.IntegerField(required=False)
    member = serializers.IntegerField(required=False)
    member_id = serializers.IntegerField(required=False)
    member_code = serializers.CharField(required=False, allow_blank=True)




class ClassMemberActionSerializer(serializers.Serializer):
    member = serializers.IntegerField(required=False)
    member_id = serializers.IntegerField(required=False)
    member_code = serializers.CharField(required=False, allow_blank=True)
    note = serializers.CharField(required=False, allow_blank=True)


class PTSlotsQuerySerializer(serializers.Serializer):
    member = serializers.IntegerField(required=False)
    member_id = serializers.IntegerField(required=False)
    member_code = serializers.CharField(required=False, allow_blank=True)
    trainer = serializers.IntegerField(required=False)
    trainer_id = serializers.IntegerField(required=False)
    date = serializers.DateField()
    duration_minutes = serializers.IntegerField(required=False, min_value=15, max_value=180, default=60)


class ScheduleViewSet(ViewSet):
    permission_classes = [IsScheduleNamespaceAllowed]

    def _member(self, data):
        mid = data.get("member") or data.get("member_id")
        qs = Member.objects.all()
        member = qs.filter(id=mid).first() if mid else qs.filter(member_code=data.get("member_code", "")).first()
        if not member:
            raise serializers.ValidationError({"detail": "Không tìm thấy hội viên."})
        return member

    def _trainer(self, data, key="trainer"):
        uid = data.get(key) or data.get(f"{key}_id") or data.get("instructor") or data.get("instructor_id")
        user = User.objects.filter(id=uid).first()
        if not user:
            raise serializers.ValidationError({"detail": "Không tìm thấy huấn luyện viên."})
        return user

    def summary(self, request):
        return Response(svc.build_schedule_summary(parse_date(request.query_params.get("date_from")), parse_date(request.query_params.get("date_to")), request.query_params))

    def events(self, request):
        return Response(svc.build_calendar_events(parse_date(request.query_params.get("date_from") or request.query_params.get("date")), parse_date(request.query_params.get("date_to") or request.query_params.get("date")), request.query_params))

    def activity_logs(self, request):
        return Response(svc.build_schedule_activity_logs(request.query_params.get("limit", 20)))

    def trainers(self, request):
        qs = User.objects.filter(staff_profile__role=StaffProfile.Role.PT).select_related("staff_profile")
        return Response([{"id": u.id, "name": person_name(u), "status": u.staff_profile.status} for u in qs])

    def members(self, request):
        q = request.query_params.get("search", "")
        qs = Member.objects.all().order_by("full_name")
        if q:
            qs = qs.filter(Q(full_name__icontains=q) | Q(member_code__icontains=q) | Q(phone__icontains=q))
        return Response([{"id": m.id, "member_code": m.member_code, "full_name": m.full_name, "phone": m.phone, "current_package_name": m.current_package_name} for m in qs[:50]])

    def member_search(self, request):
        q = request.query_params.get("q") or request.query_params.get("search") or ""
        benefit = request.query_params.get("benefit") or ""
        return Response(svc.search_members_for_booking(q=q, benefit=benefit, limit=int(request.query_params.get("limit", 20))))

    def trainer_search(self, request):
        q = request.query_params.get("q") or request.query_params.get("search") or ""
        return Response(svc.search_trainers_for_booking(q=q, date_value=parse_date(request.query_params.get("date")), limit=int(request.query_params.get("limit", 20))))

    def member_booking_context(self, request):
        member = self._member(request.query_params)
        return Response(svc.get_member_booking_context(member))

    def pt_available_slots(self, request):
        ser = PTSlotsQuerySerializer(data=request.query_params)
        ser.is_valid(raise_exception=True)
        data = ser.validated_data
        member = None
        if data.get("member") or data.get("member_id") or data.get("member_code"):
            member = self._member(data)
        trainer = self._trainer(data)
        return Response(svc.build_pt_available_slots(member, trainer, data["date"], data.get("duration_minutes") or 60))

    def class_session_options(self, request):
        return Response(svc.build_class_session_options(
            parse_date(request.query_params.get("date_from") or request.query_params.get("date")),
            parse_date(request.query_params.get("date_to") or request.query_params.get("date")),
            search=request.query_params.get("q") or request.query_params.get("search") or "",
            only_bookable=request.query_params.get("only_bookable") in ["1", "true", "True"],
        ))


class PTBookingViewSet(ScheduleViewSet):
    def list(self, request):
        data = svc.build_calendar_events(parse_date(request.query_params.get("date_from") or request.query_params.get("date")), parse_date(request.query_params.get("date_to") or request.query_params.get("date")), {**request.query_params, "kind": "PT_SESSION"})
        return Response(data)

    def create(self, request):
        ser = PTCreateSerializer(data=request.data); ser.is_valid(raise_exception=True)
        b = svc.create_pt_booking(self._member(ser.validated_data), self._trainer(ser.validated_data), ser.validated_data["start_time"], ser.validated_data["end_time"], request.user, ser.validated_data.get("room"), ser.validated_data.get("note"))
        return Response(self._detail(b), status=status.HTTP_201_CREATED)

    def retrieve(self, request, pk=None):
        b = PTSessionBooking.objects.select_related("member", "trainer", "entitlement").filter(id=pk).first()
        if not b: return Response({"detail": "Không tìm thấy lịch PT."}, status=404)
        return Response(self._detail(b))

    def _detail(self, b):
        logs = svc.ScheduleActivityLog.objects.filter(target_type="PTSessionBooking", target_id=str(b.id))[:10]
        return {"id": b.id, "booking_code": b.booking_code, "kind": "PT_SESSION", "kind_label": "PT 1-1", "member": {"id": b.member_id, "name": b.member.full_name, "code": b.member.member_code, "phone": b.member.phone}, "trainer": {"id": b.trainer_id, "name": person_name(b.trainer)}, "start_time": b.start_time.isoformat(), "end_time": b.end_time.isoformat(), "room": b.room, "status": b.status, "status_label": svc.STATUS_LABELS.get(b.status, b.status), "checked_in_at": b.checked_in_at.isoformat() if b.checked_in_at else None, "completed_at": b.completed_at.isoformat() if b.completed_at else None, "note": b.note, "entitlement": {"remaining_qty": b.entitlement.remaining_qty, "total_qty": b.entitlement.total_qty, "unit": b.entitlement.unit, "expiry_date": b.entitlement.expiry_date.isoformat()} if b.entitlement_id else None, "debt": {"amount": str(b.member.debt_amount), "has_debt": b.member.debt_amount > 0}, "allowed_actions": self._actions(b), "logs": [{"time": l.created_at.isoformat(), "action_label": svc.ACTION_LABELS.get(l.action,l.action), "actor": svc.actor_name(l.actor), "note": l.note} for l in logs]}

    def _actions(self, b):
        return {"confirm": b.status == "PENDING", "check_in": b.status in ["PENDING", "CONFIRMED"], "complete": b.status in ["PENDING", "CONFIRMED", "CHECKED_IN"], "cancel": b.status not in ["CANCELLED", "COMPLETED"], "no_show": b.status in ["PENDING", "CONFIRMED"]}

    @action(detail=True, methods=["post"], url_path="confirm")
    def confirm(self, request, pk=None): return Response(self._detail(svc.confirm_pt_booking(PTSessionBooking.objects.get(id=pk), request.user)))
    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        ser = CancelSerializer(data=request.data); ser.is_valid(raise_exception=True)
        return Response(self._detail(svc.cancel_pt_booking(PTSessionBooking.objects.get(id=pk), request.user, ser.validated_data.get("reason") or ser.validated_data.get("cancel_reason") or "")))
    @action(detail=True, methods=["post"], url_path="check-in")
    def check_in(self, request, pk=None): return Response(self._detail(svc.checkin_pt_booking(PTSessionBooking.objects.get(id=pk), request.user)))
    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None): return Response(self._detail(svc.complete_pt_booking(PTSessionBooking.objects.get(id=pk), request.user)))
    @action(detail=True, methods=["post"], url_path="no-show")
    def no_show(self, request, pk=None): return Response(self._detail(svc.mark_pt_no_show(PTSessionBooking.objects.get(id=pk), request.user)))


class GroupClassViewSet(ScheduleViewSet):
    def list(self, request):
        qs = GroupClass.objects.all()
        return Response([{"id": c.id, "name": c.name, "description": c.description, "level": c.level, "level_label": c.get_level_display(), "default_capacity": c.default_capacity, "duration_minutes": c.duration_minutes, "status": c.status} for c in qs])
    def create(self, request):
        ser = GroupClassCreateSerializer(data=request.data); ser.is_valid(raise_exception=True)
        d = ser.validated_data; c = svc.create_group_class(d["name"], d.get("level"), d.get("capacity") or d.get("default_capacity") or 20, d.get("duration") or d.get("duration_minutes") or 60, d.get("description", ""))
        return Response({"id": c.id, "name": c.name, "level": c.level, "default_capacity": c.default_capacity, "duration_minutes": c.duration_minutes}, status=201)


class ClassSessionViewSet(ScheduleViewSet):
    def list(self, request):
        return Response(svc.build_calendar_events(parse_date(request.query_params.get("date_from") or request.query_params.get("date")), parse_date(request.query_params.get("date_to") or request.query_params.get("date")), {**request.query_params, "kind": "GROUP_CLASS"}))
    def create(self, request):
        ser = ClassSessionCreateSerializer(data=request.data); ser.is_valid(raise_exception=True); d = ser.validated_data
        group_class = GroupClass.objects.get(id=d.get("group_class") or d.get("group_class_id"))
        s = svc.create_group_class_session(group_class, self._trainer(d, "instructor"), d["start_time"], d["end_time"], d.get("room"), d["capacity"], request.user, d.get("note", ""))
        return Response(self._detail(s), status=201)
    def retrieve(self, request, pk=None): return Response(self._detail(GroupClassSession.objects.get(id=pk)))
    def _detail(self, s):
        booked = s.class_bookings.filter(status__in=svc.ACTIVE_CLASS_BOOKING_STATUSES).count(); wait = s.waitlist_entries.filter(status=WaitlistStatus.WAITING).count()
        return {"id": s.id, "session_code": s.session_code, "kind": "GROUP_CLASS", "kind_label": "Lớp nhóm", "class_name": s.group_class.name, "group_class": {"id": s.group_class_id, "name": s.group_class.name, "level_label": s.group_class.get_level_display()}, "instructor": {"id": s.instructor_id, "name": person_name(s.instructor)}, "start_time": s.start_time.isoformat(), "end_time": s.end_time.isoformat(), "room": s.room, "capacity": s.capacity, "booked_count": booked, "waitlist_count": wait, "fill_rate": round(booked*100/s.capacity) if s.capacity else 0, "status": s.status, "status_label": svc.STATUS_LABELS.get(s.status,s.status), "note": s.note, "attendees": [{"id": b.id, "member_name": b.member.full_name, "member_code": b.member.member_code, "status": b.status, "status_label": svc.STATUS_LABELS.get(b.status,b.status)} for b in s.class_bookings.select_related("member")], "allowed_actions": {"cancel": s.status not in ["CANCELLED", "COMPLETED"]}}
    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        ser = CancelSerializer(data=request.data); ser.is_valid(raise_exception=True)
        return Response(self._detail(svc.cancel_group_class_session(GroupClassSession.objects.get(id=pk), request.user, ser.validated_data.get("reason") or ser.validated_data.get("cancel_reason") or "")))
    @action(detail=True, methods=["post"], url_path="check-in-all")
    def check_in_all(self, request, pk=None):
        return Response(self._detail(svc.checkin_all_class_bookings(GroupClassSession.objects.get(id=pk), request.user)))
    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None):
        return Response(self._detail(svc.complete_group_class_session(GroupClassSession.objects.get(id=pk), request.user)))

    @action(detail=True, methods=["post"], url_path="book-member")
    def book_member(self, request, pk=None):
        ser = ClassMemberActionSerializer(data=request.data); ser.is_valid(raise_exception=True)
        booking = svc.book_group_class(GroupClassSession.objects.get(id=pk), self._member(ser.validated_data), request.user)
        detail = self._detail(GroupClassSession.objects.get(id=pk))
        detail["last_booking"] = ClassBookingViewSet()._row(booking)
        detail["booking_result"] = "WAITLISTED" if booking.status == ClassBookingStatus.WAITLISTED else "BOOKED"
        return Response(detail, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="waitlist-member")
    def waitlist_member(self, request, pk=None):
        ser = ClassMemberActionSerializer(data=request.data); ser.is_valid(raise_exception=True)
        booking = svc.waitlist_member_for_class(GroupClassSession.objects.get(id=pk), self._member(ser.validated_data), request.user)
        detail = self._detail(GroupClassSession.objects.get(id=pk))
        detail["last_booking"] = ClassBookingViewSet()._row(booking)
        detail["booking_result"] = "WAITLISTED"
        return Response(detail, status=status.HTTP_201_CREATED)


class ClassBookingViewSet(ScheduleViewSet):
    def list(self, request):
        qs = ClassBooking.objects.select_related("session", "session__group_class", "member").all()[:100]
        return Response([self._row(b) for b in qs])
    def create(self, request):
        ser = ClassBookingCreateSerializer(data=request.data); ser.is_valid(raise_exception=True); d=ser.validated_data
        b = svc.book_group_class(GroupClassSession.objects.get(id=d.get("session") or d.get("session_id")), self._member(d), request.user)
        return Response(self._row(b), status=201)
    def _row(self, b): return {"id": b.id, "booking_code": b.booking_code, "session_id": b.session_id, "class_name": b.session.group_class.name, "member_name": b.member.full_name, "member_code": b.member.member_code, "status": b.status, "status_label": svc.STATUS_LABELS.get(b.status,b.status), "start_time": b.session.start_time.isoformat(), "end_time": b.session.end_time.isoformat(), "room": b.session.room, "checked_in_at": b.checked_in_at.isoformat() if b.checked_in_at else None}
    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        ser = CancelSerializer(data=request.data); ser.is_valid(raise_exception=True)
        return Response(self._row(svc.cancel_class_booking(ClassBooking.objects.get(id=pk), request.user, ser.validated_data.get("reason") or ser.validated_data.get("cancel_reason") or "")))
    @action(detail=True, methods=["post"], url_path="check-in")
    def check_in(self, request, pk=None): return Response(self._row(svc.checkin_class_booking(ClassBooking.objects.get(id=pk), request.user)))
    @action(detail=True, methods=["post"], url_path="no-show")
    def no_show(self, request, pk=None): return Response(self._row(svc.mark_class_no_show(ClassBooking.objects.get(id=pk), request.user)))


class WaitlistViewSet(ScheduleViewSet):
    def list(self, request):
        qs = WaitlistEntry.objects.select_related("member", "session", "session__group_class").filter(status=WaitlistStatus.WAITING)
        return Response([{"id": w.id, "member_name": w.member.full_name, "member_code": w.member.member_code, "class_name": w.session.group_class.name, "session_code": w.session.session_code, "position": w.position, "room": w.session.room, "start_time": w.session.start_time.isoformat(), "status": w.status} for w in qs])
    @action(detail=True, methods=["post"], url_path="promote")
    def promote(self, request, pk=None):
        b = svc.promote_waitlist(WaitlistEntry.objects.get(id=pk), request.user)
        return Response({"id": b.id, "booking_code": b.booking_code, "status": b.status, "message": "Đã chuyển hội viên từ danh sách chờ vào lớp."})
