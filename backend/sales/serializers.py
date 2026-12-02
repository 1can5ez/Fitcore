from django.utils import timezone
from rest_framework import serializers

from .models import InvoiceItem, Member, MemberPackage, Plan, PlanBenefit
from .services import BENEFIT_LABELS


class MemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = Member
        fields = [
            "id",
            "member_code",
            "full_name",
            "phone",
            "email",
            "gender",
            "birthday",
            "date_of_birth",
            "address",
            "note",
            "training_goal",
            "health_note",
            "emergency_contact_name",
            "emergency_contact_phone",
            "source",
            "status",
            "archived_at",
            "archive_reason",
            "current_package_name",
            "current_package_end_date",
            "debt_amount",
        ]


class PlanBenefitSerializer(serializers.ModelSerializer):
    display_label = serializers.SerializerMethodField()

    class Meta:
        model = PlanBenefit
        fields = ["benefit_type", "display_label", "quantity", "unit"]

    def get_display_label(self, obj):
        return BENEFIT_LABELS.get(obj.benefit_type, obj.benefit_type)


class PlanSerializer(serializers.ModelSerializer):
    benefits = PlanBenefitSerializer(many=True)

    class Meta:
        model = Plan
        fields = ["id", "code", "name", "plan_kind", "price", "duration_days", "status", "description", "benefits"]


class SellPackageLineItemInputSerializer(serializers.Serializer):
    plan_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1)


class SellPackageInputSerializer(serializers.Serializer):
    member_code = serializers.CharField()
    plan_id = serializers.IntegerField(required=False)
    line_items = SellPackageLineItemInputSerializer(many=True, required=False)
    paid_amount = serializers.DecimalField(max_digits=12, decimal_places=0)
    payment_method = serializers.ChoiceField(choices=["CASH", "TRANSFER", "CARD"])
    sale_mode = serializers.ChoiceField(choices=["FULL", "PARTIAL", "DEBT"], required=False, default="FULL")

    def validate(self, attrs):
        has_plan = attrs.get("plan_id") is not None
        has_items = bool(attrs.get("line_items"))
        if not has_plan and not has_items:
            raise serializers.ValidationError("Vui lòng chọn ít nhất một gói dịch vụ.")
        if attrs.get("paid_amount") is not None and attrs["paid_amount"] < 0:
            raise serializers.ValidationError({"paid_amount": "Số tiền thu không được âm."})
        birthday = attrs.get("birthday")
        if birthday and birthday > timezone.localdate():
            raise serializers.ValidationError({"birthday": "Ngày sinh không được lớn hơn ngày hiện tại."})
        date_of_birth = attrs.get("date_of_birth")
        if date_of_birth and date_of_birth > timezone.localdate():
            raise serializers.ValidationError({"date_of_birth": "Ngày sinh không được lớn hơn ngày hiện tại."})
        return attrs


class PayDebtInputSerializer(serializers.Serializer):
    invoice_id = serializers.IntegerField(required=False)
    amount = serializers.DecimalField(max_digits=12, decimal_places=0)
    payment_method = serializers.ChoiceField(choices=["CASH", "TRANSFER", "CARD"])
    note = serializers.CharField(required=False, allow_blank=True, default="")


class MemberListSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    member_code = serializers.CharField()
    full_name = serializers.CharField()
    phone = serializers.CharField()
    email = serializers.EmailField(allow_blank=True)
    gender = serializers.CharField(allow_blank=True)
    birthday = serializers.DateField(allow_null=True)
    address = serializers.CharField(allow_blank=True)
    status = serializers.CharField()
    status_label = serializers.CharField()
    current_package_name = serializers.CharField(allow_blank=True)
    membership_paid_until = serializers.DateField(allow_null=True)
    calculated_debt = serializers.DecimalField(max_digits=12, decimal_places=0)
    latest_checkin_label = serializers.CharField(allow_blank=True)
    entitlement_summary = serializers.ListField()


