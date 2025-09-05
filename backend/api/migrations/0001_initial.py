# Generated consolidated initial migration for Sales Forecast Platform

import django.contrib.auth.models
import django.contrib.auth.validators
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
import django.utils.timezone


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('auth', '0012_alter_user_first_name_max_length'),
    ]

    operations = [
        migrations.CreateModel(
            name='Company',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('name', models.CharField(max_length=255)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'verbose_name_plural': 'companies',
                'db_table': 'companies',
            },
        ),
        migrations.CreateModel(
            name='User',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('password', models.CharField(max_length=128, verbose_name='password')),
                ('last_login', models.DateTimeField(blank=True, null=True, verbose_name='last login')),
                ('is_superuser', models.BooleanField(default=False, help_text='Designates that this user has all permissions without explicitly assigning them.', verbose_name='superuser status')),
                ('username', models.CharField(error_messages={'unique': 'A user with that username already exists.'}, help_text='Required. 150 characters or fewer. Letters, digits and @/./+/-/_ only.', max_length=150, unique=True, validators=[django.contrib.auth.validators.UnicodeUsernameValidator()], verbose_name='username')),
                ('first_name', models.CharField(blank=True, max_length=150, verbose_name='first name')),
                ('last_name', models.CharField(blank=True, max_length=150, verbose_name='last name')),
                ('email', models.EmailField(blank=True, max_length=254, verbose_name='email address')),
                ('is_staff', models.BooleanField(default=False, help_text='Designates whether the user can log into this admin site.', verbose_name='staff status')),
                ('is_active', models.BooleanField(default=True, help_text='Designates whether this user should be treated as active. Unselect this instead of deleting accounts.', verbose_name='active')),
                ('date_joined', models.DateTimeField(default=django.utils.timezone.now, verbose_name='date joined')),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='users', to='api.company')),
                ('groups', models.ManyToManyField(blank=True, help_text='The groups this user belongs to. A user will get all permissions granted to each of their groups.', related_name='user_set', related_query_name='user', to='auth.group', verbose_name='groups')),
                ('user_permissions', models.ManyToManyField(blank=True, help_text='Specific permissions for this user.', related_name='user_set', related_query_name='user', to='auth.permission', verbose_name='user permissions')),
            ],
            options={
                'db_table': 'users',
                'verbose_name': 'user',
                'verbose_name_plural': 'users',
                'abstract': False,
            },
            managers=[
                ('objects', django.contrib.auth.models.UserManager()),
            ],
        ),
        migrations.CreateModel(
            name='Customer',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('customer_name', models.CharField(max_length=255)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='customers', to='api.company')),
            ],
            options={
                'db_table': 'customers',
                'unique_together': {('company', 'customer_name')},
            },
        ),
        migrations.CreateModel(
            name='Item',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('item_name', models.CharField(max_length=255)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='items', to='api.company')),
            ],
            options={
                'db_table': 'items',
                'unique_together': {('company', 'item_name')},
            },
        ),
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
        migrations.CreateModel(
            name='HistoricalSales',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('date', models.DateField()),
                ('inv_no', models.CharField(blank=True, max_length=100, null=True)),
                ('qty', models.DecimalField(decimal_places=3, max_digits=15)),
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
            },
        ),
        migrations.CreateModel(
            name='ForecastResult',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('forecast_month', models.DateField()),
                ('predicted_quantity', models.DecimalField(decimal_places=3, max_digits=15)),
                ('predicted_value', models.DecimalField(decimal_places=2, max_digits=15)),
                ('edited_quantity', models.DecimalField(blank=True, decimal_places=3, max_digits=15, null=True)),
                ('edited_value', models.DecimalField(blank=True, decimal_places=2, max_digits=15, null=True)),
                ('is_edited_by_user', models.BooleanField(default=False)),
                ('generation_month', models.DateField()),
                ('generation_batch_id', models.UUIDField()),
                ('history_months_used', models.IntegerField(default=0)),
                ('rate_reference_date', models.DateField(blank=True, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('company', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='forecast_results', to='api.company')),
                ('customer', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='forecast_results', to='api.customer')),
                ('edited_by', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='edited_forecasts', to=settings.AUTH_USER_MODEL)),
                ('item', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='forecast_results', to='api.item')),
            ],
            options={
                'db_table': 'forecast_results',
            },
        ),
        # Add indexes
        migrations.AddIndex(
            model_name='historicalsales',
            index=models.Index(fields=['company', 'date'], name='historical_company_date_idx'),
        ),
        migrations.AddIndex(
            model_name='historicalsales',
            index=models.Index(fields=['item', 'date'], name='historical_item_date_idx'),
        ),
        migrations.AddIndex(
            model_name='historicalsales',
            index=models.Index(fields=['customer', 'date'], name='historical_customer_date_idx'),
        ),
        migrations.AddIndex(
            model_name='forecastresult',
            index=models.Index(fields=['company', 'forecast_month'], name='forecast_company_month_idx'),
        ),
        migrations.AddIndex(
            model_name='forecastresult',
            index=models.Index(fields=['item', 'forecast_month'], name='forecast_item_month_idx'),
        ),
        migrations.AddIndex(
            model_name='forecastresult',
            index=models.Index(fields=['customer', 'forecast_month'], name='forecast_customer_month_idx'),
        ),
        migrations.AddIndex(
            model_name='forecastresult',
            index=models.Index(fields=['generation_batch_id'], name='forecast_generation_batch_idx'),
        ),
        migrations.AddIndex(
            model_name='forecastresult',
            index=models.Index(fields=['generation_month'], name='forecast_generation_month_idx'),
        ),
        migrations.AddIndex(
            model_name='uploadauditlog',
            index=models.Index(fields=['company', 'created_at'], name='upload_audit_company_date_idx'),
        ),
        migrations.AddIndex(
            model_name='uploadauditlog',
            index=models.Index(fields=['user', 'created_at'], name='upload_audit_user_date_idx'),
        ),
        migrations.AddIndex(
            model_name='uploaderrorlog',
            index=models.Index(fields=['upload_log', 'created_at'], name='upload_error_log_date_idx'),
        ),
        # Add constraints
        migrations.AddConstraint(
            model_name='forecastresult',
            constraint=models.UniqueConstraint(
                fields=['company', 'customer', 'item', 'forecast_month', 'generation_month'],
                name='unique_forecast_per_month_generation'
            ),
        ),
    ]
