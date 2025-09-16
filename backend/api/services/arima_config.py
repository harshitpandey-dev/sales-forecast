"""
ARIMA Configuration Management

This module provides configuration management for ARIMA forecasting parameters.
Supports loading from environment variables, JSON files, and default settings.
"""

import os
import json
import logging
from typing import Dict, Any, Optional
from django.conf import settings

logger = logging.getLogger(__name__)


class ArimaConfig:
    """
    ARIMA configuration management class
    
    Provides centralized configuration management with multiple sources:
    1. Environment variables
    2. Django settings
    3. JSON configuration files
    4. Default fallback values
    """
    
    def __init__(self, config_source: Optional[str] = None):
        """
        Initialize ARIMA configuration
        
        Args:
            config_source (str, optional): Path to JSON config file or source identifier
        """
        self.config_source = config_source
        self._config = self._load_configuration()
    
    def _load_configuration(self) -> Dict[str, Any]:
        """
        Load configuration from various sources with priority order:
        1. JSON file (if specified)
        2. Django settings
        3. Environment variables
        4. Default configuration
        
        Returns:
            dict: Merged configuration
        """
        # Start with default configuration
        config = self._get_default_config()
        
        # Override with environment variables
        env_config = self._load_from_environment()
        if env_config:
            config.update(env_config)
            
        # Override with Django settings
        django_config = self._load_from_django_settings()
        if django_config:
            config.update(django_config)
            
        # Override with JSON file (highest priority)
        if self.config_source:
            json_config = self._load_from_json(self.config_source)
            if json_config:
                config.update(json_config)
        
        logger.info(f"ARIMA configuration loaded. Use auto ARIMA: {config.get('use_auto_arima')}")
        return config
    
    def _get_default_config(self) -> Dict[str, Any]:
        """Get default ARIMA configuration"""
        return {
            "arima_params": {
                "p": 1,
                "d": 1, 
                "q": 1,
                "P": 1,
                "D": 1,
                "Q": 1,
                "m": 12  # Monthly seasonality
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
            "alpha": 0.05,  # 95% confidence intervals
            "min_observations": 24,  # Minimum data points for ARIMA
            "enable_arima": True  # Global ARIMA enable/disable flag
        }
    
    def _load_from_environment(self) -> Dict[str, Any]:
        """Load ARIMA configuration from environment variables"""
        config = {}
        
        # Load boolean flags
        bool_vars = [
            ('ARIMA_USE_AUTO', 'use_auto_arima'),
            ('ARIMA_SEASONAL', 'seasonal'),
            ('ARIMA_STEPWISE', 'stepwise'),
            ('ARIMA_SUPPRESS_WARNINGS', 'suppress_warnings'),
            ('ARIMA_ENABLE', 'enable_arima')
        ]
        
        for env_var, config_key in bool_vars:
            if env_var in os.environ:
                config[config_key] = os.environ[env_var].lower() in ('true', '1', 'yes', 'on')
        
        # Load integer values
        int_vars = [
            ('ARIMA_FORECAST_HORIZON', 'forecast_horizon'),
            ('ARIMA_MAX_P', 'max_p'),
            ('ARIMA_MAX_Q', 'max_q'),
            ('ARIMA_MAX_P_SEASONAL', 'max_P'),
            ('ARIMA_MAX_Q_SEASONAL', 'max_Q'),
            ('ARIMA_MAX_D', 'max_d'),
            ('ARIMA_MAX_D_SEASONAL', 'max_D'),
            ('ARIMA_MIN_OBSERVATIONS', 'min_observations')
        ]
        
        for env_var, config_key in int_vars:
            if env_var in os.environ:
                try:
                    config[config_key] = int(os.environ[env_var])
                except ValueError:
                    logger.warning(f"Invalid integer value for {env_var}: {os.environ[env_var]}")
        
        # Load float values
        if 'ARIMA_ALPHA' in os.environ:
            try:
                config['alpha'] = float(os.environ['ARIMA_ALPHA'])
            except ValueError:
                logger.warning(f"Invalid float value for ARIMA_ALPHA: {os.environ['ARIMA_ALPHA']}")
        
        # Load string values
        string_vars = [
            ('ARIMA_ERROR_ACTION', 'error_action'),
            ('ARIMA_SEASONAL_TEST', 'seasonal_test')
        ]
        
        for env_var, config_key in string_vars:
            if env_var in os.environ:
                config[config_key] = os.environ[env_var]
        
        # Load ARIMA parameters if provided
        arima_params = {}
        param_vars = [
            ('ARIMA_P', 'p'),
            ('ARIMA_D', 'd'),
            ('ARIMA_Q', 'q'),
            ('ARIMA_P_SEASONAL', 'P'),
            ('ARIMA_D_SEASONAL', 'D'),
            ('ARIMA_Q_SEASONAL', 'Q'),
            ('ARIMA_M', 'm')
        ]
        
        for env_var, param_key in param_vars:
            if env_var in os.environ:
                try:
                    arima_params[param_key] = int(os.environ[env_var])
                except ValueError:
                    logger.warning(f"Invalid integer value for {env_var}: {os.environ[env_var]}")
        
        if arima_params:
            config['arima_params'] = arima_params
            
        if config:
            logger.info("Loaded ARIMA configuration from environment variables")
            
        return config
    
    def _load_from_django_settings(self) -> Dict[str, Any]:
        """Load ARIMA configuration from Django settings"""
        if hasattr(settings, 'ARIMA_CONFIG'):
            logger.info("Loaded ARIMA configuration from Django settings")
            return settings.ARIMA_CONFIG
        return {}
    
    def _load_from_json(self, file_path: str) -> Dict[str, Any]:
        """
        Load ARIMA configuration from JSON file
        
        Args:
            file_path (str): Path to JSON configuration file
            
        Returns:
            dict: Configuration from JSON file
        """
        try:
            with open(file_path, 'r') as f:
                config = json.load(f)
            logger.info(f"Loaded ARIMA configuration from JSON file: {file_path}")
            return config
        except FileNotFoundError:
            logger.warning(f"ARIMA configuration file not found: {file_path}")
        except json.JSONDecodeError as e:
            logger.error(f"Invalid JSON in ARIMA configuration file {file_path}: {e}")
        except Exception as e:
            logger.error(f"Error loading ARIMA configuration from {file_path}: {e}")
        
        return {}
    
    def get_config(self) -> Dict[str, Any]:
        """Get the complete configuration dictionary"""
        return self._config.copy()
    
    def get(self, key: str, default: Any = None) -> Any:
        """Get a specific configuration value"""
        return self._config.get(key, default)
    
    def update(self, updates: Dict[str, Any]) -> None:
        """Update configuration with new values"""
        self._config.update(updates)
        logger.info("ARIMA configuration updated")
    
    def is_arima_enabled(self) -> bool:
        """Check if ARIMA forecasting is enabled"""
        return self._config.get('enable_arima', True)
    
    def use_auto_arima(self) -> bool:
        """Check if auto ARIMA should be used"""
        return self._config.get('use_auto_arima', True)
    
    def get_arima_params(self) -> Dict[str, int]:
        """Get ARIMA parameters for manual configuration"""
        return self._config.get('arima_params', {})
    
    def get_forecast_horizon(self) -> int:
        """Get forecast horizon"""
        return self._config.get('forecast_horizon', 12)
    
    def export_config(self, file_path: str) -> bool:
        """
        Export current configuration to JSON file
        
        Args:
            file_path (str): Path where to save the configuration
            
        Returns:
            bool: True if successful, False otherwise
        """
        try:
            with open(file_path, 'w') as f:
                json.dump(self._config, f, indent=2)
            logger.info(f"ARIMA configuration exported to: {file_path}")
            return True
        except Exception as e:
            logger.error(f"Error exporting ARIMA configuration to {file_path}: {e}")
            return False
    
    def validate_config(self) -> Dict[str, Any]:
        """
        Validate current configuration
        
        Returns:
            dict: Validation results with warnings and errors
        """
        warnings = []
        errors = []
        
        # Validate ARIMA parameters
        arima_params = self.get_arima_params()
        if not self.use_auto_arima():
            # Check required parameters for manual mode
            required_params = ['p', 'd', 'q']
            for param in required_params:
                if param not in arima_params:
                    errors.append(f"Missing required ARIMA parameter: {param}")
                elif not isinstance(arima_params[param], int) or arima_params[param] < 0:
                    errors.append(f"Invalid ARIMA parameter {param}: must be non-negative integer")
            
            # Check seasonal parameters if seasonal is enabled
            if self._config.get('seasonal', True):
                seasonal_params = ['P', 'D', 'Q', 'm']
                for param in seasonal_params:
                    if param not in arima_params:
                        warnings.append(f"Missing seasonal ARIMA parameter: {param}")
                    elif param in arima_params and (not isinstance(arima_params[param], int) or arima_params[param] < 0):
                        errors.append(f"Invalid seasonal ARIMA parameter {param}: must be non-negative integer")
        
        # Validate forecast horizon
        horizon = self.get_forecast_horizon()
        if not isinstance(horizon, int) or horizon <= 0:
            errors.append("Forecast horizon must be a positive integer")
        elif horizon > 36:
            warnings.append("Very long forecast horizon (>36 months) may produce unreliable results")
        
        # Validate alpha
        alpha = self._config.get('alpha', 0.05)
        if not isinstance(alpha, (int, float)) or alpha <= 0 or alpha >= 1:
            errors.append("Alpha must be a float between 0 and 1")
        
        # Validate min_observations
        min_obs = self._config.get('min_observations', 24)
        if not isinstance(min_obs, int) or min_obs < 12:
            warnings.append("Minimum observations should be at least 12 for reliable ARIMA modeling")
        
        return {
            'valid': len(errors) == 0,
            'warnings': warnings,
            'errors': errors,
            'config_source': self.config_source or 'default'
        }


# Global configuration instance
_global_config = None


def get_arima_config(config_source: Optional[str] = None) -> ArimaConfig:
    """
    Get global ARIMA configuration instance
    
    Args:
        config_source (str, optional): Configuration source path
        
    Returns:
        ArimaConfig: Configuration instance
    """
    global _global_config
    
    if _global_config is None:
        _global_config = ArimaConfig(config_source)
    
    return _global_config


def reload_arima_config(config_source: Optional[str] = None) -> ArimaConfig:
    """
    Force reload of ARIMA configuration
    
    Args:
        config_source (str, optional): Configuration source path
        
    Returns:
        ArimaConfig: New configuration instance
    """
    global _global_config
    _global_config = ArimaConfig(config_source)
    return _global_config