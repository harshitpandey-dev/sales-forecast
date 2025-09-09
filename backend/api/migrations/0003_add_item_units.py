# Generated manually for item_units field addition

from django.db import migrations, models


def add_default_units_to_existing_items(apps, schema_editor):
    """Add default units to existing items"""
    Item = apps.get_model('api', 'Item')
    default_units = {'bag': 1, 'pcs': 1, 'kg': 1}
    
    # Update all existing items that don't have units or have empty units
    for item in Item.objects.all():
        if not item.item_units:
            item.item_units = default_units
            item.save()


def reverse_add_default_units(apps, schema_editor):
    """Reverse operation - remove default units (optional)"""
    # This is optional since we're just setting default values
    pass


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0002_quantity_to_integer'),
    ]

    operations = [
        # Add item_units JSONField to Item model
        migrations.AddField(
            model_name='item',
            name='item_units',
            field=models.JSONField(default=dict, help_text="Units for this item (e.g., {'bag': 50, 'pcs': 1, 'kg': 25})"),
        ),
        # Add default units to existing items
        migrations.RunPython(
            add_default_units_to_existing_items,
            reverse_add_default_units,
        ),
    ]
