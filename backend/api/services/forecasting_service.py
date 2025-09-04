import pandas as pd
import numpy as np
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
        
    def generate_forecasts(self, months_to_forecast=3):
        """
        Generate forecasts for all item/customer combinations
        
        Args:
            months_to_forecast (int): Number of months to forecast ahead
        
        Returns:
            dict: Results summary with counts and statistics
        """
        logger.info(f"Starting forecast generation for company {self.company.name}")
        
        # Clear existing forecasts
        self._clear_existing_forecasts()
        
        # Get monthly aggregated historical data
        monthly_data = self._get_monthly_aggregated_data()
        
        if monthly_data.empty:
            logger.warning("No historical data found for forecasting")
            return {
                'success': False,
                'message': 'No historical data available for forecasting',
                'forecasts_created': 0
            }
        
        # Generate forecasts for each item/customer combination
        forecasts_created = 0
        total_combinations = 0
        
        item_customer_combinations = monthly_data.groupby(['item_id', 'customer_id']).size().reset_index()
        
        for _, combination in item_customer_combinations.iterrows():
            total_combinations += 1
            item_id = combination['item_id']
            customer_id = combination['customer_id']
            
            # Get data for this specific combination
            combination_data = monthly_data[
                (monthly_data['item_id'] == item_id) & 
                (monthly_data['customer_id'] == customer_id)
            ].sort_values('month_year')
            
            if len(combination_data) >= self.min_months_for_regression:
                # Use regression for forecasting
                forecasts = self._generate_regression_forecast(
                    combination_data, item_id, customer_id, months_to_forecast
                )
            else:
                # Use average for cold start
                forecasts = self._generate_cold_start_forecast(
                    combination_data, item_id, customer_id, months_to_forecast
                )
            
            # Save forecasts
            for forecast in forecasts:
                self._save_forecast_result(forecast)
                forecasts_created += 1
        
        logger.info(f"Forecast generation completed. Created {forecasts_created} forecasts for {total_combinations} combinations")
        
        return {
            'success': True,
            'message': f'Successfully generated forecasts for {total_combinations} item/customer combinations',
            'forecasts_created': forecasts_created,
            'total_combinations': total_combinations
        }
    
    def _clear_existing_forecasts(self):
        """Clear existing forecast results for the company"""
        deleted_count = ForecastResult.objects.filter(company=self.company).delete()[0]
        logger.info(f"Cleared {deleted_count} existing forecasts")
    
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
        
        # Aggregate by month for each item/customer combination
        monthly_agg = df.groupby(['item_id', 'item_name', 'customer_id', 'customer_name', 'month_year']).agg({
            'qty': 'sum',
            'total_value': 'sum',
            'rate': 'mean'  # Average rate for the month
        }).reset_index()
        
        return monthly_agg
    
    def _generate_regression_forecast(self, data, item_id, customer_id, months_to_forecast):
        """
        Generate forecast using linear regression
        
        Args:
            data (DataFrame): Historical monthly data for item/customer combination
            item_id (int): Item ID
            customer_id (int): Customer ID  
            months_to_forecast (int): Number of months to forecast
            
        Returns:
            list: List of forecast dictionaries
        """
        # Prepare data for regression
        data_sorted = data.sort_values('month_year')
        
        # Create time features (months since first data point)
        data_sorted['time_index'] = range(len(data_sorted))
        
        # Prepare X (time) and y (quantity)
        X = data_sorted['time_index'].values.reshape(-1, 1)
        y_qty = data_sorted['qty'].values
        y_value = data_sorted['total_value'].values
        
        # Train regression models
        qty_model = LinearRegression()
        value_model = LinearRegression()
        
        qty_model.fit(X, y_qty)
        value_model.fit(X, y_value)
        
        # Generate forecasts
        forecasts = []
        last_time_index = len(data_sorted) - 1
        last_month = data_sorted['month_year'].iloc[-1]
        
        for i in range(1, months_to_forecast + 1):
            future_time_index = last_time_index + i
            future_month = last_month + i
            
            # Predict quantities and values
            predicted_qty = qty_model.predict([[future_time_index]])[0]
            predicted_value = value_model.predict([[future_time_index]])[0]
            
            # Ensure non-negative predictions
            predicted_qty = max(0, predicted_qty)
            predicted_value = max(0, predicted_value)
            
            forecasts.append({
                'item_id': item_id,
                'customer_id': customer_id,
                'forecast_month': future_month.to_timestamp().date(),
                'predicted_quantity': predicted_qty,
                'predicted_value': predicted_value,
                'method': 'linear_regression'
            })
        
        return forecasts
    
    def _generate_cold_start_forecast(self, data, item_id, customer_id, months_to_forecast):
        """
        Generate forecast using average method for cold start scenarios
        
        Args:
            data (DataFrame): Historical monthly data for item/customer combination
            item_id (int): Item ID
            customer_id (int): Customer ID
            months_to_forecast (int): Number of months to forecast
            
        Returns:
            list: List of forecast dictionaries
        """
        # Calculate averages
        avg_qty = data['qty'].mean()
        avg_value = data['total_value'].mean()
        
        # Generate forecasts
        forecasts = []
        last_month = data['month_year'].max()
        
        for i in range(1, months_to_forecast + 1):
            future_month = last_month + i
            
            forecasts.append({
                'item_id': item_id,
                'customer_id': customer_id,
                'forecast_month': future_month.to_timestamp().date(),
                'predicted_quantity': avg_qty,
                'predicted_value': avg_value,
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
                is_edited_by_user=False
            )
        except Exception as e:
            logger.error(f"Error saving forecast result: {e}")
    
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
