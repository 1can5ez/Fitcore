from __future__ import annotations

from django.db.models import Count
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsMember
from sales.member_portal_api import _require_member, iso_date, iso_dt, staff_name
from sales.models import WorkoutPlan

PLAN_TEXT_MARKER = "--- NỘI DUNG LỘ TRÌNH ---"

STATUS_LABELS = {
    "ACTIVE": "Đang theo dõi",
    "PAUSED": "Tạm dừng",
    "COMPLETED": "Hoàn thành",
}


def _split_plan_note(note: str | None):
    raw = note or ""
    if PLAN_TEXT_MARKER not in raw:
        return raw.strip(), ""
    public_note, plan_text = raw.split(PLAN_TEXT_MARKER, 1)
    return public_note.strip(), plan_text.strip()


def _plan_row(plan: WorkoutPlan):
    note, plan_text = _split_plan_note(plan.note)
    exercises = list(plan.exercises.all())
    return {
        "id": plan.id,
        "title": plan.title,
        "goal": plan.goal,
        "trainer": staff_name(plan.trainer),
        "startDate": iso_date(plan.start_date),
        "endDate": iso_date(plan.end_date),
        "status": plan.status,
        "statusLabel": STATUS_LABELS.get(plan.status, plan.status),
        "note": note,
        "planText": plan_text,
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


class MemberWorkoutPlansView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        qs = WorkoutPlan.objects.select_related("trainer").prefetch_related("exercises").filter(member=member).order_by("-updated_at", "-id")
        items = [_plan_row(plan) for plan in qs[:40]]
        summary = {
            "total": qs.count(),
            "active": qs.filter(status="ACTIVE").count(),
            "completed": qs.filter(status="COMPLETED").count(),
            "exerciseCount": qs.aggregate(total=Count("exercises"))["total"] or 0,
        }
        return Response({"summary": summary, "items": items})
