from __future__ import annotations

from django.contrib.auth.password_validation import validate_password
from django.utils.dateparse import parse_date
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from fitcore.permissions import IsMember
from sales.member_portal_api import _require_member, iso_date, staff_name
from sales.models import Member, MemberAuditLog


GENDER_LABELS = {Member.Gender.MALE: "Nam", Member.Gender.FEMALE: "Nữ", Member.Gender.OTHER: "Khác", "": "Chưa cập nhật"}
SOURCE_LABELS = {Member.Source.WALK_IN: "Khách đến trực tiếp", Member.Source.REFERRAL: "Được giới thiệu", Member.Source.FACEBOOK: "Facebook", Member.Source.ZALO: "Zalo", Member.Source.OTHER: "Khác", "": "Chưa cập nhật"}


def _profile_payload(member: Member):
    return {
        "id": member.id,
        "fullName": member.full_name,
        "memberCode": member.member_code,
        "phone": member.phone,
        "email": member.email,
        "gender": member.gender,
        "genderLabel": GENDER_LABELS.get(member.gender, member.gender or "Chưa cập nhật"),
        "birthday": iso_date(member.birthday or member.date_of_birth),
        "address": member.address,
        "trainingGoal": member.training_goal,
        "healthNote": member.health_note,
        "emergencyContactName": member.emergency_contact_name,
        "emergencyContactPhone": member.emergency_contact_phone,
        "source": member.source,
        "sourceLabel": SOURCE_LABELS.get(member.source, member.source or "Chưa cập nhật"),
        "status": member.status,
        "assignedPt": staff_name(member.assigned_pt),
        "createdAt": member.created_at.isoformat() if member.created_at else None,
    }


class MemberProfileView(APIView):
    permission_classes = [IsMember]

    def get(self, request):
        member = _require_member(request.user)
        return Response({"profile": _profile_payload(member)})

    def patch(self, request):
        member = _require_member(request.user)
        before = _profile_payload(member)
        allowed = {
            "fullName": "full_name",
            "phone": "phone",
            "email": "email",
            "gender": "gender",
            "birthday": "birthday",
            "address": "address",
            "trainingGoal": "training_goal",
            "healthNote": "health_note",
            "emergencyContactName": "emergency_contact_name",
            "emergencyContactPhone": "emergency_contact_phone",
        }
        for key, field in allowed.items():
            if key not in request.data:
                continue
            value = request.data.get(key)
            if key == "fullName" and len((value or "").strip()) < 2:
                raise serializers.ValidationError({"fullName": "Họ tên cần ít nhất 2 ký tự."})
            if key == "phone" and len((value or "").strip()) < 8:
                raise serializers.ValidationError({"phone": "Số điện thoại chưa hợp lệ."})
            if key == "gender" and value and value not in Member.Gender.values:
                raise serializers.ValidationError({"gender": "Giới tính không hợp lệ."})
            if key == "birthday":
                if value:
                    parsed = parse_date(str(value))
                    if not parsed:
                        raise serializers.ValidationError({"birthday": "Ngày sinh không hợp lệ."})
                    member.birthday = parsed
                    member.date_of_birth = parsed
                else:
                    member.birthday = None
                    member.date_of_birth = None
                continue
            setattr(member, field, value or "")
        member.save()
        if member.user:
            member.user.email = member.email
            name_parts = member.full_name.split()
            member.user.first_name = " ".join(name_parts[:-1]) if len(name_parts) > 1 else member.full_name
            member.user.last_name = name_parts[-1] if len(name_parts) > 1 else ""
            member.user.save(update_fields=["email", "first_name", "last_name"])
        MemberAuditLog.objects.create(
            member=member,
            action=MemberAuditLog.Action.UPDATE,
            actor=request.user,
            old_values=before,
            new_values=_profile_payload(member),
            note="Hội viên cập nhật hồ sơ cá nhân.",
        )
        return Response({"profile": _profile_payload(member)})


class MemberChangePasswordView(APIView):
    permission_classes = [IsMember]

    def post(self, request):
        user = request.user
        current_password = request.data.get("currentPassword") or ""
        new_password = request.data.get("newPassword") or ""
        confirm_password = request.data.get("confirmPassword") or ""
        if not user.check_password(current_password):
            raise serializers.ValidationError({"currentPassword": "Mật khẩu hiện tại không đúng."})
        if new_password != confirm_password:
            raise serializers.ValidationError({"confirmPassword": "Mật khẩu xác nhận không khớp."})
        validate_password(new_password, user=user)
        user.set_password(new_password)
        user.save(update_fields=["password"])
        member = _require_member(user)
        MemberAuditLog.objects.create(member=member, action=MemberAuditLog.Action.UPDATE, actor=user, note="Hội viên đổi mật khẩu đăng nhập.")
        return Response({"detail": "Đổi mật khẩu thành công. Vui lòng đăng nhập lại ở lần sử dụng tiếp theo."}, status=status.HTTP_200_OK)
