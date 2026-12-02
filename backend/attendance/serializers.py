from rest_framework import serializers

from .models import AttendanceLog


class CheckInInputSerializer(serializers.Serializer):
    input_value = serializers.CharField(max_length=64)


class AttendanceLogSerializer(serializers.ModelSerializer):
    display_result = serializers.SerializerMethodField()

    class Meta:
        model = AttendanceLog
        fields = ["id", "check_in_time", "member_name", "member_code", "display_result", "note"]

    def get_display_result(self, obj: AttendanceLog) -> str:
        return "Thành công" if obj.status == "VALID" else "Bị từ chối"
