"""
ARIMA Forecasting Service

This module provides ARIMA-based time series forecasting capabilities with support for:
- Automatic parameter selection using auto_arima
- Manual parameter configuration 
- Seasonality detection and handling
- Confidence intervals
- Integration with existing Django models

The service is designed to work alongside the existing linear regression forecasting
and provides more sophisticated time series modeling capabilities.
"""

import logging
import warnings
import json
from typing import Dict, List, Optional, Tuple, Any
import pandas as pd
import numpy as np
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.stattools import adfuller
from sklearn.metrics import mean_absolute_error, mean_squared_error
import pmdarima as pm
from pmdarima.model_selection import train_test_split
from datetime import datetime, timedelta

# Suppress ARIMA convergence warnings for cleaner output
warnings.filterwarnings("ignore", category=UserWarning, module="statsmodels")
warnings.filterwarnings("ignore", category=FutureWarning, module="statsmodels")

logger = logging.getLogger(__name__)


class ArimaForecaster:
    """
    ARIMA-based time series forecasting service
    
    Provides hybrid parameter selection approach:
    - Auto-detection using pmdarima's auto_arima
    - Manual parameter specification via configuration
    - Seasonal pattern detection and handling
    """
    
    def __init__(self, config: Optional[Dict[str, Any]] = None):
        """
        Initialize ARIMA forecaster with configuration
        
        Args:
            config (dict, optional): Configuration dictionary with ARIMA parameters
                Expected structure:
                {
                    "arima_params": {
                        "p": 1, "d": 1, "q": 1,
                        "P": 1, "D": 1, "Q": 1, "m": 12
                    },
                    "use_auto_arima": true,
                    "forecast_horizon": 12,
                    "seasonal": true,
                    "stepwise": true,
                    "suppress_warnings": true,
                    "error_action": 'ignore',
                    "max_p": 3,
                    "max_q": 3,
                    "max_P": 2,
                    "max_Q": 2,
                    "max_d": 2,
                    "max_D": 1,
                    "seasonal_test": 'ocsb',
                    "alpha": 0.05
                }
        """
        self.config = config or self._get_default_config()
        self.model = None
        self.fitted_params = None
        self.model_summary = None
        self.min_observations = 24  # Minimum observations needed for reliable ARIMA
        
    def _get_default_config(self) -> Dict[str, Any]:
        """Get default ARIMA configuration"""
        return {
            "arima_params": {
                "p": 1, "d": 1, "q": 1,
                "P": 1, "D": 1, "Q": 1, "m": 12
            },
            "use_auto_arima": True,
            "forecast_horizon": 12,
            "seasonal": True,
            "stepwise": True,
            "suppress_warnings": True,
            "error_action": 'ignore',
            "max_p": 3,
            "max_q": 3,
            "max_P": 2,
            "max_Q": 2,
            "max_d": 2,
            "max_D": 1,
            "seasonal_test": 'ocsb',
            "alpha": 0.05  # For confidence intervals (95% confidence)
        }
    
    def prepare_data(self, df: pd.DataFrame, date_col: str = 'date', 
                    value_col: str = 'qty_kg') -> pd.DataFrame:
        """
        Prepare and clean time series data for ARIMA modeling
        
        Args:
            df (pd.DataFrame): Input dataframe with time series data
            date_col (str): Name of date column
            value_col (str): Name of value column to forecast
            
        Returns:
            pd.DataFrame: Cleaned and prepared dataframe ready for ARIMA
        """
        logger.info(f"Preparing data for ARIMA forecasting. Input shape: {df.shape}")
        
        # Make a copy to avoid modifying original data
        data = df.copy()
        
        # Convert date column to datetime if not already
        if not pd.api.types.is_datetime64_any_dtype(data[date_col]):
            data[date_col] = pd.to_datetime(data[date_col])
            
        # Sort by date
        data = data.sort_values(date_col).reset_index(drop=True)
        
        # Remove duplicates, keeping the last occurrence
        data = data.drop_duplicates(subset=[date_col], keep='last')
        
        # Set date as index
        data.set_index(date_col, inplace=True)
        
        # Handle missing values
        if data[value_col].isnull().any():
            logger.warning(f"Found {data[value_col].isnull().sum()} missing values. Using forward fill.")
            data[value_col] = data[value_col].fillna(method='ffill')
            
        # Remove any remaining NaN values at the beginning
        data = data.dropna()
        
        # Ensure positive values (ARIMA works better with positive time series)
        if (data[value_col] <= 0).any():
            logger.warning("Found non-positive values. Adding constant to ensure positivity.")
            min_val = data[value_col].min()
            if min_val <= 0:
                adjustment = abs(min_val) + 1
                logger.warning(f"Adding {adjustment} to all values to ensure positivity")
                data[value_col] = data[value_col] + adjustment
                # NOTE: This adjustment should be subtracted from forecasts!
                
        # Create complete monthly time series (fill missing months with interpolation)
        data = self._create_complete_time_series(data, value_col)
        
        logger.info(f"Data preparation complete. Final shape: {data.shape}")
        return data
    
    def _create_complete_time_series(self, data: pd.DataFrame, 
                                   value_col: str) -> pd.DataFrame:
        """
        Create complete monthly time series by filling missing months
        
        Args:
            data (pd.DataFrame): Input data with date index
            value_col (str): Value column name
            
        Returns:
            pd.DataFrame: Complete time series with monthly frequency
        """
        # Create complete monthly date range
        start_date = data.index.min()
        end_date = data.index.max()
        
        # Create monthly period index
        monthly_range = pd.period_range(
            start=start_date.to_period('M'),
            end=end_date.to_period('M'),
            freq='M'
        )
        
        # Convert back to timestamp for reindexing
        complete_index = monthly_range.to_timestamp()
        
        # Reindex data to complete monthly series
        data_complete = data.reindex(complete_index)
        
        # Interpolate missing values
        if data_complete[value_col].isnull().any():
            logger.info("Interpolating missing monthly values")
            data_complete[value_col] = data_complete[value_col].interpolate(
                method='time', limit_direction='both'
            )
            
        return data_complete
    
    def _check_stationarity(self, series: pd.Series) -> Dict[str, Any]:
        """
        Check stationarity using Augmented Dickey-Fuller test
        
        Args:
            series (pd.Series): Time series to test
            
        Returns:
            dict: Stationarity test results
        """
        try:
            adf_result = adfuller(series.dropna())
            
            result = {
                'adf_statistic': adf_result[0],
                'p_value': adf_result[1],
                'critical_values': adf_result[4],
                'is_stationary': adf_result[1] < 0.05
            }
            
            logger.info(f"Stationarity test - ADF Statistic: {result['adf_statistic']:.4f}, "
                       f"p-value: {result['p_value']:.4f}, "
                       f"Stationary: {result['is_stationary']}")
            
            return result
        except Exception as e:
            logger.error(f"Error in stationarity test: {e}")
            return {'is_stationary': False, 'error': str(e)}
    
    def train_arima_model(self, data: pd.DataFrame, 
                         value_col: str = 'qty_kg') -> Dict[str, Any]:
        """
        Train ARIMA model using either auto-detection or manual parameters
        
        Args:
            data (pd.DataFrame): Prepared time series data with datetime index
            value_col (str): Column name containing values to forecast
            
        Returns:
            dict: Training results including model, parameters, and diagnostics
        """
        logger.info("Starting ARIMA model training")
        
        # Validate input data
        if len(data) < self.min_observations:
            logger.warning(f"Insufficient data points ({len(data)}) for reliable ARIMA modeling. "
                          f"Minimum required: {self.min_observations}")
            return {
                'success': False,
                'error': f'Insufficient data points. Need at least {self.min_observations}, got {len(data)}',
                'model': None
            }
        
        # Extract time series
        y = data[value_col].astype(float)
        
        # Check stationarity
        stationarity = self._check_stationarity(y)
        
        try:
            if self.config.get('use_auto_arima', True):
                # Use auto_arima for parameter selection
                result = self._train_auto_arima(y, stationarity)
            else:
                # Use manual parameters from config
                result = self._train_manual_arima(y, stationarity)
                
            # Store fitted model
            if result['success']:
                self.model = result['model']
                self.fitted_params = result['params']
                self.model_summary = result.get('summary')
                
            return result
            
        except Exception as e:
            logger.error(f"Error training ARIMA model: {e}")
            return {
                'success': False,
                'error': str(e),
                'model': None
            }
    
    def _train_auto_arima(self, y: pd.Series, 
                         stationarity: Dict[str, Any]) -> Dict[str, Any]:
        """
        Train ARIMA model using auto_arima parameter selection
        
        Args:
            y (pd.Series): Time series data
            stationarity (dict): Stationarity test results
            
        Returns:
            dict: Training results
        """
        logger.info("Using auto_arima for parameter selection")
        
        # Configure auto_arima parameters
        auto_arima_config = {
            'seasonal': self.config.get('seasonal', True),
            'm': self.config.get('arima_params', {}).get('m', 12),
            'stepwise': self.config.get('stepwise', True),
            'suppress_warnings': self.config.get('suppress_warnings', True),
            'error_action': self.config.get('error_action', 'ignore'),
            'max_p': self.config.get('max_p', 3),
            'max_q': self.config.get('max_q', 3),
            'max_P': self.config.get('max_P', 2),
            'max_Q': self.config.get('max_Q', 2),
            'max_d': self.config.get('max_d', 2),
            'max_D': self.config.get('max_D', 1),
            'seasonal_test': self.config.get('seasonal_test', 'ocsb'),
            'n_jobs': -1,  # Use all available cores
            'random_state': 42
        }
        
        try:
            # Fit auto_arima model
            auto_model = pm.auto_arima(
                y,
                **auto_arima_config
            )
            
            # Extract parameters
            order = auto_model.order
            seasonal_order = auto_model.seasonal_order
            
            # Create statsmodels ARIMA model for consistency
            arima_model = ARIMA(y, order=order, seasonal_order=seasonal_order)
            fitted_model = arima_model.fit()
            
            logger.info(f"Auto ARIMA selected parameters - Order: {order}, "
                       f"Seasonal Order: {seasonal_order}")
            
            return {
                'success': True,
                'model': fitted_model,
                'auto_model': auto_model,
                'params': {
                    'order': order,
                    'seasonal_order': seasonal_order,
                    'method': 'auto_arima'
                },
                'summary': str(fitted_model.summary()),
                'aic': fitted_model.aic,
                'bic': fitted_model.bic,
                'stationarity': stationarity
            }
            
        except Exception as e:
            logger.error(f"Error in auto_arima training: {e}")
            # Fallback to simple ARIMA if auto_arima fails
            return self._fallback_simple_arima(y, stationarity)
    
    def _train_manual_arima(self, y: pd.Series, 
                           stationarity: Dict[str, Any]) -> Dict[str, Any]:
        """
        Train ARIMA model using manual parameters from config
        
        Args:
            y (pd.Series): Time series data
            stationarity (dict): Stationarity test results
            
        Returns:
            dict: Training results
        """
        logger.info("Using manual ARIMA parameters from config")
        
        arima_params = self.config.get('arima_params', {})
        
        # Extract ARIMA parameters
        order = (
            arima_params.get('p', 1),
            arima_params.get('d', 1),
            arima_params.get('q', 1)
        )
        
        seasonal_order = (
            arima_params.get('P', 1),
            arima_params.get('D', 1),
            arima_params.get('Q', 1),
            arima_params.get('m', 12)
        ) if self.config.get('seasonal', True) else None
        
        try:
            # Create and fit ARIMA model
            arima_model = ARIMA(y, order=order, seasonal_order=seasonal_order)
            fitted_model = arima_model.fit()
            
            logger.info(f"Manual ARIMA parameters - Order: {order}, "
                       f"Seasonal Order: {seasonal_order}")
            
            return {
                'success': True,
                'model': fitted_model,
                'params': {
                    'order': order,
                    'seasonal_order': seasonal_order,
                    'method': 'manual'
                },
                'summary': str(fitted_model.summary()),
                'aic': fitted_model.aic,
                'bic': fitted_model.bic,
                'stationarity': stationarity
            }
            
        except Exception as e:
            logger.error(f"Error in manual ARIMA training: {e}")
            # Fallback to simple ARIMA
            return self._fallback_simple_arima(y, stationarity)
    
    def _fallback_simple_arima(self, y: pd.Series, 
                              stationarity: Dict[str, Any]) -> Dict[str, Any]:
        """
        Fallback to simple ARIMA(1,1,1) model if other approaches fail
        
        Args:
            y (pd.Series): Time series data
            stationarity (dict): Stationarity test results
            
        Returns:
            dict: Training results
        """
        logger.warning("Falling back to simple ARIMA(1,1,1) model")
        
        try:
            # Simple ARIMA model
            arima_model = ARIMA(y, order=(1, 1, 1))
            fitted_model = arima_model.fit()
            
            return {
                'success': True,
                'model': fitted_model,
                'params': {
                    'order': (1, 1, 1),
                    'seasonal_order': None,
                    'method': 'fallback'
                },
                'summary': str(fitted_model.summary()),
                'aic': fitted_model.aic,
                'bic': fitted_model.bic,
                'stationarity': stationarity
            }
            
        except Exception as e:
            logger.error(f"Error even in fallback ARIMA: {e}")
            return {
                'success': False,
                'error': str(e),
                'model': None
            }
    
    def generate_forecast(self, horizon: Optional[int] = None, 
                         alpha: Optional[float] = None) -> Dict[str, Any]:
        """
        Generate forecasts with confidence intervals using trained model
        
        Args:
            horizon (int, optional): Number of periods to forecast ahead
            alpha (float, optional): Significance level for confidence intervals
            
        Returns:
            dict: Forecast results with predictions and confidence intervals
        """
        if self.model is None:
            logger.error("No trained model available. Call train_arima_model first.")
            return {
                'success': False,
                'error': 'No trained model available'
            }
        
        horizon = horizon or self.config.get('forecast_horizon', 12)
        alpha = alpha or self.config.get('alpha', 0.05)
        
        logger.info(f"Generating {horizon}-period forecast with {(1-alpha)*100}% confidence intervals")
        
        try:
            # Generate forecasts
            forecast_result = self.model.get_forecast(steps=horizon, alpha=alpha)
            
            # Extract forecast values and confidence intervals
            forecasts = forecast_result.predicted_mean
            conf_int = forecast_result.conf_int()
            
            # Create forecast periods (monthly)
            last_date = self.model.data.dates[-1]
            forecast_dates = pd.date_range(
                start=last_date + pd.DateOffset(months=1),
                periods=horizon,
                freq='MS'  # Month Start
            )
            
            # Calculate max historical value for validation
            historical_data = self.model.data.endog
            max_historical = float(historical_data.max())
            
            # Prepare results
            forecast_data = []
            for i, date in enumerate(forecast_dates):
                predicted_value = max(0, round(forecasts.iloc[i]))  # Ensure non-negative
                
                # Add forecast validation to prevent extremely high values
                if predicted_value > max_historical * 5:  # More than 5x max historical
                    logger.warning(f"ARIMA forecast ({predicted_value:,.0f}) is {predicted_value/max_historical:.1f}x higher than max historical ({max_historical:,.0f})")
                    logger.warning(f"Capping ARIMA forecast to 2x max historical value")
                    predicted_value = int(max_historical * 2)  # Cap at 2x max historical
                
                # Additional extreme value check
                if predicted_value > 100000:  # More than 100k
                    logger.error(f"EXTREME ARIMA FORECAST VALUE: {predicted_value:,.0f} - capping to 50k")
                    predicted_value = 50000
                
                forecast_entry = {
                    'forecast_date': date.date(),
                    'predicted_value': predicted_value,
                    'lower_bound': max(0, round(conf_int.iloc[i, 0])),
                    'upper_bound': max(0, round(conf_int.iloc[i, 1])),
                    'confidence_level': (1 - alpha) * 100
                }
                forecast_data.append(forecast_entry)
            
            # Calculate forecast statistics
            forecast_stats = {
                'mean_forecast': float(np.mean([f['predicted_value'] for f in forecast_data])),
                'total_forecast': int(sum([f['predicted_value'] for f in forecast_data])),
                'forecast_trend': self._calculate_trend(forecasts),
                'model_aic': float(self.model.aic),
                'model_bic': float(self.model.bic)
            }
            
            logger.info(f"Forecast generation complete. Mean forecast: {forecast_stats['mean_forecast']:.2f}")
            
            return {
                'success': True,
                'forecasts': forecast_data,
                'statistics': forecast_stats,
                'model_params': self.fitted_params,
                'horizon': horizon,
                'confidence_level': (1 - alpha) * 100
            }
            
        except Exception as e:
            logger.error(f"Error generating forecast: {e}")
            return {
                'success': False,
                'error': str(e)
            }
    
    def _calculate_trend(self, forecasts: pd.Series) -> str:
        """
        Calculate overall trend in forecasts
        
        Args:
            forecasts (pd.Series): Forecast values
            
        Returns:
            str: Trend description ('increasing', 'decreasing', 'stable')
        """
        if len(forecasts) < 2:
            return 'stable'
            
        # Calculate linear trend
        x = np.arange(len(forecasts))
        slope = np.polyfit(x, forecasts, 1)[0]
        
        if slope > 0.1:
            return 'increasing'
        elif slope < -0.1:
            return 'decreasing'
        else:
            return 'stable'
    
    def validate_model(self, test_size: float = 0.2) -> Dict[str, Any]:
        """
        Validate model performance using train-test split
        
        Args:
            test_size (float): Proportion of data to use for testing
            
        Returns:
            dict: Validation metrics
        """
        if self.model is None:
            return {
                'success': False,
                'error': 'No trained model available'
            }
        
        try:
            # Get original training data
            y = self.model.data.endog
            
            # Split into train and test
            train_size = int(len(y) * (1 - test_size))
            y_train, y_test = y[:train_size], y[train_size:]
            
            if len(y_test) == 0:
                return {
                    'success': False,
                    'error': 'Insufficient data for validation split'
                }
            
            # Retrain model on training data only
            temp_model = ARIMA(
                y_train,
                order=self.fitted_params['order'],
                seasonal_order=self.fitted_params['seasonal_order']
            ).fit()
            
            # Generate forecasts for test period
            forecasts = temp_model.get_forecast(steps=len(y_test))
            y_pred = forecasts.predicted_mean
            
            # Calculate metrics
            mae = mean_absolute_error(y_test, y_pred)
            rmse = np.sqrt(mean_squared_error(y_test, y_pred))
            mape = np.mean(np.abs((y_test - y_pred) / y_test)) * 100
            
            return {
                'success': True,
                'metrics': {
                    'mae': float(mae),
                    'rmse': float(rmse),
                    'mape': float(mape)
                },
                'test_size': len(y_test),
                'train_size': len(y_train)
            }
            
        except Exception as e:
            logger.error(f"Error in model validation: {e}")
            return {
                'success': False,
                'error': str(e)
            }
    
    def forecast_sales(self, df: pd.DataFrame, 
                      config: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Orchestrate the complete ARIMA forecasting process
        
        This is the main entry point that combines all steps:
        1. Data preparation and cleaning
        2. Model training (auto or manual parameters)
        3. Forecast generation
        4. Model validation
        
        Args:
            df (pd.DataFrame): Input sales data with date and quantity columns
            config (dict, optional): Override configuration for this forecast run
            
        Returns:
            dict: Complete forecast results with all metadata
        """
        logger.info("Starting complete ARIMA forecasting process")
        
        # Update config if provided
        if config:
            self.config.update(config)
        
        try:
            # Step 1: Prepare data
            prepared_data = self.prepare_data(df)
            
            if prepared_data.empty:
                return {
                    'success': False,
                    'error': 'No valid data after preparation'
                }
            
            # Step 2: Train model
            training_result = self.train_arima_model(prepared_data)
            
            if not training_result['success']:
                return {
                    'success': False,
                    'error': f"Model training failed: {training_result.get('error')}"
                }
            
            # Step 3: Generate forecasts
            forecast_result = self.generate_forecast()
            
            if not forecast_result['success']:
                return {
                    'success': False,
                    'error': f"Forecast generation failed: {forecast_result.get('error')}"
                }
            
            # Step 4: Model validation
            validation_result = self.validate_model()
            
            # Combine all results
            complete_result = {
                'success': True,
                'forecasts': forecast_result['forecasts'],
                'statistics': forecast_result['statistics'],
                'model_info': {
                    'parameters': training_result['params'],
                    'aic': training_result['aic'],
                    'bic': training_result['bic'],
                    'method': training_result['params']['method']
                },
                'validation': validation_result,
                'data_info': {
                    'observations_used': len(prepared_data),
                    'data_start': str(prepared_data.index.min().date()),
                    'data_end': str(prepared_data.index.max().date())
                },
                'config_used': self.config.copy()
            }
            
            logger.info("ARIMA forecasting process completed successfully")
            return complete_result
            
        except Exception as e:
            logger.error(f"Error in complete forecasting process: {e}")
            return {
                'success': False,
                'error': str(e)
            }
    
    def get_model_diagnostics(self) -> Dict[str, Any]:
        """
        Get detailed model diagnostics and residual analysis
        
        Returns:
            dict: Model diagnostic information
        """
        if self.model is None:
            return {
                'success': False,
                'error': 'No trained model available'
            }
        
        try:
            # Get residuals
            residuals = self.model.resid
            
            # Basic residual statistics
            residual_stats = {
                'mean': float(residuals.mean()),
                'std': float(residuals.std()),
                'min': float(residuals.min()),
                'max': float(residuals.max()),
                'ljung_box_p': None,  # Will be calculated if statsmodels supports it
                'jarque_bera_p': None
            }
            
            # Model information
            model_info = {
                'order': self.fitted_params['order'],
                'seasonal_order': self.fitted_params['seasonal_order'],
                'aic': float(self.model.aic),
                'bic': float(self.model.bic),
                'log_likelihood': float(self.model.llf),
                'n_observations': int(self.model.nobs)
            }
            
            return {
                'success': True,
                'residual_statistics': residual_stats,
                'model_information': model_info,
                'summary': self.model_summary
            }
            
        except Exception as e:
            logger.error(f"Error generating model diagnostics: {e}")
            return {
                'success': False,
                'error': str(e)
            }


def load_arima_config(config_path: Optional[str] = None) -> Dict[str, Any]:
    """
    Load ARIMA configuration from JSON file
    
    Args:
        config_path (str, optional): Path to JSON config file
        
    Returns:
        dict: Configuration dictionary
    """
    if config_path is None:
        # Return default configuration
        return ArimaForecaster()._get_default_config()
    
    try:
        with open(config_path, 'r') as f:
            config = json.load(f)
        logger.info(f"Loaded ARIMA configuration from {config_path}")
        return config
    except Exception as e:
        logger.error(f"Error loading configuration from {config_path}: {e}")
        logger.info("Using default configuration")
        return ArimaForecaster()._get_default_config()