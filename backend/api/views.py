from rest_framework import generics, status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.db.models import Q, Sum, Count
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.conf import settings
from datetime import datetime, timedelta
import logging
import uuid

from .models import (
    Company, User, Item, Customer, HistoricalSales,
    ItemForecast, CustomerForecast, UploadAuditLog, UploadErrorLog
)
from .serializers import (
    UserRegistrationSerializer, UserLoginSerializer, UserSerializer,
    ItemSerializer, CustomerSerializer, HistoricalSalesSerializer,
    HistoricalSalesCreateSerializer,
    ItemForecastSerializer, CustomerForecastSerializer,
    ForecastGenerationSerializer, ItemCreateUpdateSerializer, 
    CustomerCreateUpdateSerializer
)
from .services.forecasting_service import ForecastingService
from .services.excel_service import ExcelService
from .services.excel_service import ExcelService

logger = logging.getLogger(__name__)

# Health Check View (for Docker health checks and load balancers)
@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def health_check(request):
    """Health check endpoint for monitoring and load balancing"""
    return JsonResponse({
        'status': 'healthy',
        'timestamp': timezone.now().isoformat(),
        'version': '1.0.0'
    })


# Authentication Views
class UserRegistrationView(generics.CreateAPIView):
    """User registration endpoint"""
    queryset = User.objects.all()
    serializer_class = UserRegistrationSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            
            # Generate JWT tokens
            refresh = RefreshToken.for_user(user)
            
            return Response({
                'message': 'User registered successfully',
                'user': UserSerializer(user).data,
                'tokens': {
                    'refresh': str(refresh),
                    'access': str(refresh.access_token),
                }
            }, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserLoginView(APIView):
    """User login endpoint"""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = UserLoginSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data['user']
            
            # Generate JWT tokens
            refresh = RefreshToken.for_user(user)
            
            return Response({
                'message': 'Login successful',
                'user': UserSerializer(user).data,
                'tokens': {
                    'refresh': str(refresh),
                    'access': str(refresh.access_token),
                }
            }, status=status.HTTP_200_OK)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserProfileView(generics.RetrieveAPIView):
    """Get current user profile"""
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


# Data Management Views
@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def download_template(request):
    """Generate and serve downloadable Excel template"""
    try:
        return ExcelService.generate_template()
    except Exception as e:
        logger.error(f"Error generating template: {e}")
        return Response({
            'error': 'Failed to generate template'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class FileUploadView(APIView):
    """Handle Excel file upload and data processing with comprehensive validation"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        logger.info(f"Upload request received. Files: {list(request.FILES.keys())}")
        
        if 'file' not in request.FILES:
            logger.warning("No file provided in upload request")
            return Response({
                'error': 'No file provided'
            }, status=status.HTTP_400_BAD_REQUEST)

        file = request.FILES['file']
        logger.info(f"File received: {file.name}, size: {file.size}, content_type: {file.content_type}")
        
        # Validate file type
        if not file.name.endswith(('.xlsx', '.xls')):
            logger.warning(f"Invalid file type: {file.name}")
            return Response({
                'error': 'Invalid file type. Please upload an Excel file (.xlsx or .xls)'
            }, status=status.HTTP_400_BAD_REQUEST)

        try:
            # Parse the uploaded file using enhanced Excel service
            logger.info("Starting file parsing with ExcelService")
            parse_result = ExcelService.parse_uploaded_file(file, request.user)
            logger.info(f"Parse result: {parse_result.get('success', False)}")
            
            if not parse_result['success']:
                logger.warning(f"Parse failed: {parse_result.get('error', 'Unknown error')}")
                return Response(parse_result, status=status.HTTP_400_BAD_REQUEST)

            # Return comprehensive summary
            logger.info("File parsed successfully")
            return Response(parse_result, status=status.HTTP_201_CREATED)

        except Exception as e:
            logger.error(f"Error processing file upload: {e}", exc_info=True)
            return Response({
                'error': 'Failed to process uploaded file',
                'detail': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# Forecasting Views
class GenerateForecastView(APIView):
    """Generate forecasts for the user's company"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ForecastGenerationSerializer(data=request.data)
        
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        try:
            # Initialize forecasting service
            forecasting_service = ForecastingService(request.user.company)
            
            # Generate forecasts
            months_to_forecast = serializer.validated_data.get('months_to_forecast', 3)
            run_month = serializer.validated_data.get('run_month', None)
            
            result = forecasting_service.generate_forecasts(
                months_to_forecast=months_to_forecast,
                run_month=run_month
            )
            
            if result['success']:
                return Response(result, status=status.HTTP_200_OK)
            else:
                return Response(result, status=status.HTTP_400_BAD_REQUEST)

        except Exception as e:
            logger.error(f"Error generating forecasts: {e}")
            return Response({
                'error': 'Failed to generate forecasts',
                'detail': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# NOTE: Old ForecastResult views have been replaced with ItemForecastView and CustomerForecastView
# These provide separate endpoints for item-level and customer-level forecasts


class ItemForecastView(generics.ListAPIView):
    """Get item forecasts for the user's company"""
    serializer_class = ItemForecastSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = ItemForecast.objects.filter(
            company=self.request.user.company
        ).select_related('item', 'edited_by').order_by('forecast_month', 'item__item_name')
        
        # Apply filters
        item_name = self.request.query_params.get('item', None)
        month = self.request.query_params.get('month', None)
        generation_month = self.request.query_params.get('generation_month', None)
        batch_id = self.request.query_params.get('batch_id', None)
        is_edited = self.request.query_params.get('is_edited', None)
        
        if item_name:
            queryset = queryset.filter(item__item_name__icontains=item_name)
        
        if month:
            try:
                month_date = datetime.strptime(month, '%Y-%m').date()
                queryset = queryset.filter(forecast_month__year=month_date.year, forecast_month__month=month_date.month)
            except ValueError:
                pass  # Ignore invalid date format
                
        if generation_month:
            try:
                gen_month_date = datetime.strptime(generation_month, '%Y-%m').date()
                queryset = queryset.filter(generation_month__year=gen_month_date.year, generation_month__month=gen_month_date.month)
            except ValueError:
                pass  # Ignore invalid date format
                
        if batch_id:
            try:
                batch_uuid = uuid.UUID(batch_id)
                queryset = queryset.filter(generation_batch_id=batch_uuid)
            except ValueError:
                pass  # Ignore invalid UUID format
                
        if is_edited is not None:
            is_edited_bool = is_edited.lower() in ('true', '1', 'yes')
            queryset = queryset.filter(is_edited_by_user=is_edited_bool)
        
        return queryset


class ItemForecastUpdateView(generics.RetrieveUpdateAPIView):
    """Update specific item forecast result"""
    serializer_class = ItemForecastSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ItemForecast.objects.filter(company=self.request.user.company)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        
        # Only allow updating edit fields
        allowed_fields = ['edited_quantity', 'edited_value']
        update_data = {k: v for k, v in request.data.items() if k in allowed_fields}
        
        # Ensure edited_quantity is an integer if provided
        if 'edited_quantity' in update_data and update_data['edited_quantity'] is not None:
            try:
                update_data['edited_quantity'] = int(round(float(update_data['edited_quantity'])))
            except (ValueError, TypeError):
                return Response(
                    {"error": "edited_quantity must be a valid integer"}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
        
        serializer = self.get_serializer(instance, data=update_data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        
        return Response(serializer.data)


class CustomerForecastView(generics.ListAPIView):
    """Get customer forecasts for the user's company"""
    serializer_class = CustomerForecastSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = CustomerForecast.objects.filter(
            company=self.request.user.company
        ).select_related('item', 'customer', 'edited_by').order_by('forecast_month', 'item__item_name')
        
        # Apply filters
        item_name = self.request.query_params.get('item', None)
        customer_name = self.request.query_params.get('customer', None)
        month = self.request.query_params.get('month', None)
        generation_month = self.request.query_params.get('generation_month', None)
        batch_id = self.request.query_params.get('batch_id', None)
        is_edited = self.request.query_params.get('is_edited', None)
        
        if item_name:
            queryset = queryset.filter(item__item_name__icontains=item_name)
        
        if customer_name:
            if customer_name.lower() == 'n/a':
                # Filter for records with null customers
                queryset = queryset.filter(customer__isnull=True)
            else:
                # Filter for records with specific customer name
                queryset = queryset.filter(customer__customer_name__icontains=customer_name)
        
        if month:
            try:
                month_date = datetime.strptime(month, '%Y-%m').date()
                queryset = queryset.filter(forecast_month__year=month_date.year, forecast_month__month=month_date.month)
            except ValueError:
                pass  # Ignore invalid date format
                
        if generation_month:
            try:
                gen_month_date = datetime.strptime(generation_month, '%Y-%m').date()
                queryset = queryset.filter(generation_month__year=gen_month_date.year, generation_month__month=gen_month_date.month)
            except ValueError:
                pass  # Ignore invalid date format
                
        if batch_id:
            try:
                batch_uuid = uuid.UUID(batch_id)
                queryset = queryset.filter(generation_batch_id=batch_uuid)
            except ValueError:
                pass  # Ignore invalid UUID format
                
        if is_edited is not None:
            is_edited_bool = is_edited.lower() in ('true', '1', 'yes')
            queryset = queryset.filter(is_edited_by_user=is_edited_bool)
        
        return queryset


class CustomerForecastUpdateView(generics.RetrieveUpdateAPIView):
    """Update specific customer forecast result"""
    serializer_class = CustomerForecastSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return CustomerForecast.objects.filter(company=self.request.user.company)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        
        # Only allow updating edit fields
        allowed_fields = ['edited_quantity', 'edited_value']
        update_data = {k: v for k, v in request.data.items() if k in allowed_fields}
        
        # Ensure edited_quantity is an integer if provided
        if 'edited_quantity' in update_data and update_data['edited_quantity'] is not None:
            try:
                update_data['edited_quantity'] = int(round(float(update_data['edited_quantity'])))
            except (ValueError, TypeError):
                return Response(
                    {"error": "edited_quantity must be a valid integer"}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
        
        serializer = self.get_serializer(instance, data=update_data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        
        return Response(serializer.data)


class ForecastSummaryView(APIView):
    """Get forecast summary statistics"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            forecasting_service = ForecastingService(request.user.company)
            
            # Get optional batch_id filter
            batch_id = request.query_params.get('batch_id', None)
            if batch_id:
                try:
                    batch_id = uuid.UUID(batch_id)
                except ValueError:
                    return Response({
                        'error': 'Invalid batch_id format'
                    }, status=status.HTTP_400_BAD_REQUEST)
            
            summary = forecasting_service.get_forecast_summary(batch_id)
            return Response(summary, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Error getting forecast summary: {e}")
            return Response({
                'error': 'Failed to get forecast summary',
                'detail': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def download_forecasts(request):
    """Download current forecasts as CSV"""
    try:
        # Get both item and customer forecasts for export
        item_forecasts = ItemForecast.objects.filter(
            company=request.user.company
        ).select_related('item').order_by('forecast_month', 'item__item_name')
        
        customer_forecasts = CustomerForecast.objects.filter(
            company=request.user.company
        ).select_related('item', 'customer').order_by('forecast_month', 'item__item_name')
        
        return ExcelService.export_forecasts_to_csv(item_forecasts, customer_forecasts)
        
    except Exception as e:
        logger.error(f"Error exporting forecasts: {e}")
        return Response({
            'error': 'Failed to export forecasts'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# Master Data Views
class ItemListView(generics.ListAPIView):
    """Get list of items for the user's company"""
    serializer_class = ItemSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Item.objects.filter(company=self.request.user.company).order_by('item_name')


class CustomerListView(generics.ListAPIView):
    """Get list of customers for the user's company"""
    serializer_class = CustomerSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Customer.objects.filter(company=self.request.user.company).order_by('customer_name')


class ItemCreateView(generics.CreateAPIView):
    """Create a new item for the user's company"""
    serializer_class = ItemCreateUpdateSerializer
    permission_classes = [permissions.IsAuthenticated]


class ItemUpdateView(generics.RetrieveUpdateAPIView):
    """Update an existing item"""
    serializer_class = ItemCreateUpdateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Item.objects.filter(company=self.request.user.company)


class ItemDeleteView(generics.DestroyAPIView):
    """Delete an existing item"""
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Item.objects.filter(company=self.request.user.company)


class CustomerCreateView(generics.CreateAPIView):
    """Create a new customer for the user's company"""
    serializer_class = CustomerCreateUpdateSerializer
    permission_classes = [permissions.IsAuthenticated]


class CustomerUpdateView(generics.RetrieveUpdateAPIView):
    """Update an existing customer"""
    serializer_class = CustomerCreateUpdateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Customer.objects.filter(company=self.request.user.company)


class CustomerDeleteView(generics.DestroyAPIView):
    """Delete an existing customer"""
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Customer.objects.filter(company=self.request.user.company)


class HistoricalSalesView(generics.ListAPIView):
    """Get historical sales data for the user's company"""
    serializer_class = HistoricalSalesSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = HistoricalSales.objects.filter(
            company=self.request.user.company
        ).select_related('item', 'customer').order_by('-date')
        
        # Apply filters
        item_name = self.request.query_params.get('item', None)
        customer_name = self.request.query_params.get('customer', None)
        start_date = self.request.query_params.get('start_date', None)
        end_date = self.request.query_params.get('end_date', None)
        
        if item_name:
            queryset = queryset.filter(item__item_name__icontains=item_name)
        
        if customer_name:
            if customer_name.lower() == 'n/a':
                # Filter for records with null customers
                queryset = queryset.filter(customer__isnull=True)
            else:
                # Filter for records with specific customer name
                queryset = queryset.filter(customer__customer_name__icontains=customer_name)
        
        if start_date:
            try:
                start = datetime.strptime(start_date, '%Y-%m-%d').date()
                queryset = queryset.filter(date__gte=start)
            except ValueError:
                pass
        
        if end_date:
            try:
                end = datetime.strptime(end_date, '%Y-%m-%d').date()
                queryset = queryset.filter(date__lte=end)
            except ValueError:
                pass
        
        return queryset


class HistoricalSalesDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Get, update, or delete a specific historical sales record"""
    serializer_class = HistoricalSalesSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return HistoricalSales.objects.filter(
            company=self.request.user.company
        ).select_related('item', 'customer')

    def perform_update(self, serializer):
        # Keep the existing company association
        serializer.save(company=self.request.user.company)


# Dashboard/Analytics Views
@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def dashboard_stats(request):
    """Get dashboard statistics"""
    try:
        company = request.user.company
        
        # Calculate basic statistics
        total_sales = HistoricalSales.objects.filter(company=company).aggregate(
            total=Sum('total_value')
        )['total'] or 0
        
        total_items = Item.objects.filter(company=company).count()
        total_customers = Customer.objects.filter(company=company).count()
        total_orders = HistoricalSales.objects.filter(company=company).values('inv_no').distinct().count()
        
        # Recent activity (last 30 days)
        thirty_days_ago = timezone.now().date() - timedelta(days=30)
        recent_sales = HistoricalSales.objects.filter(
            company=company,
            date__gte=thirty_days_ago
        ).count()
        
        # Forecast statistics
        total_item_forecasts = ItemForecast.objects.filter(company=company).count()
        total_customer_forecasts = CustomerForecast.objects.filter(company=company).count()
        total_forecasts = total_item_forecasts + total_customer_forecasts
        
        user_edited_item_forecasts = ItemForecast.objects.filter(
            company=company,
            is_edited_by_user=True
        ).count()
        user_edited_customer_forecasts = CustomerForecast.objects.filter(
            company=company,
            is_edited_by_user=True
        ).count()
        user_edited_forecasts = user_edited_item_forecasts + user_edited_customer_forecasts
        
        return Response({
            'total_sales': float(total_sales),
            'total_items': total_items,
            'total_customers': total_customers,
            'total_orders': total_orders,
            'recent_sales': recent_sales,
            'total_forecasts': total_forecasts,
            'user_edited_forecasts': user_edited_forecasts
        })
        
    except Exception as e:
        logger.error(f"Error getting dashboard stats: {e}")
        return Response({
            'error': 'Failed to get dashboard statistics'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# Enhanced Excel Service Views
class ExcelTemplateDownloadView(APIView):
    """Download protected Excel template for data upload"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            template_response = ExcelService.generate_template()
            return template_response
            
        except Exception as e:
            logger.error(f"Error generating template: {e}")
            return Response({
                'error': 'Failed to generate template',
                'detail': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class UploadSummaryView(APIView):
    """View upload summaries and audit logs"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Get user's company upload summaries
        summaries = UploadAuditLog.objects.filter(
            company=request.user.company
        ).order_by('-created_at')[:50]  # Last 50 uploads
        
        summary_data = []
        for summary in summaries:
            summary_data.append({
                'id': summary.id,
                'filename': summary.filename,
                'created_at': summary.created_at,
                'user': summary.user.username,
                'total_rows': summary.total_rows,
                'accepted_rows': summary.accepted_rows,
                'rejected_rows': summary.rejected_rows,
                'has_original_file': bool(summary.file_path)
            })
        
        return Response({
            'summaries': summary_data
        })


class UploadErrorsView(APIView):
    """View detailed upload errors for a specific upload"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, upload_id):
        try:
            # Get the upload audit log
            upload_log = UploadAuditLog.objects.get(
                id=upload_id,
                company=request.user.company
            )
            
            # Get associated errors
            errors = UploadErrorLog.objects.filter(
                upload_log=upload_log
            ).order_by('row_number')
            
            error_data = []
            for error in errors:
                error_data.append({
                    'row_number': error.row_number,
                    'error_reason': error.error_reason,
                    'row_data': error.row_data
                })
            
            return Response({
                'upload_info': {
                    'filename': upload_log.filename,
                    'created_at': upload_log.created_at,
                    'total_rows': upload_log.total_rows,
                    'rejected_rows': upload_log.rejected_rows
                },
                'errors': error_data
            })
            
        except UploadAuditLog.DoesNotExist:
            return Response({
                'error': 'Upload not found'
            }, status=status.HTTP_404_NOT_FOUND)


class UploadErrorDownloadView(APIView):
    """Download error report as Excel file"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, upload_id):
        try:
            return ExcelService.download_error_report(upload_id, request.user)
        except Exception as e:
            logger.error(f"Error downloading error report: {e}")
            return Response({
                'error': 'Failed to generate error report'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class UploadOriginalFileDownloadView(APIView):
    """Download original uploaded Excel file"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, upload_id):
        try:
            return ExcelService.download_original_file(upload_id, request.user)
        except Exception as e:
            logger.error(f"Error downloading original file: {e}")
            return Response({
                'error': 'Failed to download original file'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class StorageStatusView(APIView):
    """View storage configuration and file statistics"""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from .services.s3_service import s3_service
        
        try:
            # Get storage configuration info
            storage_info = {
                's3_enabled': s3_service.is_s3_enabled(),
                'storage_type': 's3' if s3_service.is_s3_enabled() else 'local',
                'bucket_name': getattr(settings, 'AWS_STORAGE_BUCKET_NAME', None) if s3_service.is_s3_enabled() else None,
                'region': getattr(settings, 'AWS_S3_REGION_NAME', 'us-east-1') if s3_service.is_s3_enabled() else None
            }
            
            # Get file statistics for the user's company
            upload_logs = UploadAuditLog.objects.filter(
                company=request.user.company,
                file_path__isnull=False
            ).exclude(file_path='')
            
            total_files = upload_logs.count()
            files_with_path = upload_logs.filter(file_path__isnull=False).exclude(file_path='').count()
            
            # Check how many files exist in storage
            existing_files = 0
            for upload_log in upload_logs[:100]:  # Limit to 100 for performance
                if s3_service.file_exists(upload_log.file_path):
                    existing_files += 1
            
            file_stats = {
                'total_uploads': total_files,
                'files_with_path': files_with_path,
                'files_checked': min(100, total_files),
                'existing_files': existing_files
            }
            
            return Response({
                'storage_info': storage_info,
                'file_statistics': file_stats
            })
            
        except Exception as e:
            logger.error(f"Error getting storage status: {e}")
            return Response({
                'error': 'Failed to get storage status',
                'detail': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
