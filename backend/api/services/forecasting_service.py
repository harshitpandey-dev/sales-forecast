import pandas as pd
import numpy as np
import uuid
from datetime import datetime, timedelta
from dateutil.relativedelta import relativedelta
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error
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
        
        # Log conversion for debugging (only for significant conversions)
        if conversion_ratio != 1:
            logger.debug(f"Unit conversion: {quantity} {unit} = {qty_in_kg} kg (ratio: {conversion_ratio})")
        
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
        logger.info(f"Starting forecast generation for company {self.company.name}")
        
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
        item_forecasts_created, item_regression_forecasts, item_cold_start_forecasts = self._generate_item_forecasts(
            all_monthly_data, months_to_forecast, generation_batch_id, run_month
        )
        
        # Generate customer forecasts (only for data with valid customers)
        customer_forecasts_created, customer_regression_forecasts, customer_cold_start_forecasts = self._generate_customer_forecasts(
            customer_monthly_data, months_to_forecast, generation_batch_id, run_month
        )
        
        total_forecasts = item_forecasts_created + customer_forecasts_created
        total_regression = item_regression_forecasts + customer_regression_forecasts
        total_cold_start = item_cold_start_forecasts + customer_cold_start_forecasts
        
        logger.info(f"Forecast generation completed. Created {total_forecasts} forecasts ({total_regression} regression, {total_cold_start} cold-start)")
        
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
        
        # Convert to DataFrame with unit conversion to kg
        all_data = []
        customer_data = []
        
        for sale in historical_sales:
            # Validate that required fields are present
            if not sale.item or not sale.qty or not sale.unit or not sale.date:
                logger.warning(f"Skipping sale record with missing required fields: item={bool(sale.item)}, qty={bool(sale.qty)}, unit={bool(sale.unit)}, date={bool(sale.date)}")
                continue
                
            # Get item unit conversion ratios
            item_units = sale.item.item_units or {}
            
            # Convert quantity to kg based on the unit used in the sale
            qty_in_kg = self._convert_to_kg(float(sale.qty), sale.unit, item_units)
            
            # Skip if item name is "N/A"
            if sale.item.item_name == 'N/A':
                continue
                
            # Common data for both datasets
            common_data = {
                'item_id': sale.item.id,
                'item_name': sale.item.item_name,
                'date': sale.date,
                'original_qty': float(sale.qty),
                'original_unit': sale.unit,
                'qty_kg': qty_in_kg,  # All quantities converted to kg
                'rate': float(sale.rate) if sale.rate is not None else 0.0,
                'total_value': float(sale.total_value) if sale.total_value is not None else 0.0
            }
            
            # Add to all_data (for item forecasts) - includes data with null customers
            all_data.append(common_data.copy())
            
            # Add to customer_data only if customer exists and is not named 'N/A' (for customer forecasts)
            if sale.customer is not None and sale.customer.customer_name != 'N/A':
                customer_entry = common_data.copy()
                customer_entry.update({
                    'customer_id': sale.customer.id,
                    'customer_name': sale.customer.customer_name,
                })
                customer_data.append(customer_entry)
        
        # Create DataFrames
        all_df = pd.DataFrame(all_data)
        customer_df = pd.DataFrame(customer_data)
        
        if all_df.empty:
            return pd.DataFrame(), pd.DataFrame()
        
        # Process all_df for item forecasts (includes null customer data)
        all_df['date'] = pd.to_datetime(all_df['date'])
        all_df['month_year'] = all_df['date'].dt.to_period('M')
        all_df['date'] = all_df['date'].dt.date
        
        all_monthly_agg = all_df.groupby(['item_id', 'item_name', 'month_year']).agg({
            'qty_kg': 'sum',  # Sum quantities in kg
            'date': 'max'     # Latest date in the month for reference
        }).reset_index()
        
        # Process customer_df for customer forecasts (excludes null customer data)
        customer_monthly_agg = pd.DataFrame()
        if not customer_df.empty:
            customer_df['date'] = pd.to_datetime(customer_df['date'])
            customer_df['month_year'] = customer_df['date'].dt.to_period('M')
            customer_df['date'] = customer_df['date'].dt.date
            
            customer_monthly_agg = customer_df.groupby(['item_id', 'item_name', 'customer_id', 'customer_name', 'month_year']).agg({
                'qty_kg': 'sum',  # Sum quantities in kg
                'date': 'max'     # Latest date in the month for reference
            }).reset_index()
        
        return all_monthly_agg, customer_monthly_agg
    
    def _generate_item_forecasts(self, monthly_data, months_to_forecast, generation_batch_id, generation_month):
        """
        Generate item forecasts (total for each item irrespective of customer)
        
        Includes ALL historical sales data, even where customer is null or invoice is null
        This ensures complete item-level forecasting based on total company sales per item
        
        Args:
            monthly_data (DataFrame): Monthly aggregated data (includes null customer data)
            months_to_forecast (int): Number of months to forecast
            generation_batch_id (UUID): Batch ID for this generation run
            generation_month (date): Month when forecast was generated
            
        Returns:
            tuple: (forecasts_created, regression_forecasts, cold_start_forecasts)
        """
        forecasts_created = 0
        regression_forecasts = 0
        cold_start_forecasts = 0
        
        if monthly_data.empty:
            logger.info("No data available for item forecasts")
            return forecasts_created, regression_forecasts, cold_start_forecasts
        
        # Data is already aggregated by item and month (includes null customer data)
        item_aggregated = monthly_data
        
        # Get unique items
        unique_items = item_aggregated[['item_id', 'item_name']].drop_duplicates()
        
        for _, item_row in unique_items.iterrows():
            item_id = item_row['item_id']
            item_name = item_row['item_name']
            
            # Get data for this specific item
            item_data = item_aggregated[
                item_aggregated['item_id'] == item_id
            ].sort_values('month_year')
            
            history_months_used = len(item_data)
            
            if len(item_data) >= self.min_months_for_regression:
                # Use regression for forecasting
                forecasts = self._generate_item_regression_forecast(
                    item_data, item_id, months_to_forecast,
                    history_months_used, generation_batch_id, generation_month
                )
                regression_forecasts += len(forecasts)
            else:
                # Use average for cold start
                forecasts = self._generate_item_cold_start_forecast(
                    item_data, item_id, months_to_forecast,
                    history_months_used, generation_batch_id, generation_month
                )
                cold_start_forecasts += len(forecasts)
            
            # Save forecasts
            for forecast in forecasts:
                self._save_item_forecast(forecast)
                forecasts_created += 1
        
        return forecasts_created, regression_forecasts, cold_start_forecasts
    
    def _generate_customer_forecasts(self, monthly_data, months_to_forecast, generation_batch_id, generation_month):
        """
        Generate customer forecasts for item-customer combinations
        
        Only includes data with valid customer associations (excludes null customers)
        This ensures customer-specific forecasting based on historical customer behavior
        
        Args:
            monthly_data (DataFrame): Monthly aggregated data (customer data only)
            months_to_forecast (int): Number of months to forecast
            generation_batch_id (UUID): Batch ID for this generation run
            generation_month (date): Month when forecast was generated
            
        Returns:
            tuple: (forecasts_created, regression_forecasts, cold_start_forecasts)
        """
        forecasts_created = 0
        regression_forecasts = 0
        cold_start_forecasts = 0
        
        if monthly_data.empty:
            logger.info("No customer data available for customer forecasts")
            return forecasts_created, regression_forecasts, cold_start_forecasts
        
        item_customer_combinations = monthly_data.groupby(['item_id', 'customer_id']).size().reset_index()
        
        for _, combination in item_customer_combinations.iterrows():
            item_id = combination['item_id']
            customer_id = combination['customer_id']
            
            # Get data for this specific combination
            combination_data = monthly_data[
                (monthly_data['item_id'] == item_id) & 
                (monthly_data['customer_id'] == customer_id)
            ].sort_values('month_year')
            
            history_months_used = len(combination_data)
            
            if len(combination_data) >= self.min_months_for_regression:
                # Use regression for forecasting
                forecasts = self._generate_customer_regression_forecast(
                    combination_data, item_id, customer_id, months_to_forecast,
                    history_months_used, generation_batch_id, generation_month
                )
                regression_forecasts += len(forecasts)
            else:
                # Use average for cold start
                forecasts = self._generate_customer_cold_start_forecast(
                    combination_data, item_id, customer_id, months_to_forecast,
                    history_months_used, generation_batch_id, generation_month
                )
                cold_start_forecasts += len(forecasts)
            
            # Save forecasts
            for forecast in forecasts:
                self._save_customer_forecast(forecast)
                forecasts_created += 1
        
        return forecasts_created, regression_forecasts, cold_start_forecasts
    
    def _generate_regression_forecast(self, data, item_id, customer_id, months_to_forecast,
                                    history_months_used, generation_batch_id, generation_month):
        """
        Generate forecast using linear regression (quantities in kg)
        
        Args:
            data (DataFrame): Historical monthly data for item/customer combination
            item_id (int): Item ID
            customer_id (int): Customer ID  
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
            
            forecasts.append({
                'item_id': item_id,
                'customer_id': customer_id,
                'forecast_month': future_month.to_timestamp().date(),
                'predicted_quantity': int(predicted_qty),  # Forecast quantity in kg
                'history_months_used': history_months_used,
                'generation_batch_id': generation_batch_id,
                'generation_month': generation_month,
                'method': 'linear_regression'
            })
        
        return forecasts
    
    def _generate_cold_start_forecast(self, data, item_id, customer_id, months_to_forecast,
                                    history_months_used, generation_batch_id, generation_month):
        """
        Generate forecast using average method for cold start scenarios (quantities in kg)
        
        Args:
            data (DataFrame): Historical monthly data for item/customer combination
            item_id (int): Item ID
            customer_id (int): Customer ID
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
            
            forecasts.append({
                'item_id': item_id,
                'customer_id': customer_id,
                'forecast_month': future_month.to_timestamp().date(),
                'predicted_quantity': avg_qty,  # Forecast quantity in kg
                'history_months_used': history_months_used,
                'generation_batch_id': generation_batch_id,
                'generation_month': generation_month,
                'method': 'average'
            })
        
        return forecasts
    
    def _generate_item_regression_forecast(self, data, item_id, months_to_forecast,
                                         history_months_used, generation_batch_id, generation_month):
        """Generate item forecast using linear regression (quantities in kg)"""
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
            
            forecasts.append({
                'item_id': item_id,
                'forecast_month': future_month.to_timestamp().date(),
                'predicted_quantity': int(predicted_qty),  # Forecast quantity in kg
                'history_months_used': history_months_used,
                'generation_batch_id': generation_batch_id,
                'generation_month': generation_month,
                'method': 'linear_regression'
            })
        
        return forecasts
    
    def _generate_item_cold_start_forecast(self, data, item_id, months_to_forecast,
                                         history_months_used, generation_batch_id, generation_month):
        """Generate item forecast using average method for cold start scenarios (quantities in kg)"""
        # Calculate average quantity in kg and round to integer
        avg_qty = int(round(data['qty_kg'].mean()))
        
        # Generate forecasts starting from current month (generation_month)
        forecasts = []
        
        # Convert generation_month to pandas Period for month arithmetic
        current_month = pd.Period(generation_month, freq='M')
        
        for i in range(months_to_forecast):
            future_month = current_month + i
            
            forecasts.append({
                'item_id': item_id,
                'forecast_month': future_month.to_timestamp().date(),
                'predicted_quantity': avg_qty,  # Forecast quantity in kg
                'history_months_used': history_months_used,
                'generation_batch_id': generation_batch_id,
                'generation_month': generation_month,
                'method': 'average'
            })
        
        return forecasts
    
    def _generate_customer_regression_forecast(self, data, item_id, customer_id, months_to_forecast,
                                             history_months_used, generation_batch_id, generation_month):
        """Generate customer forecast using linear regression"""
        return self._generate_regression_forecast(
            data, item_id, customer_id, months_to_forecast,
            history_months_used, generation_batch_id, generation_month
        )
    
    def _generate_customer_cold_start_forecast(self, data, item_id, customer_id, months_to_forecast,
                                             history_months_used, generation_batch_id, generation_month):
        """Generate customer forecast using average method"""
        return self._generate_cold_start_forecast(
            data, item_id, customer_id, months_to_forecast,
            history_months_used, generation_batch_id, generation_month
        )
    
    def _save_item_forecast(self, forecast_data):
        """Save item forecast result to ItemForecast table"""
        try:
            # Validate required fields
            required_fields = ['item_id', 'forecast_month', 'predicted_quantity', 
                             'generation_month', 'generation_batch_id', 'history_months_used']
            for field in required_fields:
                if field not in forecast_data:
                    raise ValueError(f"Missing required field: {field}")
            
            item = Item.objects.get(id=forecast_data['item_id'], company=self.company)
            
            ItemForecast.objects.create(
                company=self.company,
                item=item,
                forecast_month=forecast_data['forecast_month'],
                predicted_quantity=forecast_data['predicted_quantity'],
                generation_month=forecast_data['generation_month'],
                generation_batch_id=forecast_data['generation_batch_id'],
                history_months_used=forecast_data['history_months_used'],
                is_edited_by_user=False
            )
            logger.debug(f"Saved item forecast: {item.item_name} for {forecast_data['forecast_month']}")
        except Item.DoesNotExist:
            logger.error(f"Item not found: {forecast_data.get('item_id')}")
        except Exception as e:
            logger.error(f"Error saving item forecast result: {e}")
    
    def _save_customer_forecast(self, forecast_data):
        """Save customer forecast result to CustomerForecast table"""
        try:
            # Validate required fields
            required_fields = ['item_id', 'customer_id', 'forecast_month', 'predicted_quantity', 
                             'generation_month', 'generation_batch_id', 'history_months_used']
            for field in required_fields:
                if field not in forecast_data:
                    raise ValueError(f"Missing required field: {field}")
            
            item = Item.objects.get(id=forecast_data['item_id'], company=self.company)
            customer = Customer.objects.get(id=forecast_data['customer_id'], company=self.company)
            
            CustomerForecast.objects.create(
                company=self.company,
                item=item,
                customer=customer,
                forecast_month=forecast_data['forecast_month'],
                predicted_quantity=forecast_data['predicted_quantity'],
                generation_month=forecast_data['generation_month'],
                generation_batch_id=forecast_data['generation_batch_id'],
                history_months_used=forecast_data['history_months_used'],
                is_edited_by_user=False
            )
            logger.debug(f"Saved customer forecast: {customer.customer_name} - {item.item_name} for {forecast_data['forecast_month']}")
        except Item.DoesNotExist:
            logger.error(f"Item not found: {forecast_data.get('item_id')}")
        except Customer.DoesNotExist:
            logger.error(f"Customer not found: {forecast_data.get('customer_id')}")
        except Exception as e:
            logger.error(f"Error saving customer forecast result: {e}")
    
    def get_item_forecast_results(self, generation_batch_id=None, filters=None):
        """
        Get item forecast results
        
        Args:
            generation_batch_id (UUID): Optional batch ID to filter by
            filters (dict): Optional filters (item_id, forecast_month, etc.)
            
        Returns:
            QuerySet: ItemForecast objects
        """
        queryset = ItemForecast.objects.filter(company=self.company).select_related('item')
        
        if generation_batch_id:
            queryset = queryset.filter(generation_batch_id=generation_batch_id)
            
        if filters:
            if 'item_id' in filters:
                queryset = queryset.filter(item_id=filters['item_id'])
            if 'forecast_month' in filters:
                queryset = queryset.filter(forecast_month=filters['forecast_month'])
            if 'generation_month' in filters:
                queryset = queryset.filter(generation_month=filters['generation_month'])
        
        return queryset.order_by('item__item_name', 'forecast_month')

    def get_customer_forecast_results(self, generation_batch_id=None, filters=None):
        """
        Get customer forecast results
        
        Args:
            generation_batch_id (UUID): Optional batch ID to filter by
            filters (dict): Optional filters (item_id, customer_id, forecast_month, etc.)
            
        Returns:
            QuerySet: CustomerForecast objects
        """
        queryset = CustomerForecast.objects.filter(company=self.company).select_related('item', 'customer')
        
        if generation_batch_id:
            queryset = queryset.filter(generation_batch_id=generation_batch_id)
            
        if filters:
            if 'item_id' in filters:
                queryset = queryset.filter(item_id=filters['item_id'])
            if 'customer_id' in filters:
                queryset = queryset.filter(customer_id=filters['customer_id'])
            if 'forecast_month' in filters:
                queryset = queryset.filter(forecast_month=filters['forecast_month'])
            if 'generation_month' in filters:
                queryset = queryset.filter(generation_month=filters['generation_month'])
        
        return queryset.order_by('customer__customer_name', 'item__item_name', 'forecast_month')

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
            
            # Update the forecast
            item_forecast.edited_quantity = edited_quantity
            item_forecast.is_edited_by_user = True
            item_forecast.edited_by = user
            item_forecast.save()
            
            logger.info(f"Updated item forecast {forecast_id} by user {user.username}")
            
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

    def get_historical_forecast_list(self):
        """
        Get list of historical forecast generations (month and generation_batch_id)
        
        Returns:
            list: List of unique forecast generations with metadata
        """
        try:
            # Get unique generation months and batch IDs from both tables
            item_generations = ItemForecast.objects.filter(company=self.company).values(
                'generation_month', 'generation_batch_id', 'created_at'
            ).distinct().order_by('-created_at')
            
            customer_generations = CustomerForecast.objects.filter(company=self.company).values(
                'generation_month', 'generation_batch_id', 'created_at'
            ).distinct().order_by('-created_at')
            
            # Combine and deduplicate by generation_batch_id
            all_generations = {}
            
            for gen in item_generations:
                batch_id = str(gen['generation_batch_id'])
                if batch_id not in all_generations:
                    all_generations[batch_id] = {
                        'generation_batch_id': batch_id,
                        'generation_month': gen['generation_month'],
                        'created_at': gen['created_at'],
                        'has_item_forecasts': True,
                        'has_customer_forecasts': False
                    }
                else:
                    all_generations[batch_id]['has_item_forecasts'] = True
            
            for gen in customer_generations:
                batch_id = str(gen['generation_batch_id'])
                if batch_id not in all_generations:
                    all_generations[batch_id] = {
                        'generation_batch_id': batch_id,
                        'generation_month': gen['generation_month'],
                        'created_at': gen['created_at'],
                        'has_item_forecasts': False,
                        'has_customer_forecasts': True
                    }
                else:
                    all_generations[batch_id]['has_customer_forecasts'] = True
            
            # Convert to sorted list by created_at (newest first)
            generations_list = list(all_generations.values())
            generations_list.sort(key=lambda x: x['created_at'], reverse=True)
            
            return generations_list
            
        except Exception as e:
            logger.error(f"Error getting historical forecast list: {e}")
            return []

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
            item_forecasts = self.get_item_forecast_results(generation_batch_id=generation_batch_id)
            
            # Get customer forecasts  
            customer_forecasts = self.get_customer_forecast_results(generation_batch_id=generation_batch_id)
            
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
