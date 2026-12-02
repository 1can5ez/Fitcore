# Generated manually to make local/demo databases resilient after pulling the
# receptionist member profile migration chain.

from django.db import migrations


MEMBER_PROFILE_FIELDS = [
    "archive_reason",
    "archived_at",
    "archived_by",
    "created_at",
    "date_of_birth",
    "emergency_contact_name",
    "emergency_contact_phone",
    "health_note",
    "source",
    "training_goal",
    "updated_at",
]


def _table_names(connection):
    return set(connection.introspection.table_names())


def _column_names(connection, table_name):
    with connection.cursor() as cursor:
        return {column.name for column in connection.introspection.get_table_description(cursor, table_name)}


def repair_member_profile_schema(apps, schema_editor):
    """
    Normal 0015/0016 migrations create these columns. This migration is a
    defensive repair for developer SQLite/demo DBs where migration history may
    show 0015 as applied even though the table was not rebuilt with every new
    Member column. It is a no-op on healthy databases.
    """
    connection = schema_editor.connection
    tables = _table_names(connection)
    Member = apps.get_model("sales", "Member")
    MemberAuditLog = apps.get_model("sales", "MemberAuditLog")

    if Member._meta.db_table in tables:
        existing = _column_names(connection, Member._meta.db_table)
        for field_name in MEMBER_PROFILE_FIELDS:
            field = Member._meta.get_field(field_name)
            column_name = field.column
            if column_name not in existing:
                schema_editor.add_field(Member, field)
                existing.add(column_name)

    if MemberAuditLog._meta.db_table not in tables:
        schema_editor.create_model(MemberAuditLog)


def noop_reverse(apps, schema_editor):
    # Repair-only migration: never drop columns/tables on rollback.
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("sales", "0016_alter_member_phone_member_uniq_active_member_phone"),
    ]

    operations = [
        migrations.RunPython(repair_member_profile_schema, noop_reverse),
    ]
