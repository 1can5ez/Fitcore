from rest_framework import serializers

from entitlements.models import Entitlement
from sales.models import Member

from .models import Booking, BookingType, ServiceSlot
from .services import SLOT_LABEL, STATUS_LABEL, TYPE_LABEL

MEMBER_STATUS_LABEL = {
    "ACTIVE": "Đang hoạt động",
    "FROZEN": "Đang tạm ngưng",
    "EXPIRED": "Đã hết hạn",
    "PENDING": "Chờ xử lý",
}


class BookingCreateSerializer(serializers.Serializer):
    member_code = serializers.CharField()
    slot_id = serializers.IntegerField()
    booking_type = serializers.ChoiceField(choices=BookingType.choices)
    note = serializers.CharField(required=False, allow_blank=True)


class CancelSerializer(serializers.Serializer):
    cancel_reason = serializers.CharField(required=False, allow_blank=True)


class MemberListSerializer(serializers.ModelSerializer):
    status_label = serializers.SerializerMethodField()

    class Meta:
        model = Member
        fields = ["member_code", "full_name", "phone", "current_package_name", "debt_amount", "status_label"]

    def get_status_label(self, obj):
        return MEMBER_STATUS_LABEL.get(obj.status, "Chờ xử lý")


class SlotSerializer(serializers.ModelSerializer):
    type_label = serializers.SerializerMethodField()
    booked_count = serializers.SerializerMethodField()
    remaining_capacity = serializers.SerializerMethodField()
    status_label = serializers.SerializerMethodField()

    class Meta:
        model = ServiceSlot
        fields = ["id", "type_label", "title", "trainer_name", "scheduled_start", "scheduled_end", "capacity", "booked_count", "remaining_capacity", "status_label"]

    def get_type_label(self, obj): return TYPE_LABEL[obj.slot_type]
    def get_booked_count(self, obj): return obj.bookings.filter(status="BOOKED").count()
    def get_remaining_capacity(self, obj): return max(0, obj.capacity - self.get_booked_count(obj))
    def get_status_label(self, obj): return SLOT_LABEL[obj.status]


class BookingListSerializer(serializers.ModelSerializer):
    member_name = serializers.CharField(source="member.full_name")
    member_code = serializers.CharField(source="member.member_code")
    type_label = serializers.SerializerMethodField()
    status_label = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = ["id", "booking_code", "member_name", "member_code", "type_label", "title", "trainer_name", "scheduled_start", "scheduled_end", "status_label", "status"]

    def get_type_label(self, obj): return TYPE_LABEL[obj.booking_type]
    def get_status_label(self, obj): return STATUS_LABEL[obj.status]


class EligibilityEntSerializer(serializers.ModelSerializer):
    type_label = serializers.SerializerMethodField()
    status_label = serializers.CharField(source="status")

    class Meta:
        model = Entitlement
        fields = ["id", "type_label", "remaining_qty", "total_qty", "unit", "expiry_date", "status_label"]

    def get_type_label(self, obj): return TYPE_LABEL.get(obj.entitlement_type, obj.entitlement_type)