class MemberBasicUpsertSerializer(serializers.Serializer):
    member_code = serializers.CharField(required=False, allow_blank=True)
    full_name = serializers.CharField(required=False)
    phone = serializers.CharField(required=False)
    email = serializers.EmailField(required=False, allow_blank=True)
    gender = serializers.ChoiceField(required=False, allow_blank=True, choices=Member.Gender.choices)
    birthday = serializers.DateField(required=False, allow_null=True)
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    address = serializers.CharField(required=False, allow_blank=True)
    note = serializers.CharField(required=False, allow_blank=True)
    training_goal = serializers.CharField(required=False, allow_blank=True)
    health_note = serializers.CharField(required=False, allow_blank=True)
    emergency_contact_name = serializers.CharField(required=False, allow_blank=True)
    emergency_contact_phone = serializers.CharField(required=False, allow_blank=True)
    source = serializers.ChoiceField(required=False, allow_blank=True, choices=Member.Source.choices)

    def validate(self, attrs):
        if not self.instance:
            if not attrs.get("full_name"):
                raise serializers.ValidationError({"full_name": "Vui lòng nhập họ tên."})
            if not attrs.get("phone"):
                raise serializers.ValidationError({"phone": "Vui lòng nhập số điện thoại."})
        phone = attrs.get("phone")
        if phone:
            qs = Member.objects.filter(phone=phone, status=Member.Status.ACTIVE)
            if self.instance:
                qs = qs.exclude(id=self.instance.id)
            if qs.exists():
                raise serializers.ValidationError({"phone": "Số điện thoại đã thuộc về hội viên khác."})
        if attrs.get("date_of_birth") and not attrs.get("birthday"):
            attrs["birthday"] = attrs["date_of_birth"]
        birthday = attrs.get("birthday")
        if birthday and birthday > timezone.localdate():
            raise serializers.ValidationError({"birthday": "Ngày sinh không được lớn hơn ngày hiện tại."})
        date_of_birth = attrs.get("date_of_birth")
        if date_of_birth and date_of_birth > timezone.localdate():
            raise serializers.ValidationError({"date_of_birth": "Ngày sinh không được lớn hơn ngày hiện tại."})
        return attrs


class ManagerPlanBenefitInputSerializer(serializers.Serializer):
    entitlement_type = serializers.ChoiceField(choices=PlanBenefit.BenefitType.choices, source="benefit_type")
    quantity = serializers.IntegerField(min_value=1)
    unit = serializers.CharField(required=False, allow_blank=True, default="lần")


class ManagerPlanUpsertSerializer(serializers.Serializer):
    name = serializers.CharField(required=False)
    code = serializers.CharField(required=False, allow_blank=True)
    plan_kind = serializers.ChoiceField(required=False, choices=Plan.PlanKind.choices)
    price = serializers.DecimalField(required=False, max_digits=12, decimal_places=0, min_value=0)
    duration_days = serializers.IntegerField(required=False, min_value=1)
    description = serializers.CharField(required=False, allow_blank=True, default="")
    status = serializers.ChoiceField(required=False, choices=[("ACTIVE", "ACTIVE"), ("DRAFT", "DRAFT"), ("ARCHIVED", "ARCHIVED"), ("INACTIVE", "INACTIVE")])
    benefits = ManagerPlanBenefitInputSerializer(many=True, required=False)

    def validate(self, attrs):
        if not self.instance and not attrs.get("name"):
            raise serializers.ValidationError({"name": "Vui lòng nhập tên gói tập."})
        plan_kind = attrs.get("plan_kind") or getattr(self.instance, "plan_kind", None)
        duration_days = attrs.get("duration_days") if "duration_days" in attrs else getattr(self.instance, "duration_days", None)
        if plan_kind == Plan.PlanKind.MEMBERSHIP and (duration_days is None or duration_days <= 0):
            raise serializers.ValidationError({"duration_days": "Gói hội viên cần thời hạn lớn hơn 0 ngày."})
        return attrs
