from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

# Create router for ViewSets (if needed in future)
router = DefaultRouter()

urlpatterns = [
    # Health check endpoint (no authentication required)
    path('health/', views.health_check, name='health-check'),
    
    # Authentication endpoints
    path('auth/register/', views.UserRegistrationView.as_view(), name='user-register'),
    path('auth/login/', views.UserLoginView.as_view(), name='user-login'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('auth/profile/', views.UserProfileView.as_view(), name='user-profile'),
    
    # Data management endpoints (Enhanced)
    path('template/', views.download_template, name='download-template'),
    path('template/excel/', views.ExcelTemplateDownloadView.as_view(), name='excel-template-download'),
    path('upload/', views.FileUploadView.as_view(), name='file-upload'),
    path('upload/summaries/', views.UploadSummaryView.as_view(), name='upload-summaries'),
    path('upload/errors/<int:upload_id>/', views.UploadErrorsView.as_view(), name='upload-errors'),
    path('upload/errors/<int:upload_id>/download/', views.UploadErrorDownloadView.as_view(), name='upload-errors-download'),
    path('upload/original/<int:upload_id>/download/', views.UploadOriginalFileDownloadView.as_view(), name='upload-original-download'),
    path('storage/status/', views.StorageStatusView.as_view(), name='storage-status'),
    
    # Forecasting endpoints
    path('forecast/generate/', views.GenerateForecastView.as_view(), name='generate-forecast'),
    
    # New forecast endpoints for ItemForecast and CustomerForecast
    path('forecast/items/', views.ItemForecastView.as_view(), name='item-forecasts'),
    path('forecast/items/<int:pk>/', views.ItemForecastUpdateView.as_view(), name='item-forecast-detail'),
    path('forecast/customers/', views.CustomerForecastView.as_view(), name='customer-forecasts'),
    path('forecast/customers/<int:pk>/', views.CustomerForecastUpdateView.as_view(), name='customer-forecast-detail'),
    
    # Legacy forecast endpoints removed - use /forecast/items/ and /forecast/customers/ instead
    
    path('forecast/summary/', views.ForecastSummaryView.as_view(), name='forecast-summary'),
    path('forecast/download/', views.download_forecasts, name='download-forecasts'),
    
    # Master data endpoints
    path('items/', views.ItemListView.as_view(), name='items-list'),
    path('items/create/', views.ItemCreateView.as_view(), name='items-create'),
    path('items/<int:pk>/', views.ItemUpdateView.as_view(), name='items-update'),
    path('items/<int:pk>/delete/', views.ItemDeleteView.as_view(), name='items-delete'),
    path('customers/', views.CustomerListView.as_view(), name='customers-list'),
    path('customers/create/', views.CustomerCreateView.as_view(), name='customers-create'),
    path('customers/<int:pk>/', views.CustomerUpdateView.as_view(), name='customers-update'),
    path('customers/<int:pk>/delete/', views.CustomerDeleteView.as_view(), name='customers-delete'),
    path('historical-sales/', views.HistoricalSalesView.as_view(), name='historical-sales'),
    path('historical-sales/<int:pk>/', views.HistoricalSalesDetailView.as_view(), name='historical-sales-detail'),
    
    # Dashboard/Analytics endpoints
    path('dashboard/stats/', views.dashboard_stats, name='dashboard-stats'),
    
    # Include router URLs (for future ViewSets)
    path('', include(router.urls)),
]
