from __future__ import annotations

from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsReceptionist

from .care_services import (
    ACTION_LABELS,
    OPEN_STATUSES,
    build_ticket_detail,
    close_care_ticket_failed,
    close_care_ticket_success,
    mark_overdue_tickets,
    record_care_contact,
    ticket_to_dict,
    update_care_ticket_status,
)
from .models import CareTicket, CareTicketLog


FRONT_DESK_REASONS = [
    CareTicket.Reason.DEBT,
    CareTicket.Reason.PACKAGE_EXPIRING,
    CareTicket.Reason.EXPIRING_PACKAGE,
    CareTicket.Reason.PACKAGE_EXPIRED,
    CareTicket.Reason.EXPIRED_PACKAGE,
    CareTicket.Reason.REJECTED_CHECKIN,
    CareTicket.Reason.ENTITLEMENT_WARNING,
    CareTicket.Reason.ENTITLEMENT_EXHAUSTED,
]


def _visible_qs(user):
    """Tickets a receptionist can reasonably work on.

    The receptionist sees tickets explicitly assigned to them plus unassigned
    front-desk tickets such as debt, renewal and QR/check-in support. Manager
    still owns the full care dashboard via manager endpoints.
    """
    return (
        CareTicket.objects.select_related("member", "assigned_to", "assigned_to__staff_profile")
        .filter(
            Q(assigned_to=user)
            | Q(assigned_to__isnull=True, status__in=OPEN_STATUSES, reason__in=FRONT_DESK_REASONS)
        )
        .order_by("due_at", "-created_at", "-id")
    )


def _apply_filters(qs, request):
    q = (request.query_params.get("q") or "").strip()
    if q:
        qs = qs.filter(
            Q(ticket_code__icontains=q)
            | Q(member__full_name__icontains=q)
            | Q(member__member_code__icontains=q)
            | Q(member__phone__icontains=q)
        )
    for field in ["status", "risk_level", "reason", "priority"]:
        value = request.query_params.get(field)
        if value:
            qs = qs.filter(**{field: value})
    return qs


def _quick_member(ticket):
    member = ticket.member
    return {
        "member_code": member.member_code,
        "member_name": member.full_name,
        "phone": member.phone,
        "status": member.status,
        "assigned_pt_name": getattr(getattr(member.assigned_pt, "staff_profile", None), "full_name", "") if getattr(member, "assigned_pt_id", None) else "",
    }


def _workspace(user):
    mark_overdue_tickets()
    qs = _visible_qs(user)
    today = timezone.localdate()
    open_qs = qs.filter(status__in=OPEN_STATUSES)
    due_today = open_qs.filter(Q(due_at__date__lte=today) | Q(due_date__lte=today))
    debt_qs = open_qs.filter(reason=CareTicket.Reason.DEBT)
    renewal_qs = open_qs.filter(reason__in=[CareTicket.Reason.PACKAGE_EXPIRING, CareTicket.Reason.EXPIRING_PACKAGE])
    qr_qs = open_qs.filter(reason=CareTicket.Reason.REJECTED_CHECKIN)
    done_today = qs.filter(status=CareTicket.Status.SUCCESSFUL, resolved_at__date=today).count()
    recent_logs = CareTicketLog.objects.select_related("ticket", "ticket__member", "actor").filter(ticket__in=qs[:200]).order_by("-created_at", "-id")[:20]
    return {
        "summary": {
            "open_tickets": open_qs.count(),
            "due_today": due_today.count(),
            "renewal_soon": renewal_qs.count(),
            "qr_support": qr_qs.count(),
            "done_today": done_today,
            "debt_tickets": debt_qs.count(),
        },
        "tickets": [ticket_to_dict(t) for t in qs[:30]],
        "due_today": [ticket_to_dict(t) for t in due_today[:10]],
        "debt_members": [{**_quick_member(t), "debt_amount": build_ticket_detail(t).get("debt_amount", 0)} for t in debt_qs[:6]],
        "renewal_members": [ticket_to_dict(t) for t in renewal_qs[:6]],
        "qr_members": [ticket_to_dict(t) for t in qr_qs[:6]],
        "recent_logs": [
            {
                "id": log.id,
                "ticket_code": log.ticket.ticket_code,
                "member_name": log.ticket.member.full_name,
                "action": log.action,
                "action_label": ACTION_LABELS.get(log.action, log.action),
                "actor": getattr(log.actor, "username", None),
                "note": log.note,
                "created_at": log.created_at,
            }
            for log in recent_logs
        ],
    }


class ReceptionistCareWorkspaceView(APIView):
    permission_classes = [IsReceptionist]

    def get(self, request):
        return Response(_workspace(request.user))


class ReceptionistCareTicketListView(APIView):
    permission_classes = [IsReceptionist]

    def get(self, request):
        qs = _apply_filters(_visible_qs(request.user), request)
        return Response({"results": [ticket_to_dict(t) for t in qs[:80]]})


class ReceptionistCareTicketDetailView(APIView):
    permission_classes = [IsReceptionist]

    def _get_ticket(self, request, pk: int):
        return _visible_qs(request.user).get(pk=pk)

    def get(self, request, pk: int):
        return Response(build_ticket_detail(self._get_ticket(request, pk)))


class ReceptionistCareTicketProgressView(APIView):
    permission_classes = [IsReceptionist]

    def patch(self, request, pk: int):
        try:
            ticket = _visible_qs(request.user).get(pk=pk)
            # Claim unassigned front-desk tickets automatically when receptionist works on it.
            assigned_to = ticket.assigned_to or request.user
            next_ticket = update_care_ticket_status(
                ticket,
                request.data.get("status") or ticket.status,
                actor=request.user,
                note=request.data.get("note") or request.data.get("result_note") or "",
                due_at=request.data.get("due_at") or request.data.get("due_date"),
                priority=request.data.get("priority") or ticket.priority,
                assigned_to=assigned_to,
            )
            return Response(build_ticket_detail(next_ticket))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ReceptionistCareTicketLogView(APIView):
    permission_classes = [IsReceptionist]

    def post(self, request, pk: int):
        try:
            ticket = _visible_qs(request.user).get(pk=pk)
            if ticket.assigned_to_id is None:
                ticket.assigned_to = request.user
                ticket.save(update_fields=["assigned_to", "updated_at"])
            next_ticket = record_care_contact(
                ticket,
                actor=request.user,
                contact_method=request.data.get("contact_method") or CareTicketLog.ContactMethod.CALL,
                note=request.data.get("note") or "",
            )
            return Response(build_ticket_detail(next_ticket))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ReceptionistCareTicketSuccessView(APIView):
    permission_classes = [IsReceptionist]

    def post(self, request, pk: int):
        try:
            ticket = _visible_qs(request.user).get(pk=pk)
            return Response(build_ticket_detail(close_care_ticket_success(ticket, request.user, request.data.get("resolution_note") or request.data.get("note") or "")))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)


class ReceptionistCareTicketFailView(APIView):
    permission_classes = [IsReceptionist]

    def post(self, request, pk: int):
        try:
            ticket = _visible_qs(request.user).get(pk=pk)
            return Response(build_ticket_detail(close_care_ticket_failed(ticket, request.user, request.data.get("resolution_note") or request.data.get("note") or "")))
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
