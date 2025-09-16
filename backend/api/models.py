from django.db import models
from django.contrib.auth.models import AbstractUser


class Company(models.Model):
    """Company model for multi-tenancy"""
    name = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'companies'
        verbose_name_plural = 'companies'

    def __str__(self):
        return self.name


class User(AbstractUser):
    """Extended user model with company association"""
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='users')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'users'

    def __str__(self):
        return f"{self.username} - {self.company.name}"


class Item(models.Model):
    """Item model for products"""
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='items')
    item_name = models.CharField(max_length=255)
    item_units = models.JSONField(default=dict, help_text="Units for this item (e.g., {'bag': 50, 'pcs': 1, 'kg': 25})")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'items'
        unique_together = ['company', 'item_name']

    def __str__(self):
        return f"{self.item_name} - {self.company.name}"


class Customer(models.Model):
    """Customer model"""
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='customers')
    customer_name = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'customers'
        unique_together = ['company', 'customer_name']

    def __str__(self):
        return f"{self.customer_name} - {self.company.name}"


class HistoricalSales(models.Model):
    """Historical sales data model"""
    company = models.ForeignKey(
        Company, on_delete=models.CASCADE, related_name='historical_sales'
    )
    item = models.ForeignKey(
        Item, on_delete=models.CASCADE, related_name='historical_sales'
    )
    customer = models.ForeignKey(
        Customer, on_delete=models.CASCADE,
        related_name='historical_sales',
        blank=True, null=True 
    )
    date = models.DateField()
    inv_no = models.CharField(max_length=100, blank=True, null=True)
    qty = models.PositiveIntegerField()
    unit = models.CharField(max_length=50, default='pcs')
    rate = models.DecimalField(max_digits=15, decimal_places=2, blank=True, null=True)  
    total_value = models.DecimalField(max_digits=15, decimal_places=2, blank=True, null=True)  
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'historical_sales'
        indexes = [
            models.Index(fields=['company', 'date']),
            models.Index(fields=['item', 'date']),
            models.Index(fields=['customer', 'date']),
        ]

    def __str__(self):
        return f"{self.item.item_name} - {self.date}"


class ItemForecast(models.Model):
    """Item forecast model - total forecast for items irrespective of customer"""
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='item_forecasts')
    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name='item_forecasts')
    
    forecast_month = models.DateField()  # first day of forecast month
    predicted_quantity = models.PositiveIntegerField()
    
    # Edit fields for user modifications
    edited_quantity = models.PositiveIntegerField(null=True, blank=True)
    is_edited_by_user = models.BooleanField(default=False)
    
    # Versioning and metadata
    generation_month = models.DateField()  # first day of month forecast was generated
    generation_batch_id = models.UUIDField()
    history_months_used = models.IntegerField(default=0)
    
    # Forecasting method and parameters
    method = models.CharField(max_length=50, default='linear_regression', 
                             help_text="Forecasting method used (linear_regression, arima, average, etc.)")
    method_params = models.JSONField(default=dict, blank=True, 
                                   help_text="Parameters and metadata for the forecasting method")
    
    # ARIMA-specific fields (optional, used when method is ARIMA-based)
    arima_lower_bound = models.PositiveIntegerField(null=True, blank=True,
                                                   help_text="ARIMA forecast lower confidence bound")
    arima_upper_bound = models.PositiveIntegerField(null=True, blank=True,
                                                   help_text="ARIMA forecast upper confidence bound")
    
    # User tracking
    edited_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='edited_item_forecasts')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'item_forecasts'
        indexes = [
            models.Index(fields=['company', 'forecast_month']),
            models.Index(fields=['item', 'forecast_month']),
            models.Index(fields=['generation_batch_id']),
            models.Index(fields=['generation_month']),
        ]

    def __str__(self):
        return f"{self.item.item_name} - {self.forecast_month}"
    
    @property
    def final_quantity(self):
        """Return edited quantity if available, otherwise predicted quantity"""
        return self.edited_quantity if self.edited_quantity is not None else self.predicted_quantity


class CustomerForecast(models.Model):
    """Customer forecast model - customer-specific forecasts"""  
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='customer_forecasts')
    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name='customer_forecasts')
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name='customer_forecasts')
    
    forecast_month = models.DateField()  # first day of forecast month
    predicted_quantity = models.PositiveIntegerField()
    
    # Edit fields for user modifications
    edited_quantity = models.PositiveIntegerField(null=True, blank=True)
    is_edited_by_user = models.BooleanField(default=False)
    
    # Versioning and metadata
    generation_month = models.DateField()  # first day of month forecast was generated
    generation_batch_id = models.UUIDField()
    history_months_used = models.IntegerField(default=0)
    
    # Forecasting method and parameters
    method = models.CharField(max_length=50, default='linear_regression', 
                             help_text="Forecasting method used (linear_regression, arima, average, etc.)")
    method_params = models.JSONField(default=dict, blank=True, 
                                   help_text="Parameters and metadata for the forecasting method")
    
    # ARIMA-specific fields (optional, used when method is ARIMA-based)
    arima_lower_bound = models.PositiveIntegerField(null=True, blank=True,
                                                   help_text="ARIMA forecast lower confidence bound")
    arima_upper_bound = models.PositiveIntegerField(null=True, blank=True,
                                                   help_text="ARIMA forecast upper confidence bound")
    
    # User tracking
    edited_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name='edited_customer_forecasts')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'customer_forecasts'
        indexes = [
            models.Index(fields=['company', 'forecast_month']),
            models.Index(fields=['item', 'forecast_month']),
            models.Index(fields=['customer', 'forecast_month']),
            models.Index(fields=['generation_batch_id']),
            models.Index(fields=['generation_month']),
        ]

    def __str__(self):
        return f"{self.item.item_name} - {self.customer.customer_name} - {self.forecast_month}"
    
    @property
    def final_quantity(self):
        """Return edited quantity if available, otherwise predicted quantity"""
        return self.edited_quantity if self.edited_quantity is not None else self.predicted_quantity




class UploadAuditLog(models.Model):
    """Audit log for file uploads"""
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='upload_logs')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='upload_logs')
    filename = models.CharField(max_length=255)
    file_path = models.CharField(max_length=500, blank=True, null=True)  # Store file path for future download
    total_rows = models.IntegerField()
    accepted_rows = models.IntegerField()
    rejected_rows = models.IntegerField()
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'upload_audit_logs'
        indexes = [
            models.Index(fields=['company', 'created_at']),
            models.Index(fields=['user', 'created_at']),
        ]

    def __str__(self):
        return f"{self.filename} - {self.user.username} - {self.created_at}"


class UploadErrorLog(models.Model):
    """Error log for upload processing"""
    upload_log = models.ForeignKey(UploadAuditLog, on_delete=models.CASCADE, related_name='error_logs')
    row_number = models.IntegerField()
    error_reason = models.TextField()
    row_data = models.JSONField(blank=True, null=True)  # Store the problematic row data
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'upload_error_logs'
        indexes = [
            models.Index(fields=['upload_log', 'created_at']),
        ]

    def __str__(self):
        return f"Row {self.row_number}: {self.error_reason[:50]}..."
