from __future__ import annotations

from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsManager, IsMember
from sales.models import AuditLog, MemberFeedback, MemberFeedbackLog
from sales.member_portal_api import _require_member, iso_dt, staff_name


CATEGORY_LABELS = {
    MemberFeedback.Category.SERVICE: "Dịch vụ",
    MemberFeedback.Category.EQUIPMENT: "Thiết bị",
    MemberFeedback.Category.SCHEDULE: "Lịch tập",
    MemberFeedback.Category.TRAINER: "Huấn luyện viên",
    MemberFeedback.Category.PAYMENT: "Thanh toán",
    MemberFeedback.Category.CLEANLINESS: "Vệ sinh",
    MemberFeedback.Category.OTHER: "Khác",
}

PRIORITY_LABELS = {
    MemberFeedback.Priority.NORMAL: "Bình thường",
    MemberFeedback.Priority.SUPPORT: "Cần hỗ trợ",
    MemberFeedback.Priority.URGENT: "Khẩn cấp",
}

STATUS_LABELS = {
    MemberFeedback.Status.NEW: "Mới",
    MemberFeedback.Status.IN_PROGRESS: "Đang xử lý",
    MemberFeedback.Status.REPLIED: "Đã phản hồi",
    MemberFeedback.Status.CLOSED: "Đã đóng",
}

ACTION_LABELS = {
    MemberFeedbackLog.Action.CREATED: "Tạo góp ý",
    MemberFeedbackLog.Action.STATUS_CHANGED: "Cập nhật trạng thái",
    MemberFeedbackLog.Action.REPLIED: "Phản hồi hội viên",
    MemberFeedbackLog.Action.CLOSED: "Đóng góp ý",
    MemberFeedbackLog.Action.NOTE: "Ghi chú",
}


def _feedback_row(feedback: MemberFeedback, *, include_logs: bool = False):
    data = {
        "id": feedback.id,
        "title": feedback.title,
        "message": feedback.message,
        "category": feedback.category,
        "categoryLabel": CATEGORY_LABELS.get(feedback.category, feedback.category),
        "priority": feedback.priority,
        "priorityLabel": PRIORITY_LABELS.get(feedback.priority, feedback.priority),
        "status": feedback.status,
        "statusLabel": STATUS_LABELS.get(feedback.status, feedback.status),
        "response": feedback.response,
        "createdAt": iso_dt(feedback.created_at),
        "updatedAt": iso_dt(feedback.updated_at),
        "respondedAt": iso_dt(feedback.responded_at),
        "closedAt": iso_dt(feedback.closed_at),
        "member": {
            "id": feedback.member_id,
            "fullName": feedback.member.full_name,
            "memberCode": feedback.member.member_code,
            "phone": feedback.member.phone,
        },
        "assignedTo": staff_name(feedback.assigned_to),
        "respondedBy": staff_name(feedback.responded_by),
    }
    if include_logs:
        data["logs"] = [
            {
                "id": log.id,
                "action": log.action,
                "actionLabel": ACTION_LABELS.get(log.action, log.action),
                "oldStatus": log.old_status,
                "newStatus": log.new_status,
                "oldStatusLabel": STATUS_LABELS.get(log.old_status, log.old_status),
                "newStatusLabel": STATUS_LABELS.get(log.new_status, log.new_status),
                "note": log.note,
                "actor": staff_name(log.actor),
                "createdAt": iso_dt(log.created_at),
            }
            for log in feedback.logs.select_related("actor").all()[:20]
        ]
    return data


class MemberFeedbackListCreateView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        status_filter = request.query_params.get("status")
        qs = MemberFeedback.objects.select_related("member", "assigned_to", "responded_by").filter(member=member)
        if status_filter:
            qs = qs.filter(status=status_filter)
        return Response({"items": [_feedback_row(item, include_logs=True) for item in qs.order_by("-created_at")[:50]]})

    def post(self, request):
        member = _require_member(request.user)
        title = (request.data.get("title") or "").strip()
        message = (request.data.get("message") or "").strip()
        category = request.data.get("category") or MemberFeedback.Category.SERVICE
        priority = request.data.get("priority") or MemberFeedback.Priority.NORMAL
        if len(title) < 4:
            raise serializers.ValidationError({"title": "Vui lòng nhập tiêu đề góp ý rõ ràng."})
        if len(message) < 10:
            raise serializers.ValidationError({"message": "Vui lòng mô tả nội dung góp ý ít nhất 10 ký tự."})
        if category not in MemberFeedback.Category.values:
            raise serializers.ValidationError({"category": "Loại góp ý không hợp lệ."})
        if priority not in MemberFeedback.Priority.values:
            raise serializers.ValidationError({"priority": "Mức ưu tiên không hợp lệ."})
        feedback = MemberFeedback.objects.create(
            member=member,
            title=title[:180],
            message=message,
            category=category,
            priority=priority,
            status=MemberFeedback.Status.NEW,
        )
        MemberFeedbackLog.objects.create(
            feedback=feedback,
            actor=request.user,
            action=MemberFeedbackLog.Action.CREATED,
            new_status=feedback.status,
            note="Hội viên gửi góp ý từ cổng hội viên.",
        )
        AuditLog.objects.create(
            actor=request.user,
            action=AuditLog.Action.CREATE,
            object_type="MemberFeedback",
            object_id=str(feedback.id),
            after_data={"title": feedback.title, "category": feedback.category, "priority": feedback.priority},
            metadata={"member_code": member.member_code},
        )
        return Response(_feedback_row(feedback, include_logs=True), status=status.HTTP_201_CREATED)


