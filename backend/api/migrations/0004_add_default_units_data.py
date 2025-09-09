# Data migration to add default units to existing items

from django.db import migrations


def add_default_units_to_existing_items(apps, schema_editor):
    """Add default units to existing items that have empty units"""
    Item = apps.get_model('api', 'Item')
    default_units = {'bag': 1, 'pcs': 1, 'kg': 1}
    
    # Update all existing items that don't have units or have empty units
    items_to_update = []
    for item in Item.objects.all():
        if not item.item_units:
            item.item_units = default_units
            items_to_update.append(item)
    
    if items_to_update:
        Item.objects.bulk_update(items_to_update, ['item_units'])


def reverse_add_default_units(apps, schema_editor):
    """Reverse operation - set units back to empty dict"""
    Item = apps.get_model('api', 'Item')
    default_units = {'bag': 1, 'pcs': 1, 'kg': 1}
    
    # Reset items that have the default units back to empty
    items_to_reset = []
    for item in Item.objects.all():
        if item.item_units == default_units:
            item.item_units = {}
            items_to_reset.append(item)
    
    if items_to_reset:
        Item.objects.bulk_update(items_to_reset, ['item_units'])


class Migration(migrations.Migration):
    
    dependencies = [
        ('api', '0003_add_item_units'),
    ]

    operations = [
        migrations.RunPython(
            add_default_units_to_existing_items,
            reverse_add_default_units,
        ),
    ]
