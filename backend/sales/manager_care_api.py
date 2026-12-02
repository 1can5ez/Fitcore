from django.contrib.auth import get_user_model
from django.db.models import Q
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsManager

from .care_services import (
    ACTION_LABELS,
    OPEN_STATUSES,
    build_care_summary,
    build_ticket_detail,
    close_care_ticket_failed,
    close_care_ticket_success,
    create_care_ticket,
    mark_overdue_tickets,
    reason_stats,
    record_care_contact,
    retention_stats,
    scan_churn_risks,
    ticket_to_dict,
    update_care_ticket_status,
    assign_care_ticket,
    RISK_LABELS,
)
from .models import CareTicket, CareTicketLog, ChurnRiskSnapshot, Member, StaffProfile


def _paginate(qs, request):
    page = max(int(request.query_params.get("page", 1)), 1)
    ps = min(max(int(request.query_params.get("page_size", 20)), 1), 100)
    total = qs.count()
    return total, page, ps, qs[(page - 1) * ps : page * ps]


def _user_from_payload(value):
    if not value:
        return None
    staff = StaffProfile.objects.filter(id=value).select_related("user").first()
    if staff:
        return staff.user
    return get_user_model().objects.filter(id=value).first()


class ManagerCareSummaryView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        return Response(build_care_summary())


class ManagerCareTicketListCreateView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        mark_overdue_tickets()
        qs = CareTicket.objects.select_related("member", "assigned_to", "assigned_to__staff_profile").order_by("-created_at", "-id")
        q = (request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(ticket_code__icontains=q) | Q(member__full_name__icontains=q) | Q(member__member_code__icontains=q) | Q(member__phone__icontains=q))
        for field in ["status", "risk_level", "reason"]:
            value = request.query_params.get(field)
            if value:
                qs = qs.filter(**{field: value})
        if request.query_params.get("assigned_to"):
            qs = qs.filter(assigned_to_id=request.query_params["assigned_to"])
        if request.query_params.get("date_from"):
            qs = qs.filter(created_at__date__gte=request.query_params["date_from"])
        if request.query_params.get("date_to"):
            qs = qs.filter(created_at__date__lte=request.query_params["date_to"])
        total, page, ps, items = _paginate(qs, request)
        return Response({"count": total, "page": page, "page_size": ps, "results": [ticket_to_dict(t) for t in items]})

    def post(self, request):
        member_code = request.data.get("member_code") or request.data.get("member")
        member = Member.objects.filter(member_code=member_code).first()
        if not member and str(member_code or "").isdigit():
            member = Member.objects.filter(id=member_code).first()
        if not member:
            return Response({"detail": "Không tìm thấy hội viên."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            ticket = create_care_ticket(
                member=member,
                reason=request.data.get("reason") or CareTicket.Reason.OTHER,
                assigned_to=_user_from_payload(request.data.get("assigned_to")),
                created_by=request.user,
                source=request.data.get("source") or CareTicket.CreatedFrom.MANUAL,
                note=request.data.get("note") or "",
                due_at=request.data.get("due_at") or request.data.get("due_date"),
                risk_level=request.data.get("risk_level") or None,
                priority=request.data.get("priority") or CareTicket.Priority.MEDIUM,
            )
            return Response(ticket_to_dict(ticket), status=status.HTTP_201_CREATED)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ManagerCareTicketDetailUpdateView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk: int):
        return Response(build_ticket_detail(CareTicket.objects.select_related("member", "assigned_to").get(pk=pk)))

    def patch(self, request, pk: int):
        ticket = CareTicket.objects.get(pk=pk)
        try:
            assignee = _user_from_payload(request.data.get("assigned_to")) if "assigned_to" in request.data else None
            updated = update_care_ticket_status(
                ticket,
                request.data.get("status") or ticket.status,
                actor=request.user,
                note=request.data.get("note") or request.data.get("result_note") or request.data.get("resolution_note") or "",
                priority=request.data.get("priority"),
                risk_level=request.data.get("risk_level"),
                due_at=request.data.get("due_at") or request.data.get("due_date"),
                assigned_to=assignee if "assigned_to" in request.data else ticket.assigned_to,
            )
            return Response(ticket_to_dict(updated))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ManagerCareTicketContactView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk: int):
        try:
            ticket = record_care_contact(CareTicket.objects.get(pk=pk), actor=request.user, contact_method=request.data.get("contact_method") or CareTicketLog.ContactMethod.CALL, note=request.data.get("note") or "")
            return Response(build_ticket_detail(ticket))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ManagerCareTicketAssignView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk: int):
        try:
            return Response(ticket_to_dict(assign_care_ticket(CareTicket.objects.get(pk=pk), _user_from_payload(request.data.get("assigned_to")), request.user)))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ManagerCareTicketCloseSuccessView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk: int):
        try:
            return Response(build_ticket_detail(close_care_ticket_success(CareTicket.objects.get(pk=pk), request.user, request.data.get("resolution_note") or request.data.get("note") or "")))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ManagerCareTicketCloseFailedView(APIView):
    permission_classes = [IsManager]

    def post(self, request, pk: int):
        try:
            return Response(build_ticket_detail(close_care_ticket_failed(CareTicket.objects.get(pk=pk), request.user, request.data.get("resolution_note") or request.data.get("note") or "")))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ManagerCareScanRiskView(APIView):
    permission_classes = [IsManager]

    def post(self, request):
        return Response(scan_churn_risks())


class ManagerCareRiskMembersView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        latest_ids = []
        seen = set()
        for snap in ChurnRiskSnapshot.objects.order_by("-generated_at", "-id").select_related("member"):
            if snap.member_id not in seen:
                latest_ids.append(snap.id)
                seen.add(snap.member_id)
        qs = ChurnRiskSnapshot.objects.filter(id__in=latest_ids).select_related("member").order_by("-risk_score")
        if request.query_params.get("risk_level"):
            qs = qs.filter(risk_level=request.query_params["risk_level"])
        total, page, ps, items = _paginate(qs, request)
        return Response({"count": total, "page": page, "page_size": ps, "results": [{"member_code": s.member.member_code, "member_name": s.member.full_name, "phone": s.member.phone, "risk_score": s.risk_score, "risk_level": s.risk_level, "risk_level_label": RISK_LABELS.get(s.risk_level, s.risk_level), "signals": s.signals, "generated_at": s.generated_at} for s in items]})


class ManagerCareReasonStatsView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        return Response({"results": reason_stats()})


class ManagerCareRetentionStatsView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        return Response(retention_stats())


class ManagerCareActivityLogsView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        logs = CareTicketLog.objects.select_related("ticket", "ticket__member", "actor").order_by("-created_at", "-id")[:50]
        return Response({"results": [{"id": l.id, "ticket_code": l.ticket.ticket_code, "member_name": l.ticket.member.full_name, "action": l.action, "action_label": ACTION_LABELS.get(l.action, l.action), "actor": getattr(l.actor, "username", None), "note": l.note, "created_at": l.created_at} for l in logs]})
