import pandas as pd
import numpy as np
import uuid
from datetime import datetime, timedelta
from dateutil.relativedelta import relativedelta
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error
from django.db.models import Sum, Q
from django.utils import timezone
from ..models import Company, HistoricalSales, ForecastResult, Item, Customer
import logging

logger = logging.getLogger(__name__)


class ForecastingService:
    """Core forecasting service using scikit-learn linear regression"""
    
    def __init__(self, company):
        self.company = company
        self.min_months_for_regression = 3
        self.max_months_for_regression = 12
        
    def generate_forecasts(self, months_to_forecast=3, run_month=None):
        """
        Generate forecasts for all item/customer combinations
        
        Args:
            months_to_forecast (int): Number of months to forecast ahead
            run_month (date): Month to use as generation month (defaults to current month)
        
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
        
        # Clear existing forecasts for this generation month
        self._clear_existing_forecasts(run_month)
        
        # Get monthly aggregated historical data
        monthly_data = self._get_monthly_aggregated_data()
        
        if monthly_data.empty:
            logger.warning("No historical data found for forecasting")
            return {
                'success': False,
                'message': 'No historical data available for forecasting',
                'forecasts_created': 0,
                'generation_batch_id': str(generation_batch_id),
                'generation_month': run_month
            }
        
        # Generate forecasts for each item/customer combination
        forecasts_created = 0
        cold_start_forecasts = 0
        regression_forecasts = 0
        
        item_customer_combinations = monthly_data.groupby(['item_id', 'customer_id']).size().reset_index()
        
        for _, combination in item_customer_combinations.iterrows():
            item_id = combination['item_id']
            customer_id = combination['customer_id']
            
            # Get data for this specific combination
            combination_data = monthly_data[
                (monthly_data['item_id'] == item_id) & 
                (monthly_data['customer_id'] == customer_id)
            ].sort_values('month_year')
            
            # Get latest rate for value calculation
            latest_rate = combination_data['rate'].iloc[-1]
            rate_reference_date = combination_data['date'].max()
            history_months_used = len(combination_data)
            
            if len(combination_data) >= self.min_months_for_regression:
                # Use regression for forecasting
                forecasts = self._generate_regression_forecast(
                    combination_data, item_id, customer_id, months_to_forecast,
                    latest_rate, rate_reference_date, history_months_used,
                    generation_batch_id, run_month
                )
                regression_forecasts += len(forecasts)
            else:
                # Use average for cold start
                forecasts = self._generate_cold_start_forecast(
                    combination_data, item_id, customer_id, months_to_forecast,
                    latest_rate, rate_reference_date, history_months_used,
                    generation_batch_id, run_month
                )
                cold_start_forecasts += len(forecasts)
            
            # Save forecasts
            for forecast in forecasts:
                self._save_forecast_result(forecast)
                forecasts_created += 1
        
        logger.info(f"Forecast generation completed. Created {forecasts_created} forecasts ({regression_forecasts} regression, {cold_start_forecasts} cold-start)")
        
        return {
            'success': True,
            'message': f'Successfully generated forecasts for {len(item_customer_combinations)} item/customer combinations',
            'forecasts_created': forecasts_created,
            'regression_forecasts': regression_forecasts,
            'cold_start_forecasts': cold_start_forecasts,
            'total_combinations': len(item_customer_combinations),
            'generation_batch_id': str(generation_batch_id),
            'generation_month': run_month
        }
    
    def _clear_existing_forecasts(self, generation_month):
        """
        Clear existing forecast results for the company and generation month
        This implements the versioning rule: overwrite forecasts for same generation month
        """
        deleted_count = ForecastResult.objects.filter(
            company=self.company,
            generation_month=generation_month
        ).delete()[0]
        logger.info(f"Cleared {deleted_count} existing forecasts for generation month {generation_month}")
    
    def _get_monthly_aggregated_data(self):
        """
        Aggregate historical sales data by month for each item/customer combination
        
        Returns:
            pandas.DataFrame: Monthly aggregated data
        """
        # Get all historical sales for the company
        historical_sales = HistoricalSales.objects.filter(company=self.company).select_related('item', 'customer')
        
        if not historical_sales.exists():
            return pd.DataFrame()
        
        # Convert to DataFrame
        data = []
        for sale in historical_sales:
            data.append({
                'item_id': sale.item.id,
                'item_name': sale.item.item_name,
                'customer_id': sale.customer.id,
                'customer_name': sale.customer.customer_name,
                'date': sale.date,
                'qty': float(sale.qty),
                'rate': float(sale.rate),
                'total_value': float(sale.total_value)
            })
        
        df = pd.DataFrame(data)
        
        if df.empty:
            return df
        
        # Convert date to datetime and extract month/year
        df['date'] = pd.to_datetime(df['date'])
        df['month_year'] = df['date'].dt.to_period('M')
        
        # Add 'date' column back to monthly_agg for rate reference
        df['date'] = df['date'].dt.date
        monthly_agg = df.groupby(['item_id', 'item_name', 'customer_id', 'customer_name', 'month_year']).agg({
            'qty': 'sum',
            'total_value': 'sum',
            'rate': 'mean',  # Average rate for the month
            'date': 'max'    # Latest date in the month for reference
        }).reset_index()
        
        return monthly_agg
    
    def _generate_regression_forecast(self, data, item_id, customer_id, months_to_forecast,
                                    latest_rate, rate_reference_date, history_months_used,
                                    generation_batch_id, generation_month):
        """
        Generate forecast using linear regression
        
        Args:
            data (DataFrame): Historical monthly data for item/customer combination
            item_id (int): Item ID
            customer_id (int): Customer ID  
            months_to_forecast (int): Number of months to forecast
            latest_rate (float): Latest rate for value calculation
            rate_reference_date (date): Date of the rate reference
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
        
        # Prepare X (time) and y (quantity)
        X = data_sorted['time_index'].values.reshape(-1, 1)
        y_qty = data_sorted['qty'].values
        
        # Train regression model for quantity
        qty_model = LinearRegression()
        qty_model.fit(X, y_qty)
        
        # Generate forecasts
        forecasts = []
        last_time_index = len(data_sorted) - 1
        last_month = data_sorted['month_year'].iloc[-1]
        
        for i in range(1, months_to_forecast + 1):
            future_time_index = last_time_index + i
            future_month = last_month + i
            
            # Predict quantity
            predicted_qty = qty_model.predict([[future_time_index]])[0]
            
            # Ensure non-negative predictions and round to integer
            predicted_qty = max(0, round(predicted_qty))
            
            # Calculate predicted value using latest rate
            predicted_value = predicted_qty * latest_rate
            
            forecasts.append({
                'item_id': item_id,
                'customer_id': customer_id,
                'forecast_month': future_month.to_timestamp().date(),
                'predicted_quantity': int(predicted_qty),  # Ensure integer
                'predicted_value': predicted_value,
                'history_months_used': history_months_used,
                'rate_reference_date': rate_reference_date,
                'generation_batch_id': generation_batch_id,
                'generation_month': generation_month,
                'method': 'linear_regression'
            })
        
        return forecasts
    
    def _generate_cold_start_forecast(self, data, item_id, customer_id, months_to_forecast,
                                    latest_rate, rate_reference_date, history_months_used,
                                    generation_batch_id, generation_month):
        """
        Generate forecast using average method for cold start scenarios
        
        Args:
            data (DataFrame): Historical monthly data for item/customer combination
            item_id (int): Item ID
            customer_id (int): Customer ID
            months_to_forecast (int): Number of months to forecast
            latest_rate (float): Latest rate for value calculation
            rate_reference_date (date): Date of the rate reference
            history_months_used (int): Number of historical months used
            generation_batch_id (UUID): Batch ID for this generation run
            generation_month (date): Month when forecast was generated
            
        Returns:
            list: List of forecast dictionaries
        """
        # Calculate average quantity and round to integer
        avg_qty = int(round(data['qty'].mean()))
        
        # Generate forecasts
        forecasts = []
        last_month = data['month_year'].max()
        
        for i in range(1, months_to_forecast + 1):
            future_month = last_month + i
            
            # Use average quantity with latest rate for value calculation
            predicted_value = avg_qty * latest_rate
            
            forecasts.append({
                'item_id': item_id,
                'customer_id': customer_id,
                'forecast_month': future_month.to_timestamp().date(),
                'predicted_quantity': avg_qty,  # Already integer
                'predicted_value': predicted_value,
                'history_months_used': history_months_used,
                'rate_reference_date': rate_reference_date,
                'generation_batch_id': generation_batch_id,
                'generation_month': generation_month,
                'method': 'average'
            })
        
        return forecasts
    
    def _save_forecast_result(self, forecast_data):
        """Save forecast result to database"""
        try:
            item = Item.objects.get(id=forecast_data['item_id'])
            customer = Customer.objects.get(id=forecast_data['customer_id'])
            
            ForecastResult.objects.create(
                company=self.company,
                item=item,
                customer=customer,
                forecast_month=forecast_data['forecast_month'],
                predicted_quantity=forecast_data['predicted_quantity'],
                predicted_value=forecast_data['predicted_value'],
                generation_month=forecast_data['generation_month'],
                generation_batch_id=forecast_data['generation_batch_id'],
                history_months_used=forecast_data['history_months_used'],
                rate_reference_date=forecast_data['rate_reference_date'],
                is_edited_by_user=False
            )
        except Exception as e:
            logger.error(f"Error saving forecast result: {e}")
    
    def get_forecast_summary(self, generation_batch_id=None):
        """
        Get summary statistics for forecasts
        
        Args:
            generation_batch_id (UUID): Optional batch ID to filter by
            
        Returns:
            dict: Summary statistics
        """
        queryset = ForecastResult.objects.filter(company=self.company)
        
        if generation_batch_id:
            queryset = queryset.filter(generation_batch_id=generation_batch_id)
        
        total_forecasts = queryset.count()
        cold_start_forecasts = queryset.filter(history_months_used__lt=self.min_months_for_regression).count()
        regression_forecasts = total_forecasts - cold_start_forecasts
        edited_forecasts = queryset.filter(is_edited_by_user=True).count()
        
        # Calculate total predicted values
        total_predicted_quantity = queryset.aggregate(Sum('predicted_quantity'))['predicted_quantity__sum'] or 0
        total_predicted_value = queryset.aggregate(Sum('predicted_value'))['predicted_value__sum'] or 0
        
        return {
            'total_forecasts': total_forecasts,
            'regression_forecasts': regression_forecasts,
            'cold_start_forecasts': cold_start_forecasts,
            'edited_forecasts': edited_forecasts,
            'total_predicted_quantity': float(total_predicted_quantity),
            'total_predicted_value': float(total_predicted_value),
            'unique_items': queryset.values('item').distinct().count(),
            'unique_customers': queryset.values('customer').distinct().count(),
        }

    def get_forecast_accuracy_metrics(self):
        """
        Calculate accuracy metrics for existing forecasts against actual sales
        This would be used for model validation and improvement
        
        Returns:
            dict: Accuracy metrics
        """
        # This is a placeholder for future enhancement
        # Would compare forecasted vs actual values for past periods
        return {
            'mae_quantity': 0,
            'mse_quantity': 0,
            'mae_value': 0,
            'mse_value': 0
        }
