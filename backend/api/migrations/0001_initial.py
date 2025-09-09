# Generated consolidated migration for clean database setup
# This migration represents the final state without deprecated ForecastResult model

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import uuid


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('auth', '0012_alter_user_first_name_max_length'),
    ]

    operations = [
        # Company model
        migrations.CreateModel(
            name='Company',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=200, unique=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'companies',
            },
        ),
        
        # Custom User model
        migrations.CreateModel(
            name='User',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('password', models.CharField(max_length=128, verbose_name='password')),
                ('last_login', models.DateTimeField(blank=True, null=True, verbose_name='last login')),
                ('is_superuser', models.BooleanField(default=False, help_text='Designates that this user has all permissions without explicitly assigning them.', verbose_name='superuser status')),
                ('username', models.CharField(max_length=150, unique=True)),
                ('email', models.EmailField(max_length=254, unique=True)),
                ('first_name', models.CharField(blank=True, max_length=30)),
                ('last_name', models.CharField(blank=True, max_length=30)),
                ('is_active', models.BooleanField(default=True)),
                ('is_staff', models.BooleanField(default=False)),
                ('date_joined', models.DateTimeField(auto_now_add=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='users', to='api.company')),
                ('groups', models.ManyToManyField(blank=True, help_text='The groups this user belongs to. A user will get all permissions granted to each of their groups.', related_name='user_set', related_query_name='user', to='auth.group', verbose_name='groups')),
                ('user_permissions', models.ManyToManyField(blank=True, help_text='Specific permissions for this user.', related_name='user_set', related_query_name='user', to='auth.permission', verbose_name='user permissions')),
            ],
            options={
                'db_table': 'users',
            },
        ),
        
        # Item model
        migrations.CreateModel(
            name='Item',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('item_name', models.CharField(max_length=200)),
                ('unit', models.CharField(default='Pieces', max_length=50)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='items', to='api.company')),
            ],
            options={
                'db_table': 'items',
                'indexes': [
                    models.Index(fields=['company', 'item_name'], name='items_company_item_name_idx'),
                ],
            },
        ),
        
        # Customer model
        migrations.CreateModel(
            name='Customer',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('customer_name', models.CharField(max_length=200)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='customers', to='api.company')),
            ],
            options={
                'db_table': 'customers',
                'indexes': [
                    models.Index(fields=['company', 'customer_name'], name='customers_company_customer_name_idx'),
                ],
            },
        ),
        
        # HistoricalSales model
        migrations.CreateModel(
            name='HistoricalSales',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('date', models.DateField()),
                ('inv_no', models.CharField(blank=True, max_length=100, null=True)),
                ('qty', models.PositiveIntegerField()),
                ('unit', models.CharField(default='pcs', max_length=50)),
                ('rate', models.DecimalField(decimal_places=2, max_digits=15)),
                ('total_value', models.DecimalField(decimal_places=2, max_digits=15)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='historical_sales', to='api.company')),
                ('customer', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='historical_sales', to='api.customer')),
                ('item', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='historical_sales', to='api.item')),
            ],
            options={
                'db_table': 'historical_sales',
                'indexes': [
                    models.Index(fields=['company', 'date'], name='historical_sales_company_date_idx'),
                    models.Index(fields=['item', 'date'], name='historical_sales_item_date_idx'),
                    models.Index(fields=['customer', 'date'], name='historical_sales_customer_date_idx'),
                ],
            },
        ),
        
        # ItemForecast model (quantity-only forecasting)
        migrations.CreateModel(
            name='ItemForecast',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('forecast_month', models.DateField()),
                ('predicted_quantity', models.PositiveIntegerField()),
                ('edited_quantity', models.PositiveIntegerField(blank=True, null=True)),
                ('is_edited_by_user', models.BooleanField(default=False)),
                ('generation_month', models.DateField()),
                ('generation_batch_id', models.UUIDField()),
                ('history_months_used', models.IntegerField(default=0)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='item_forecasts', to='api.company')),
                ('edited_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='edited_item_forecasts', to=settings.AUTH_USER_MODEL)),
                ('item', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='item_forecasts', to='api.item')),
            ],
            options={
                'db_table': 'item_forecasts',
                'indexes': [
                    models.Index(fields=['company', 'forecast_month'], name='item_forecasts_company_forecast_month_idx'),
                    models.Index(fields=['item', 'forecast_month'], name='item_forecasts_item_forecast_month_idx'),
                ],
            },
        ),
        
        # CustomerForecast model (quantity-only forecasting)
        migrations.CreateModel(
            name='CustomerForecast',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('forecast_month', models.DateField()),
                ('predicted_quantity', models.PositiveIntegerField()),
                ('edited_quantity', models.PositiveIntegerField(blank=True, null=True)),
                ('is_edited_by_user', models.BooleanField(default=False)),
                ('generation_month', models.DateField()),
                ('generation_batch_id', models.UUIDField()),
                ('history_months_used', models.IntegerField(default=0)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='customer_forecasts', to='api.company')),
                ('customer', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='customer_forecasts', to='api.customer')),
                ('edited_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='edited_customer_forecasts', to=settings.AUTH_USER_MODEL)),
                ('item', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='customer_forecasts', to='api.item')),
            ],
            options={
                'db_table': 'customer_forecasts',
                'indexes': [
                    models.Index(fields=['company', 'forecast_month'], name='customer_forecasts_company_forecast_month_idx'),
                    models.Index(fields=['customer', 'forecast_month'], name='customer_forecasts_customer_forecast_month_idx'),
                    models.Index(fields=['item', 'forecast_month'], name='customer_forecasts_item_forecast_month_idx'),
                ],
            },
        ),
        
        # UploadAuditLog model
        migrations.CreateModel(
            name='UploadAuditLog',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('filename', models.CharField(max_length=255)),
                ('file_path', models.CharField(blank=True, max_length=500, null=True)),
                ('total_rows', models.IntegerField()),
                ('accepted_rows', models.IntegerField()),
                ('rejected_rows', models.IntegerField()),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='upload_logs', to='api.company')),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='upload_logs', to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'db_table': 'upload_audit_logs',
            },
        ),
        
        # UploadErrorLog model
        migrations.CreateModel(
            name='UploadErrorLog',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('row_number', models.IntegerField()),
                ('error_reason', models.TextField()),
                ('row_data', models.JSONField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('upload_log', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='error_logs', to='api.uploadauditlog')),
            ],
            options={
                'db_table': 'upload_error_logs',
            },
        ),
        
        # Add indexes
        migrations.AddIndex(
            model_name='uploadauditlog',
            index=models.Index(fields=['company', 'created_at'], name='api_uploadauditlog_company_created_idx'),
        ),
        migrations.AddIndex(
            model_name='uploadauditlog',
            index=models.Index(fields=['user', 'created_at'], name='api_uploadauditlog_user_created_idx'),
        ),
        migrations.AddIndex(
            model_name='uploaderrorlog',
            index=models.Index(fields=['upload_log', 'created_at'], name='api_uploaderrorlog_upload_created_idx'),
        ),
        
        # Add unique constraints
        migrations.AddConstraint(
            model_name='item',
            constraint=models.UniqueConstraint(fields=('company', 'item_name'), name='unique_item_per_company'),
        ),
        migrations.AddConstraint(
            model_name='customer',
            constraint=models.UniqueConstraint(fields=('company', 'customer_name'), name='unique_customer_per_company'),
        ),
        migrations.AddConstraint(
            model_name='itemforecast',
            constraint=models.UniqueConstraint(fields=('company', 'item', 'forecast_month', 'generation_batch_id'), name='unique_item_forecast_per_month_batch'),
        ),
        migrations.AddConstraint(
            model_name='customerforecast',
            constraint=models.UniqueConstraint(fields=('company', 'item', 'customer', 'forecast_month', 'generation_batch_id'), name='unique_customer_forecast_per_month_batch'),
        ),
    ]
