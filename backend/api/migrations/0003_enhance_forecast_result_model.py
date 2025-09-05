# Generated migration to enhance ForecastResult model with versioning and edit support

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import uuid


class Migration(migrations.Migration):

    dependencies = [
        ('api', '0002_add_upload_audit_models'),
    ]

    operations = [
        # Add new fields to ForecastResult model
        migrations.AddField(
            model_name='forecastresult',
            name='edited_quantity',
            field=models.DecimalField(blank=True, decimal_places=3, max_digits=15, null=True),
        ),
        migrations.AddField(
            model_name='forecastresult',
            name='edited_value',
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=15, null=True),
        ),
        migrations.AddField(
            model_name='forecastresult',
            name='generation_month',
            field=models.DateField(default='2025-01-01'),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='forecastresult',
            name='generation_batch_id',
            field=models.UUIDField(default=uuid.uuid4),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='forecastresult',
            name='history_months_used',
            field=models.IntegerField(default=0),
        ),
        migrations.AddField(
            model_name='forecastresult',
            name='rate_reference_date',
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name='forecastresult',
            name='edited_by',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='edited_forecasts', to=settings.AUTH_USER_MODEL),
        ),
        
        # Remove the old unique_together constraint
        migrations.AlterUniqueTogether(
            name='forecastresult',
            unique_together=set(),
        ),
        
        # Add new constraint for enhanced uniqueness
        migrations.AddConstraint(
            model_name='forecastresult',
            constraint=models.UniqueConstraint(
                fields=['company', 'customer', 'item', 'forecast_month', 'generation_month'],
                name='unique_forecast_per_month_generation'
            ),
        ),
        
        # Add new indexes for performance
        migrations.AddIndex(
            model_name='forecastresult',
            index=models.Index(fields=['generation_batch_id'], name='forecast_re_generat_fe1ac3_idx'),
        ),
        migrations.AddIndex(
            model_name='forecastresult',
            index=models.Index(fields=['generation_month'], name='forecast_re_generat_06b2a8_idx'),
        ),
    ]
