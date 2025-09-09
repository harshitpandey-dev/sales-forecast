from django.contrib import admin
from .models import Company, User, Item, Customer, HistoricalSales, ItemForecast, CustomerForecast


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ['name', 'created_at']
    search_fields = ['name']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ['username', 'email', 'company', 'is_active', 'created_at']
    list_filter = ['company', 'is_active', 'is_staff']
    search_fields = ['username', 'email', 'company__name']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(Item)
class ItemAdmin(admin.ModelAdmin):
    list_display = ['item_name', 'company', 'created_at']
    list_filter = ['company']
    search_fields = ['item_name', 'company__name']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ['customer_name', 'company', 'created_at']
    list_filter = ['company']
    search_fields = ['customer_name', 'company__name']
    readonly_fields = ['created_at', 'updated_at']


@admin.register(HistoricalSales)
class HistoricalSalesAdmin(admin.ModelAdmin):
    list_display = ['item', 'customer', 'date', 'qty', 'rate', 'total_value']
    list_filter = ['company', 'date', 'item', 'customer']
    search_fields = ['item__item_name', 'customer__customer_name', 'inv_no']
    readonly_fields = ['created_at', 'updated_at']
    date_hierarchy = 'date'


@admin.register(ItemForecast)
class ItemForecastAdmin(admin.ModelAdmin):
    list_display = ['item', 'forecast_month', 'predicted_quantity', 'is_edited_by_user']
    list_filter = ['company', 'forecast_month', 'is_edited_by_user']
    search_fields = ['item__item_name']
    readonly_fields = ['created_at', 'updated_at']
    date_hierarchy = 'forecast_month'


@admin.register(CustomerForecast)
class CustomerForecastAdmin(admin.ModelAdmin):
    list_display = ['item', 'customer', 'forecast_month', 'predicted_quantity', 'is_edited_by_user']
    list_filter = ['company', 'forecast_month', 'is_edited_by_user']
    search_fields = ['item__item_name', 'customer__customer_name']
    readonly_fields = ['created_at', 'updated_at']
    date_hierarchy = 'forecast_month'
