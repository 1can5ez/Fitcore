from django.db import migrations


def run_backfill(apps, schema_editor):
    User = apps.get_model("auth", "User")
    UserProfile = apps.get_model("identity", "UserProfile")
    StaffProfile = apps.get_model("sales", "StaffProfile")
    StaffAuditLog = apps.get_model("sales", "StaffAuditLog")

    roles = {"MANAGER": "Quản lý", "RECEPTIONIST": "Lễ tân", "PT": "Huấn luyện viên"}

    def next_code():
        last = StaffProfile.objects.order_by("-id").first()
        if not last or not (last.staff_code or "").startswith("NV-"):
            return f"NV-{StaffProfile.objects.count() + 1:04d}"
        try:
            return f"NV-{int(last.staff_code.split('-')[1]) + 1:04d}"
        except Exception:
            return f"NV-{StaffProfile.objects.count() + 1:04d}"

    for user in User.objects.filter(profile__role__in=list(roles.keys())).select_related("profile"):
        if StaffProfile.objects.filter(user=user).exists():
            continue
        full_name = (f"{(user.first_name or '').strip()} {(user.last_name or '').strip()}").strip() or user.username or user.email
        staff = StaffProfile.objects.create(
            user=user,
            staff_code=next_code(),
            full_name=full_name,
            phone=getattr(user.profile, "phone", "") or "",
            role=user.profile.role,
            title=roles.get(user.profile.role, ""),
            status="ACTIVE" if user.is_active else "LOCKED",
        )
        StaffAuditLog.objects.create(target_staff=staff, action="BACKFILL", after={"role": staff.role, "status": staff.status})


class Migration(migrations.Migration):

    dependencies = [
        ("identity", "0001_initial"),
        ("sales", "0011_remove_staffprofile_email_alter_staffauditlog_action_and_more"),
    ]

    operations = [
        migrations.RunPython(run_backfill, migrations.RunPython.noop),
    ]