class ManagerFeedbackListView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        status_filter = request.query_params.get("status") or ""
        category = request.query_params.get("category") or ""
        priority = request.query_params.get("priority") or ""
        qs = MemberFeedback.objects.select_related("member", "assigned_to", "responded_by").all()
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(message__icontains=q) | Q(member__full_name__icontains=q) | Q(member__member_code__icontains=q) | Q(member__phone__icontains=q))
        if status_filter:
            qs = qs.filter(status=status_filter)
        if category:
            qs = qs.filter(category=category)
        if priority:
            qs = qs.filter(priority=priority)
        items = list(qs.order_by("status", "-created_at")[:120])
        all_feedback = MemberFeedback.objects.all()
        by_status = dict(all_feedback.values("status").annotate(count=Count("id")).values_list("status", "count"))
        summary = {
            "total": all_feedback.count(),
            "open": all_feedback.exclude(status=MemberFeedback.Status.CLOSED).count(),
            "new": by_status.get(MemberFeedback.Status.NEW, 0),
            "inProgress": by_status.get(MemberFeedback.Status.IN_PROGRESS, 0),
            "replied": by_status.get(MemberFeedback.Status.REPLIED, 0),
            "closed": by_status.get(MemberFeedback.Status.CLOSED, 0),
            "urgent": all_feedback.filter(priority=MemberFeedback.Priority.URGENT).exclude(status=MemberFeedback.Status.CLOSED).count(),
        }
        return Response({"summary": summary, "items": [_feedback_row(item) for item in items]})


class ManagerFeedbackDetailUpdateView(APIView):
    permission_classes = [IsManager]

    def get(self, request, pk):
        feedback = get_object_or_404(MemberFeedback.objects.select_related("member", "assigned_to", "responded_by"), pk=pk)
        return Response(_feedback_row(feedback, include_logs=True))

    def patch(self, request, pk):
        feedback = get_object_or_404(MemberFeedback.objects.select_related("member"), pk=pk)
        old_status = feedback.status
        note_parts = []
        new_status = request.data.get("status")
        if new_status:
            if new_status not in MemberFeedback.Status.values:
                raise serializers.ValidationError({"status": "Trạng thái góp ý không hợp lệ."})
            feedback.status = new_status
            note_parts.append(f"Đổi trạng thái sang {STATUS_LABELS.get(new_status, new_status)}")
        new_priority = request.data.get("priority")
        if new_priority:
            if new_priority not in MemberFeedback.Priority.values:
                raise serializers.ValidationError({"priority": "Mức ưu tiên không hợp lệ."})
            feedback.priority = new_priority
        response_text = (request.data.get("response") or "").strip()
        if response_text:
            feedback.response = response_text
            feedback.responded_by = request.user
            feedback.responded_at = timezone.now()
            if feedback.status == MemberFeedback.Status.NEW:
                feedback.status = MemberFeedback.Status.REPLIED
            note_parts.append("Thêm phản hồi cho hội viên")
        if feedback.status == MemberFeedback.Status.CLOSED and not feedback.closed_at:
            feedback.closed_at = timezone.now()
            feedback.closed_by = request.user
        elif feedback.status != MemberFeedback.Status.CLOSED:
            feedback.closed_at = None
            feedback.closed_by = None
        feedback.save()
        if feedback.status != old_status:
            action = MemberFeedbackLog.Action.CLOSED if feedback.status == MemberFeedback.Status.CLOSED else MemberFeedbackLog.Action.STATUS_CHANGED
        elif response_text:
            action = MemberFeedbackLog.Action.REPLIED
        else:
            action = MemberFeedbackLog.Action.NOTE
        MemberFeedbackLog.objects.create(
            feedback=feedback,
            actor=request.user,
            action=action,
            old_status=old_status,
            new_status=feedback.status,
            note="; ".join(note_parts) or (request.data.get("note") or "Cập nhật góp ý."),
        )
        AuditLog.objects.create(
            actor=request.user,
            action=AuditLog.Action.UPDATE,
            object_type="MemberFeedback",
            object_id=str(feedback.id),
            before_data={"status": old_status},
            after_data={"status": feedback.status, "priority": feedback.priority, "has_response": bool(feedback.response)},
            metadata={"member_code": feedback.member.member_code},
        )
        return Response(_feedback_row(feedback, include_logs=True))
