# Generated manually for quantity integer conversion

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0001_initial'),
    ]

    operations = [
        # Change HistoricalSales qty field from DecimalField to PositiveIntegerField
        migrations.AlterField(
            model_name='historicalsales',
            name='qty',
            field=models.PositiveIntegerField(),
        ),
        # Change ForecastResult predicted_quantity field from DecimalField to PositiveIntegerField
        migrations.AlterField(
            model_name='forecastresult',
            name='predicted_quantity',
            field=models.PositiveIntegerField(),
        ),
        # Change ForecastResult edited_quantity field from DecimalField to PositiveIntegerField
        migrations.AlterField(
            model_name='forecastresult',
            name='edited_quantity',
            field=models.PositiveIntegerField(blank=True, null=True),
        ),
    ]
