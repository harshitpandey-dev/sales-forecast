import pandas as pd
import uuid
from sklearn.linear_model import LinearRegression
from django.db.models import Sum, Q
from django.utils import timezone
from ..models import Company, HistoricalSales, ItemForecast, CustomerForecast, Item, Customer
import logging

logger = logging.getLogger(__name__)


class ForecastingService:
    """
    Core forecasting service using scikit-learn linear regression
    
    All historical data is converted to kg for consistent forecasting
    All forecasts are generated in kg regardless of input units
    """
    
    def __init__(self, company):
        self.company = company
        self.min_months_for_regression = 3
        self.max_months_for_regression = 12
    
    def _convert_to_kg(self, quantity, unit, item_units):
        """
        Convert quantity from any unit to kg using item's unit conversion ratios
        
        Args:
            quantity (float): Original quantity
            unit (str): Original unit (pcs, bag, kg)
            item_units (dict): Item's unit conversion ratios (e.g., {'pcs': 0.5, 'bag': 25, 'kg': 1})
            
        Returns:
            float: Quantity converted to kg
        """
        # Default unit conversion ratios if not specified (all equal 1 kg)
        default_units = {'pcs': 1, 'bag': 1, 'kg': 1}
        units = item_units if item_units else default_units
        
        # Normalize unit to lowercase
        unit = unit.lower().strip()
        
        # Get conversion ratio for the unit (how many kg per unit)
        conversion_ratio = units.get(unit, 1)  # Default to 1 if unit not found
        
        # Convert to kg: quantity * (kg per unit)
        qty_in_kg = float(quantity * conversion_ratio)
        
        return qty_in_kg
        
    def generate_forecasts(self, months_to_forecast=3, run_month=None):
        """
        Generate both item and customer forecasts in kg
        
        All historical data is converted to kg based on item unit conversion ratios
        All forecasts are generated in kg for consistency
        
        IMPORTANT: Forecasts are generated for the NEXT N months starting from run_month,
        regardless of when the last historical data was recorded. For example:
        - If run_month is September 2025, and months_to_forecast=3
        - Forecasts will be generated for September, October, and November 2025
        - This is independent of whether historical data exists for July, August, or any other month
        
        Item forecasts include ALL data (even where customer/invoice is null)
        Customer forecasts only include data with valid customer associations
        
        Forecasts are always appended (no deletion of existing forecasts)
        
        Args:
            months_to_forecast (int): Number of months to forecast ahead (default: 3)
            run_month (date): Month to start forecasting from (defaults to current month)
        
        Returns:
            dict: Results summary with counts and statistics
        """
        # Set generation metadata
        if run_month is None:
            run_month = timezone.now().date().replace(day=1)
        else:
            run_month = run_month.replace(day=1)  # Ensure first day of month
            
        generation_batch_id = uuid.uuid4()
        
        # Get monthly aggregated historical data
        all_monthly_data, customer_monthly_data = self._get_monthly_aggregated_data()
        
        if all_monthly_data.empty:
            logger.warning("No historical data found for forecasting")
            return {
                'success': False,
                'message': 'No historical data available for forecasting',
                'item_forecasts_created': 0,
                'customer_forecasts_created': 0,
                'generation_batch_id': str(generation_batch_id),
                'generation_month': run_month
            }
        
        # Generate item forecasts (total for each item irrespective of customer, includes null customers)
        item_forecasts_created, item_regression_forecasts, item_cold_start_forecasts = self._generate_forecasts(
            all_monthly_data, months_to_forecast, generation_batch_id, run_month,
            forecast_type='item', groupby_cols=['item_id', 'item_name']
        )
        
        # Generate customer forecasts (only for data with valid customers)
        customer_forecasts_created, customer_regression_forecasts, customer_cold_start_forecasts = self._generate_forecasts(
            customer_monthly_data, months_to_forecast, generation_batch_id, run_month,
            forecast_type='customer', groupby_cols=['item_id', 'customer_id']
        )
        
        total_forecasts = item_forecasts_created + customer_forecasts_created
        total_regression = item_regression_forecasts + customer_regression_forecasts
        total_cold_start = item_cold_start_forecasts + customer_cold_start_forecasts
        
        return {
            'success': True,
            'message': f'Successfully generated item and customer forecasts',
            'item_forecasts_created': item_forecasts_created,
            'customer_forecasts_created': customer_forecasts_created,
            'total_forecasts_created': total_forecasts,
            'regression_forecasts': total_regression,
            'cold_start_forecasts': total_cold_start,
            'generation_batch_id': str(generation_batch_id),
            'generation_month': run_month
        }
    
    def _get_monthly_aggregated_data(self):
        """
        Aggregate historical sales data by month for forecasting
        Convert all quantities to kg for consistent forecasting
        
        Returns two separate datasets:
        1. All data (including null customers) aggregated by item/month for item forecasts
        2. Customer data (only valid customers) aggregated by item/customer/month for customer forecasts
        
        Returns:
            tuple: (all_data_df, customer_data_df) - All data for item forecasts, customer data for customer forecasts
        """
        # Get all historical sales for the company with item data
        historical_sales = HistoricalSales.objects.filter(company=self.company).select_related('item', 'customer')
        
        if not historical_sales.exists():
            return pd.DataFrame(), pd.DataFrame()
        
        # Convert to DataFrames with unit conversion to kg
        all_data, customer_data = self._process_sales_data(historical_sales)
        
        # Create DataFrames
        all_df = pd.DataFrame(all_data)
        customer_df = pd.DataFrame(customer_data)
        
        if all_df.empty:
            return pd.DataFrame(), pd.DataFrame()
        
        # Process DataFrames for monthly aggregation
        all_monthly_agg = self._aggregate_monthly_data(
            all_df, ['item_id', 'item_name', 'month_year']
        )
        
        customer_monthly_agg = pd.DataFrame()
        if not customer_df.empty:
            customer_monthly_agg = self._aggregate_monthly_data(
                customer_df, ['item_id', 'item_name', 'customer_id', 'customer_name', 'month_year']
            )
        
        return all_monthly_agg, customer_monthly_agg
    
    def _process_sales_data(self, historical_sales):
        """Process historical sales data into lists for DataFrame creation"""
        all_data = []
        customer_data = []
        
        for sale in historical_sales:
            # Validate required fields
            if not self._is_valid_sale_record(sale):
                continue
                
            # Skip if item name is "N/A"
            if sale.item.item_name == 'N/A':
                continue
            
            # Get item unit conversion and convert quantity to kg
            item_units = sale.item.item_units or {}
            qty_in_kg = self._convert_to_kg(float(sale.qty), sale.unit, item_units)
            
            # Create common data structure
            common_data = self._create_sale_data_entry(sale, qty_in_kg)
            
            # Add to all_data (for item forecasts) - includes data with null customers
            all_data.append(common_data.copy())
            
            # Add to customer_data only if valid customer (for customer forecasts)
            if self._is_valid_customer(sale.customer):
                customer_entry = common_data.copy()
                customer_entry.update({
                    'customer_id': sale.customer.id,
                    'customer_name': sale.customer.customer_name,
                })
                customer_data.append(customer_entry)
        
        return all_data, customer_data
    
    def _is_valid_sale_record(self, sale):
        """Validate that sale record has all required fields"""
        if not sale.item or not sale.qty or not sale.unit or not sale.date:
            logger.warning(f"Skipping sale record with missing required fields: item={bool(sale.item)}, qty={bool(sale.qty)}, unit={bool(sale.unit)}, date={bool(sale.date)}")
            return False
        return True
    
    def _is_valid_customer(self, customer):
        """Check if customer is valid for customer forecasts"""
        return customer is not None and customer.customer_name != 'N/A'
    
    def _create_sale_data_entry(self, sale, qty_in_kg):
        """Create standardized data entry for a sale record"""
        return {
            'item_id': sale.item.id,
            'item_name': sale.item.item_name,
            'date': sale.date,
            'original_qty': float(sale.qty),
            'original_unit': sale.unit,
            'qty_kg': qty_in_kg,
            'rate': float(sale.rate) if sale.rate is not None else 0.0,
            'total_value': float(sale.total_value) if sale.total_value is not None else 0.0
        }
    
    def _aggregate_monthly_data(self, df, groupby_cols):
        """Aggregate DataFrame by month with standardized processing"""
        df['date'] = pd.to_datetime(df['date'])
        df['month_year'] = df['date'].dt.to_period('M')
        df['date'] = df['date'].dt.date
        
        return df.groupby(groupby_cols).agg({
            'qty_kg': 'sum',  # Sum quantities in kg
            'date': 'max'     # Latest date in the month for reference
        }).reset_index()
    
    def _generate_forecasts(self, monthly_data, months_to_forecast, generation_batch_id, generation_month, 
                          forecast_type, groupby_cols):
        """
        Unified forecast generation method for both item and customer forecasts
        
        Args:
            monthly_data (DataFrame): Monthly aggregated data
            months_to_forecast (int): Number of months to forecast
            generation_batch_id (UUID): Batch ID for this generation run
            generation_month (date): Month when forecast was generated
            forecast_type (str): 'item' or 'customer'
            groupby_cols (list): Columns to group by for unique combinations
            
        Returns:
            tuple: (forecasts_created, regression_forecasts, cold_start_forecasts)
        """
        forecasts_created = 0
        regression_forecasts = 0
        cold_start_forecasts = 0
        
        if monthly_data.empty:
            return forecasts_created, regression_forecasts, cold_start_forecasts
        
        # Get unique combinations based on forecast type
        if forecast_type == 'item':
            unique_combinations = monthly_data[groupby_cols].drop_duplicates()
        else:  # customer
            unique_combinations = monthly_data.groupby(groupby_cols).size().reset_index()
        
        for _, combination_row in unique_combinations.iterrows():
            # Get data for this specific combination
            if forecast_type == 'item':
                combination_data = monthly_data[monthly_data['item_id'] == combination_row['item_id']].sort_values('month_year')
            else:  # customer
                combination_data = monthly_data[
                    (monthly_data['item_id'] == combination_row['item_id']) & 
                    (monthly_data['customer_id'] == combination_row['customer_id'])
                ].sort_values('month_year')
            
            item_id = combination_row['item_id']
            customer_id = combination_row.get('customer_id')
            history_months_used = len(combination_data)
            
            # Generate forecasts based on available historical data
            if len(combination_data) >= self.min_months_for_regression:
                forecasts = self._generate_regression_forecast(
                    combination_data, item_id, customer_id, months_to_forecast,
                    history_months_used, generation_batch_id, generation_month
                )
                regression_forecasts += len(forecasts)
            else:
                forecasts = self._generate_cold_start_forecast(
                    combination_data, item_id, customer_id, months_to_forecast,
                    history_months_used, generation_batch_id, generation_month
                )
                cold_start_forecasts += len(forecasts)
            
            # Save forecasts using unified save method
            for forecast in forecasts:
                self._save_forecast(forecast, forecast_type)
                forecasts_created += 1
        
        return forecasts_created, regression_forecasts, cold_start_forecasts
    
    def _generate_regression_forecast(self, data, item_id, customer_id, months_to_forecast,
                                    history_months_used, generation_batch_id, generation_month):
        """
        Generate forecast using linear regression (quantities in kg)
        
        Args:
            data (DataFrame): Historical monthly data for item/customer combination
            item_id (int): Item ID
            customer_id (int, optional): Customer ID (None for item-only forecasts)
            months_to_forecast (int): Number of months to forecast
            history_months_used (int): Number of historical months used
            generation_batch_id (UUID): Batch ID for this generation run
            generation_month (date): Month when forecast was generated
            
        Returns:
            list: List of forecast dictionaries
        """
        # Prepare data for regression
        data_sorted = data.sort_values('month_year')
        
        # Limit historical data to max months for regression
        if len(data_sorted) > self.max_months_for_regression:
            data_sorted = data_sorted.tail(self.max_months_for_regression)
            history_months_used = self.max_months_for_regression
        
        # Create time features (months since first data point)
        data_sorted['time_index'] = range(len(data_sorted))
        
        # Prepare X (time) and y (quantity in kg)
        X = data_sorted['time_index'].values.reshape(-1, 1)
        y_qty = data_sorted['qty_kg'].values
        
        # Train regression model for quantity
        qty_model = LinearRegression()
        qty_model.fit(X, y_qty)
        
        # Generate forecasts starting from current month (generation_month)
        forecasts = []
        last_time_index = len(data_sorted) - 1
        
        # Convert generation_month to pandas Period for month arithmetic
        current_month = pd.Period(generation_month, freq='M')
        
        for i in range(months_to_forecast):
            future_time_index = last_time_index + i + 1
            future_month = current_month + i
            
            # Predict quantity
            predicted_qty = qty_model.predict([[future_time_index]])[0]
            
            # Ensure non-negative predictions and round to integer
            predicted_qty = max(0, round(predicted_qty))
            
            forecast_entry = self._create_forecast_entry(
                item_id, customer_id, future_month.to_timestamp().date(),
                int(predicted_qty), history_months_used, generation_batch_id,
                generation_month, 'linear_regression'
            )
            forecasts.append(forecast_entry)
        
        return forecasts
    
    def _generate_cold_start_forecast(self, data, item_id, customer_id, months_to_forecast,
                                    history_months_used, generation_batch_id, generation_month):
        """
        Generate forecast using average method for cold start scenarios (quantities in kg)
        
        Args:
            data (DataFrame): Historical monthly data for item/customer combination
            item_id (int): Item ID
            customer_id (int, optional): Customer ID (None for item-only forecasts)
            months_to_forecast (int): Number of months to forecast
            history_months_used (int): Number of historical months used
            generation_batch_id (UUID): Batch ID for this generation run
            generation_month (date): Month when forecast was generated
            
        Returns:
            list: List of forecast dictionaries
        """
        # Calculate average quantity in kg and round to integer
        avg_qty = int(round(data['qty_kg'].mean()))
        
        # Generate forecasts starting from current month (generation_month)
        forecasts = []
        
        # Convert generation_month to pandas Period for month arithmetic
        current_month = pd.Period(generation_month, freq='M')
        
        for i in range(months_to_forecast):
            future_month = current_month + i
            
            forecast_entry = self._create_forecast_entry(
                item_id, customer_id, future_month.to_timestamp().date(),
                avg_qty, history_months_used, generation_batch_id,
                generation_month, 'average'
            )
            forecasts.append(forecast_entry)
        
        return forecasts
    
    def _create_forecast_entry(self, item_id, customer_id, forecast_month, predicted_quantity,
                             history_months_used, generation_batch_id, generation_month, method):
        """Create a standardized forecast entry dictionary"""
        forecast_entry = {
            'item_id': item_id,
            'forecast_month': forecast_month,
            'predicted_quantity': predicted_quantity,
            'history_months_used': history_months_used,
            'generation_batch_id': generation_batch_id,
            'generation_month': generation_month,
            'method': method
        }
        
        # Add customer_id only if provided (for customer forecasts)
        if customer_id is not None:
            forecast_entry['customer_id'] = customer_id
            
        return forecast_entry
    
    def _save_forecast(self, forecast_data, forecast_type):
        """Unified method to save forecast results to appropriate table"""
        try:
            # Validate common required fields
            base_fields = ['item_id', 'forecast_month', 'predicted_quantity', 
                          'generation_month', 'generation_batch_id', 'history_months_used']
            required_fields = base_fields + (['customer_id'] if forecast_type == 'customer' else [])
            
            self._validate_forecast_fields(forecast_data, required_fields)
            
            # Get required objects
            item = Item.objects.get(id=forecast_data['item_id'], company=self.company)
            
            # Common forecast data
            common_data = {
                'company': self.company,
                'item': item,
                'forecast_month': forecast_data['forecast_month'],
                'predicted_quantity': forecast_data['predicted_quantity'],
                'generation_month': forecast_data['generation_month'],
                'generation_batch_id': forecast_data['generation_batch_id'],
                'history_months_used': forecast_data['history_months_used'],
                'is_edited_by_user': False
            }
            
            if forecast_type == 'item':
                ItemForecast.objects.create(**common_data)
            else:  # customer
                customer = Customer.objects.get(id=forecast_data['customer_id'], company=self.company)
                common_data['customer'] = customer
                CustomerForecast.objects.create(**common_data)
                
        except Item.DoesNotExist:
            logger.error(f"Item not found: {forecast_data.get('item_id')}")
        except Customer.DoesNotExist:
            logger.error(f"Customer not found: {forecast_data.get('customer_id')}")
        except Exception as e:
            logger.error(f"Error saving {forecast_type} forecast result: {e}")
    
    def _validate_forecast_fields(self, forecast_data, required_fields):
        """Validate that all required fields are present in forecast data"""
        for field in required_fields:
            if field not in forecast_data:
                raise ValueError(f"Missing required field: {field}")

    def _get_forecast_results(self, model_class, generation_batch_id=None, filters=None, 
                            select_related=None, order_by=None):
        """
        Unified method to get forecast results with common filtering logic
        
        Args:
            model_class: ItemForecast or CustomerForecast model class
            generation_batch_id (UUID): Optional batch ID to filter by
            filters (dict): Optional filters
            select_related (list): Fields to select_related
            order_by (list): Fields to order by
            
        Returns:
            QuerySet: Filtered forecast objects
        """
        queryset = model_class.objects.filter(company=self.company)
        
        if select_related:
            queryset = queryset.select_related(*select_related)
        
        if generation_batch_id:
            queryset = queryset.filter(generation_batch_id=generation_batch_id)
            
        if filters:
            # Apply common filters
            common_filters = ['item_id', 'forecast_month', 'generation_month']
            for filter_name in common_filters:
                if filter_name in filters:
                    queryset = queryset.filter(**{filter_name: filters[filter_name]})
            
            # Apply customer_id filter only for CustomerForecast
            if 'customer_id' in filters and model_class == CustomerForecast:
                queryset = queryset.filter(customer_id=filters['customer_id'])
        
        if order_by:
            queryset = queryset.order_by(*order_by)
            
        return queryset

    def get_item_forecast_results(self, generation_batch_id=None, filters=None):
        """Get item forecast results"""
        return self._get_forecast_results(
            ItemForecast, generation_batch_id, filters,
            select_related=['item'], 
            order_by=['item__item_name', 'forecast_month']
        )

    def get_customer_forecast_results(self, generation_batch_id=None, filters=None):
        """Get customer forecast results"""
        return self._get_forecast_results(
            CustomerForecast, generation_batch_id, filters,
            select_related=['item', 'customer'],
            order_by=['customer__customer_name', 'item__item_name', 'forecast_month']
        )

    def update_item_forecast(self, forecast_id, edited_quantity, user):
        """
        Update item forecast with user-edited quantity
        
        Args:
            forecast_id (int): ItemForecast ID to update
            edited_quantity (int): New quantity value
            user (User): User making the edit
            
        Returns:
            dict: Update result
        """
        try:
            item_forecast = ItemForecast.objects.get(
                id=forecast_id, 
                company=self.company
            )
            
            # Update the forecast - only edit edited_quantity, never predicted_quantity
            item_forecast.edited_quantity = edited_quantity
            item_forecast.is_edited_by_user = True
            item_forecast.edited_by = user
            item_forecast.save()
            
            return {
                'success': True,
                'message': 'Item forecast updated successfully',
                'forecast_id': forecast_id,
                'edited_quantity': edited_quantity
            }
            
        except ItemForecast.DoesNotExist:
            logger.error(f"Item forecast not found: {forecast_id}")
            return {
                'success': False,
                'message': 'Item forecast not found'
            }
        except Exception as e:
            logger.error(f"Error updating item forecast {forecast_id}: {e}")
            return {
                'success': False,
                'message': f'Error updating forecast: {str(e)}'
            }

    def update_customer_forecast(self, forecast_id, edited_quantity, user):
        """
        Update customer forecast with user-edited quantity (currently not used but structured for future)
        
        Args:
            forecast_id (int): CustomerForecast ID to update
            edited_quantity (int): New quantity value
            user (User): User making the edit
            
        Returns:
            dict: Update result
        """
        try:
            customer_forecast = CustomerForecast.objects.get(
                id=forecast_id, 
                company=self.company
            )
            
            # Update the forecast - only edit edited_quantity, never predicted_quantity
            customer_forecast.edited_quantity = edited_quantity
            customer_forecast.is_edited_by_user = True
            customer_forecast.edited_by = user
            customer_forecast.save()
            
            return {
                'success': True,
                'message': 'Customer forecast updated successfully',
                'forecast_id': forecast_id,
                'edited_quantity': edited_quantity
            }
            
        except CustomerForecast.DoesNotExist:
            logger.error(f"Customer forecast not found: {forecast_id}")
            return {
                'success': False,
                'message': 'Customer forecast not found'
            }
        except Exception as e:
            logger.error(f"Error updating customer forecast {forecast_id}: {e}")
            return {
                'success': False,
                'message': f'Error updating forecast: {str(e)}'
            }

    def get_historical_forecast_list(self):
        """
        Get list of historical forecast generations (month and generation_batch_id)
        
        Returns:
            list: List of unique forecast generations with metadata
        """
        try:
            # Get generations from both tables
            forecast_tables = [
                (ItemForecast, 'has_item_forecasts'),
                (CustomerForecast, 'has_customer_forecasts')
            ]
            
            all_generations = {}
            
            for model_class, flag_name in forecast_tables:
                generations = model_class.objects.filter(company=self.company).values(
                    'generation_month', 'generation_batch_id', 'created_at'
                ).distinct().order_by('-created_at')
                
                self._process_generations(generations, all_generations, flag_name)
            
            # Convert to sorted list by created_at (newest first)
            generations_list = list(all_generations.values())
            generations_list.sort(key=lambda x: x['created_at'], reverse=True)
            
            return generations_list
            
        except Exception as e:
            logger.error(f"Error getting historical forecast list: {e}")
            return []
    
    def _process_generations(self, generations, all_generations, flag_name):
        """Process generations from a forecast table and update the combined dictionary"""
        for gen in generations:
            batch_id = str(gen['generation_batch_id'])
            if batch_id not in all_generations:
                all_generations[batch_id] = {
                    'generation_batch_id': batch_id,
                    'generation_month': gen['generation_month'],
                    'created_at': gen['created_at'],
                    'has_item_forecasts': False,
                    'has_customer_forecasts': False
                }
            all_generations[batch_id][flag_name] = True

    def get_forecast_by_generation_id(self, generation_batch_id):
        """
        Get all forecasts (both item and customer) for a specific generation batch ID
        
        Args:
            generation_batch_id (str): Generation batch ID to filter by
            
        Returns:
            dict: Combined forecast data with summary statistics
        """
        try:
            # Get item forecasts
            item_forecasts = self._get_forecast_results(
                ItemForecast, generation_batch_id, None,
                select_related=['item'], 
                order_by=['item__item_name', 'forecast_month']
            )
            
            # Get customer forecasts  
            customer_forecasts = self._get_forecast_results(
                CustomerForecast, generation_batch_id, None,
                select_related=['item', 'customer'],
                order_by=['customer__customer_name', 'item__item_name', 'forecast_month']
            )
            
            # Calculate summary statistics
            item_count = item_forecasts.count()
            customer_count = customer_forecasts.count()
            
            item_total_qty = item_forecasts.aggregate(
                predicted_total=Sum('predicted_quantity'),
                edited_total=Sum('edited_quantity')
            )
            
            customer_total_qty = customer_forecasts.aggregate(
                predicted_total=Sum('predicted_quantity'),
                edited_total=Sum('edited_quantity')
            )
            
            return {
                'success': True,
                'generation_batch_id': generation_batch_id,
                'item_forecasts': item_forecasts,
                'customer_forecasts': customer_forecasts,
                'summary': {
                    'item_forecast_count': item_count,
                    'customer_forecast_count': customer_count,
                    'total_forecasts': item_count + customer_count,
                    'item_predicted_quantity': item_total_qty['predicted_total'] or 0,
                    'item_edited_quantity': item_total_qty['edited_total'] or 0,
                    'customer_predicted_quantity': customer_total_qty['predicted_total'] or 0,
                    'customer_edited_quantity': customer_total_qty['edited_total'] or 0,
                }
            }
            
        except Exception as e:
            logger.error(f"Error getting forecast by generation ID {generation_batch_id}: {e}")
            return {
                'success': False,
                'message': f'Error retrieving forecast: {str(e)}',
                'generation_batch_id': generation_batch_id
            }
