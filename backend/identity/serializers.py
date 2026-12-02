from django.contrib.auth.models import User
from rest_framework import serializers

from .models import UserRole


DISPLAY_ROLE = {
    UserRole.MANAGER: "Quản lý",
    UserRole.RECEPTIONIST: "Lễ tân",
    UserRole.PT: "Huấn luyện viên",
    UserRole.MEMBER: "Hội viên",
}


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(write_only=True)


class MeSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="profile.full_name")
    role = serializers.CharField(source="profile.role")
    phone = serializers.CharField(source="profile.phone")
    member_code = serializers.CharField(source="profile.member_code")
    display_role = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "username", "full_name", "role", "display_role", "email", "phone", "member_code"]

    def get_display_role(self, obj: User) -> str:
        role = obj.profile.role
        return DISPLAY_ROLE.get(role, role)
