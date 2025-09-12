import pandas as pd
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Protection
from openpyxl.worksheet.datavalidation import DataValidation
from datetime import datetime, date, timedelta
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.http import HttpResponse
from django.utils import timezone
from django.db import transaction
from decimal import Decimal, InvalidOperation
import io
import logging
import uuid
import hashlib
from .s3_service import s3_service
import json
import os
from ..models import (
    Company, Item, Customer, HistoricalSales, 
    UploadAuditLog, UploadErrorLog
)

logger = logging.getLogger(__name__)


class ValidationResult:
    """Helper class to encapsulate validation results"""
    def __init__(self):
        self.errors = []
        self.data = {}
        
    def add_error(self, error):
        """Add an error to the validation result"""
        self.errors.append(error)
        
    def add_data(self, key, value):
        """Add validated data to the result"""
        self.data[key] = value
        
    def is_valid(self):
        """Check if validation passed (no errors)"""
        return len(self.errors) == 0
        
    def get_result_dict(self):
        """Get result in the expected format"""
        return {
            'valid': self.is_valid(),
            'errors': self.errors,
            'data': self.data
        }


class ExcelFormattingUtils:
    """Utility class for common Excel formatting operations"""
    
    @staticmethod
    def get_header_style():
        """Get standard header formatting style"""
        return {
            'font': Font(bold=True, color='FFFFFF'),
            'fill': PatternFill(start_color='366092', end_color='366092', fill_type='solid'),
            'alignment': Alignment(horizontal='center', vertical='center')
        }
    
    @staticmethod
    def get_error_header_style():
        """Get error report header formatting style"""
        return {
            'font': Font(bold=True, color='FFFFFF'),
            'fill': PatternFill(start_color='DC3545', end_color='DC3545', fill_type='solid'),
            'alignment': Alignment(horizontal='center', vertical='center')
        }
    
    @staticmethod
    def apply_header_formatting(worksheet, start_col, end_col, row=1, style_type='standard'):
        """Apply header formatting to a range of cells"""
        style = ExcelFormattingUtils.get_header_style() if style_type == 'standard' else ExcelFormattingUtils.get_error_header_style()
        
        for col_num in range(start_col, end_col + 1):
            cell = worksheet.cell(row=row, column=col_num)
            cell.font = style['font']
            cell.fill = style['fill']
            cell.alignment = style['alignment']
    
    @staticmethod
    def set_column_widths(worksheet, widths):
        """Set column widths for a worksheet"""
        for col_num, width in enumerate(widths, 1):
            worksheet.column_dimensions[openpyxl.utils.get_column_letter(col_num)].width = width
    
    @staticmethod
    def auto_adjust_column_widths(worksheet, max_width=50):
        """Auto-adjust column widths based on content"""
        for col in worksheet.columns:
            max_length = 0
            column = col[0].column_letter
            for cell in col:
                try:
                    if len(str(cell.value)) > max_length:
                        max_length = len(str(cell.value))
                except:
                    pass
            adjusted_width = min(max_length + 2, max_width)
            worksheet.column_dimensions[column].width = adjusted_width


class ValidationHelpers:
    """Helper methods for common validation operations"""
    
    @staticmethod
    def parse_date_value(date_input):
        """Parse date from various input formats"""
        if pd.isna(date_input) or str(date_input).strip() == '':
            return None
            
        # Handle datetime/date objects
        if isinstance(date_input, (datetime, date)):
            return date_input.date() if isinstance(date_input, datetime) else date_input
        
        # Try parsing as string
        try:
            parsed_date = pd.to_datetime(str(date_input).strip(), errors='coerce')
            if not pd.isna(parsed_date):
                return parsed_date.date()
        except Exception:
            pass
            
        return None
    
    @staticmethod
    def clean_string_value(value):
        """Clean and normalize string values"""
        if not value or pd.isna(value):
            return ""
        
        # Remove extra spaces, normalize case
        cleaned = ' '.join(str(value).strip().split())
        return cleaned.title()  # Title case for better consistency
    
    @staticmethod
    def is_empty_value(value):
        """Check if value is empty, null, or NaN"""
        return (pd.isna(value) or 
                str(value).strip() == '' or 
                str(value).strip().lower() in ['nan', 'null', 'none'])
    
    @staticmethod
    def parse_numeric_value(value, value_type='decimal'):
        """Parse numeric values with proper error handling"""
        if ValidationHelpers.is_empty_value(value):
            return None
            
        try:
            if value_type == 'decimal':
                return Decimal(str(value))
            elif value_type == 'integer':
                return int(round(float(str(value))))
            else:
                return float(str(value))
        except (ValueError, InvalidOperation, TypeError):
            raise ValueError(f"Invalid {value_type} format")


class ErrorLoggingUtils:
    """Utility methods for error logging operations"""
    
    @staticmethod
    def log_validation_error(audit_log, row_number, errors, row_data):
        """Create a validation error log entry"""
        combined_errors = '; '.join(errors) if isinstance(errors, list) else errors
        UploadErrorLog.objects.create(
            upload_log=audit_log,
            row_number=row_number,
            error_reason=combined_errors,
            row_data=ErrorLoggingUtils.clean_row_data_for_json(row_data)
        )
    
    @staticmethod
    def clean_row_data_for_json(row_data):
        """Clean row data dictionary to make it JSON serializable"""
        if isinstance(row_data, dict):
            cleaned_data = {}
            for key, value in row_data.items():
                if pd.isna(value):
                    cleaned_data[key] = None
                elif hasattr(value, 'isoformat'):  # Handle datetime objects
                    cleaned_data[key] = value.isoformat()
                else:
                    cleaned_data[key] = str(value) if value is not None else None
            return cleaned_data
        else:
            # Handle pandas Series
            return ErrorLoggingUtils.clean_row_data_for_json(row_data.to_dict())
    
    @staticmethod
    def format_row_data_for_business_rules(row_data):
        """Format row data for business rules error logging"""
        return json.dumps({
            'Date': str(row_data.get('date', '')),
            'Invoice Number': row_data.get('invoice_number', ''),
            'Customer': row_data.get('customer', ''),
            'Item': row_data.get('item', ''),
            'Quantity': str(row_data.get('quantity', '')),
            'Unit': row_data.get('unit', ''),
            'Rate': str(row_data.get('rate', '')),
            'Total Value': str(row_data.get('total_value', ''))
        }, default=str)


class HttpResponseUtils:
    """Utility methods for creating HTTP responses"""
    
    @staticmethod
    def create_excel_response(content, filename):
        """Create an Excel file HTTP response"""
        response = HttpResponse(
            content,
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response
    
    @staticmethod
    def create_csv_response(content, filename):
        """Create a CSV file HTTP response"""
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response


class ExcelService:
    """Enhanced service for handling Excel file operations with comprehensive validation"""
    
    MAX_ROWS = 10000
    CHUNK_SIZE = 2000  # Increased for better performance
    TEMPLATE_VERSION = "v1.0"
    ERROR_LOG_RETENTION_DAYS = 90
    
    @staticmethod
    def generate_template():
        """
        Generate a downloadable Excel template with locked headers, validations, and formulas
        
        Returns:
            HttpResponse: Excel file response with protections and validations
        """
        # Define template structure with human-readable headers
        headers = [
            'date',           # A
            'invoice_number', # B 
            'customer',       # C
            'item',          # D
            'quantity',      # E
            'unit',          # F
            'rate',          # G
            'total_value'    # H
        ]
        
        # Human-readable header mapping
        header_display_names = {
            'date': 'Date',
            'invoice_number': 'Invoice Number',
            'customer': 'Customer',
            'item': 'Item',
            'quantity': 'Quantity',
            'unit': 'Unit',
            'rate': 'Rate',
            'total_value': 'Total Value'
        }
    
        
        # Create Excel file in memory
        output = io.BytesIO()
        workbook = openpyxl.Workbook()
        
        # Remove default sheet and create our sheets
        workbook.remove(workbook.active)
        
        # Create main data sheet
        worksheet = workbook.create_sheet('Sales Data')
        
        # Create template metadata (hidden identifier)
        metadata_sheet = workbook.create_sheet('__metadata__')
        metadata_sheet.sheet_state = 'hidden'
        
        # Add metadata for template validation
        template_id = str(uuid.uuid4())
        creation_time = datetime.now().isoformat()
        metadata_sheet['A1'] = f"TEMPLATE_ID:{template_id}"
        metadata_sheet['A2'] = f"VERSION:{ExcelService.TEMPLATE_VERSION}"
        metadata_sheet['A3'] = f"CREATED:{creation_time}"
        metadata_sheet['A4'] = f"MAX_ROWS:{ExcelService.MAX_ROWS}"
        
        # Write headers with human-readable names
        for col_num, header in enumerate(headers, 1):
            display_name = header_display_names.get(header, header.replace('_', ' ').title())
            cell = worksheet.cell(row=1, column=col_num, value=display_name)
        
        # Format and protect headers
        ExcelService._format_headers(worksheet, headers)
        
        # Add data validations
        ExcelService._add_data_validations(worksheet)
        
        # Protect the sheet (allow editing data but not structure)
        ExcelService._protect_worksheet(worksheet)
        
        # Create instructions sheet
        ExcelService._create_instructions_sheet(workbook)
        
        # Save workbook
        workbook.save(output)
        output.seek(0)
        
        # Create HTTP response using utility
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f"sales_data_template_{timestamp}.xlsx"
        
        return HttpResponseUtils.create_excel_response(output.getvalue(), filename)
    
    @staticmethod
    def _format_headers(worksheet, headers):
        """Apply formatting and protection to header row"""
        # Apply formatting using utility
        ExcelFormattingUtils.apply_header_formatting(worksheet, 1, len(headers))
        
        # Lock headers
        for col_num in range(1, len(headers) + 1):
            cell = worksheet.cell(row=1, column=col_num)
            cell.protection = Protection(locked=True)
            
        # Set column widths
        column_widths = [12, 15, 25, 30, 10, 8, 12, 15]
        ExcelFormattingUtils.set_column_widths(worksheet, column_widths)
    
    @staticmethod
    def _add_data_validations(worksheet):
        """Add data validation rules to the worksheet"""
        
        # Date validation (A2:A10001) - only past and present dates
        date_validation = DataValidation(
            type="date",
            formula1=f"DATE(1900,1,1)",
            formula2=f"TODAY()",
            allow_blank=False,
            showErrorMessage=True,
            errorTitle="Invalid Date",
            error="Please enter a valid date (not in future)",
            promptTitle="Date Format",
            prompt="Enter date in YYYY-MM-DD format"
        )
        worksheet.add_data_validation(date_validation)
        date_validation.add(f"A2:A{ExcelService.MAX_ROWS + 1}")
        
        # Quantity validation (E2:E10001) - positive integers only
        qty_validation = DataValidation(
            type="whole",  # Changed from "decimal" to "whole" for integers
            operator="greaterThan",
            formula1=0,
            allow_blank=False,
            showErrorMessage=True,
            errorTitle="Invalid Quantity",
            error="Quantity must be a positive whole number (integer)",
            promptTitle="Quantity",
            prompt="Enter a positive whole number"
        )
        worksheet.add_data_validation(qty_validation)
        qty_validation.add(f"E2:E{ExcelService.MAX_ROWS + 1}")
        
        # Unit validation (F2:F10001) - dropdown with pcs, kg, bag
        unit_validation = DataValidation(
            type="list",
            formula1='"pcs,kg,bag"',
            allow_blank=False,
            showErrorMessage=True,
            errorTitle="Invalid Unit",
            error="Unit must be one of: pcs, kg, bag",
            promptTitle="Unit Selection",
            prompt="Select from dropdown: pcs, kg, or bag"
        )
        worksheet.add_data_validation(unit_validation)
        unit_validation.add(f"F2:F{ExcelService.MAX_ROWS + 1}")
        
        # Rate validation (G2:G10001) - non-negative numbers, can be blank (defaults to 0)
        rate_validation = DataValidation(
            type="decimal",
            operator="greaterThanOrEqual",
            formula1=0,
            allow_blank=True,  # Changed to allow blank (defaults to 0)
            showErrorMessage=True,
            errorTitle="Invalid Rate",
            error="Rate must be 0 or greater",
            promptTitle="Rate",
            prompt="Enter a non-negative number (leave blank for 0)"
        )
        worksheet.add_data_validation(rate_validation)
        rate_validation.add(f"G2:G{ExcelService.MAX_ROWS + 1}")
        
        # Add formulas for total_value calculation (H2:H10001)
        for row in range(2, ExcelService.MAX_ROWS + 2):
            cell = worksheet.cell(row=row, column=8)  # Column H
            cell.value = f"=E{row}*G{row}"
            cell.protection = Protection(locked=True)  # Lock formula cells
    
    @staticmethod
    def _protect_worksheet(worksheet):
        """Minimal protection - only protect formulas, allow all data entry"""
        # Keep total value column (H) with formulas but don't lock them
        # This allows users to edit if needed but provides auto-calculation
        for row in range(2, ExcelService.MAX_ROWS + 2):
            cell = worksheet.cell(row=row, column=8)  # Column H
            # Keep the formula but don't lock it
            cell.protection = Protection(locked=False)
        
        # Don't protect the sheet at all - this allows full user control
        # Users can edit anything but the formulas provide helpful auto-calculation
        worksheet.protection.sheet = False
        
        # Note: This provides maximum flexibility for users
        # The template validation during upload will ensure data integrity
    
    @staticmethod
    def _create_instructions_sheet(workbook):
        """Create instructions sheet with detailed field descriptions"""
        instructions_sheet = workbook.create_sheet('Instructions')
        
        instructions_data = [
            ['Field', 'Description', 'Format/Rules', 'Required', 'Example'],
            ['Date', 'Invoice/Sale date', 'YYYY-MM-DD, Not future dates', 'Yes', '2024-01-15'],
            ['Invoice Number', 'Invoice number', 'Text, can be empty', 'No', 'INV-001 or empty'],
            ['Customer', 'Customer company name', 'Text, use "N/A" for general items', 'No', 'ABC Manufacturing or N/A'],
            ['Item', 'Product/Item name', 'Text, case-insensitive matching', 'Yes', 'Hex Bolt M8x40'],
            ['Quantity', 'Quantity sold', 'Positive whole number > 0', 'Yes', '1000'],
            ['Unit', 'Unit of measurement', 'Must be pcs, kg, or bag', 'Yes', 'pcs'],
            ['Rate', 'Price per unit', 'Number ≥ 0, defaults to 0', 'No', '2.50 or 0'],
            ['Total Value', 'Auto-calculated (quantity × rate)', 'Calculated automatically', 'Auto', '2500.00']
        ]
        
        # Write instructions
        for row_num, row_data in enumerate(instructions_data, 1):
            for col_num, value in enumerate(row_data, 1):
                cell = instructions_sheet.cell(row=row_num, column=col_num, value=value)
        
        # Format header row using utility
        ExcelFormattingUtils.apply_header_formatting(instructions_sheet, 1, len(instructions_data[0]))
        
        # Set column widths using utility
        column_widths = [15, 35, 30, 10, 20]
        ExcelFormattingUtils.set_column_widths(instructions_sheet, column_widths)
        
        # Add additional instructions
        additional_info = [
            [''],
            ['IMPORTANT NOTES:'],
            ['• Maximum 10,000 rows per upload'],
            ['• Only upload files downloaded from this system'],
            ['• REQUIRED FIELDS: Date, Item, Quantity, Unit (only these 4 are mandatory)'],
            ['• Invoice Number: Can be empty'],
            ['• Customer: Can be empty or "N/A" - will be used for item forecasts only'],
            ['• Rate: Can be empty (defaults to 0), can be updated later'],
            ['• Unit: Must be exactly "pcs", "kg", or "bag" (use dropdown)'],
            ['• New items get default units: bag=1, pcs=1, kg=1'],
            ['• For existing items, unit must match one of the item\'s valid units'],
            ['• Date validation: Future dates beyond today will be rejected'],
            ['• Total value is auto-calculated (quantity × rate)'],
            ['• Processing is done in chunks for better performance'],
            ['• Error reports will be provided for any invalid rows'],
            [''],
            ['USAGE INSTRUCTIONS:'],
            ['• You can freely edit all cells in columns A-G (Date through Rate)'],  
            ['• Column F (Unit) has dropdown - select pcs, kg, or bag only'],
            ['• Column H (Total Value) auto-calculates when you enter Quantity and Rate'],
            ['• Copy-paste operations work normally - no protection restrictions'],
            ['• You can format cells, sort data, and use Excel features freely'],
            ['• The template validation ensures data integrity during upload'],
            ['• Contact support if you need help with data formatting']
        ]
        
        start_row = len(instructions_data) + 3
        for row_num, info in enumerate(additional_info, start_row):
            cell = instructions_sheet.cell(row=row_num, column=1, value=info[0])
            if info[0] in ['IMPORTANT NOTES:', 'USAGE INSTRUCTIONS:']:
                cell.font = Font(bold=True, color='FF0000')
    
    @staticmethod
    def validate_template_file(file):
        """
        Validate that the uploaded file is from our template system
        
        Args:
            file: Uploaded file object
            
        Returns:
            dict: Validation result
        """
        try:
            workbook = openpyxl.load_workbook(file, data_only=False)
            
            # Check for metadata sheet
            if '__metadata__' not in workbook.sheetnames:
                return {
                    'valid': False,
                    'error': 'Invalid file: Please use the template downloaded from our system'
                }
            
            metadata_sheet = workbook['__metadata__']
            
            # Check template version
            template_id = metadata_sheet['A1'].value
            version = metadata_sheet['A2'].value
            
            if not template_id or not template_id.startswith('TEMPLATE_ID:'):
                return {
                    'valid': False,
                    'error': 'Invalid template: Missing template identifier'
                }
            
            if not version or not version.startswith('VERSION:'):
                return {
                    'valid': False,
                    'error': 'Invalid template: Missing version information'
                }
            
            template_version = version.replace('VERSION:', '')
            if template_version != ExcelService.TEMPLATE_VERSION:
                return {
                    'valid': False,
                    'error': f'Template version mismatch. Please download a new template. Expected: {ExcelService.TEMPLATE_VERSION}, Found: {template_version}'
                }
            
            return {'valid': True, 'template_id': template_id}
            
        except Exception as e:
            return {
                'valid': False,
                'error': f'Error validating template: {str(e)}'
            }
    
    @staticmethod
    def parse_uploaded_file(file, user):
        """
        Parse uploaded Excel file with comprehensive validation and error handling
        
        Args:
            file: Uploaded file object
            user: User uploading the file
            
        Returns:
            dict: Parsed data and validation results with audit trail
        """
        # Validate template first
        template_validation = ExcelService.validate_template_file(file)
        if not template_validation['valid']:
            return {
                'success': False,
                'error': template_validation['error'],
                'data': []
            }
        
        try:
            # Reset file pointer
            file.seek(0)
            
            # Read Excel file with optimizations
            df = pd.read_excel(
                file, 
                sheet_name='Sales Data',
                engine='openpyxl',
                na_values=['', ' ', 'N/A', 'NULL', 'null', '#N/A'],
                keep_default_na=True
            )
            
            # Validate headers - accept both field names and display names
            expected_headers = ['date', 'invoice_number', 'customer', 'item', 'quantity', 'unit', 'rate', 'total_value']
            display_to_field_mapping = {
                'Date': 'date',
                'Invoice Number': 'invoice_number', 
                'Customer': 'customer',
                'Item': 'item',
                'Quantity': 'quantity',
                'Unit': 'unit',
                'Rate': 'rate',
                'Total Value': 'total_value'
            }
            
            # Convert display names to field names if needed
            current_columns = list(df.columns)
            normalized_columns = {}
            
            for col in current_columns:
                # Check if it's a display name that needs mapping
                if col in display_to_field_mapping:
                    normalized_columns[col] = display_to_field_mapping[col]
                # Check if it's already a field name
                elif col in expected_headers:
                    normalized_columns[col] = col
                else:
                    # Try to match case-insensitive
                    col_lower = col.lower().strip()
                    for field in expected_headers:
                        if field.lower().replace('_', ' ') == col_lower or field.lower() == col_lower:
                            normalized_columns[col] = field
                            break
            
            # Rename columns to field names
            df = df.rename(columns=normalized_columns)
            
            # Check for missing headers after normalization
            missing_headers = [h for h in expected_headers if h not in df.columns]
            
            if missing_headers:
                return {
                    'success': False,
                    'error': f'Missing required columns: {", ".join(missing_headers)}',
                    'data': []
                }
            
            # Filter out completely empty rows (where all essential fields are empty/NaN)
            # Essential fields: date, item, quantity, unit (these should have data for a valid row)
            # Customer is optional and can be empty
            essential_fields = ['date', 'item', 'quantity', 'unit']
            
            # More robust empty row detection
            def is_row_empty(row):
                """Check if a row is essentially empty"""
                for field in essential_fields:
                    value = row[field]
                    # Check for non-null values
                    if not pd.isna(value):
                        # Convert to string and strip whitespace
                        str_value = str(value).strip()
                        # Check if it's not empty and not just common "empty" values
                        if str_value and str_value.lower() not in ['', 'nan', 'null', 'none', '#n/a']:
                            return False
                return True
            
            # Apply the filter
            original_row_count = len(df)
            empty_mask = df.apply(is_row_empty, axis=1)
            df = df[~empty_mask].reset_index(drop=True)
            filtered_out_count = original_row_count - len(df)
            
            # Check row limit on non-empty rows
            if len(df) > ExcelService.MAX_ROWS:
                logger.warning(f"File exceeds row limit: {len(df)} > {ExcelService.MAX_ROWS}")
                return {
                    'success': False,
                    'error': f'File exceeds maximum row limit of {ExcelService.MAX_ROWS}. Found {len(df)} rows.',
                    'data': []
                }
            
            # Create audit log
            audit_log = UploadAuditLog.objects.create(
                company=user.company,
                user=user,
                filename=file.name,
                total_rows=len(df),
                accepted_rows=0,
                rejected_rows=0
            )
            
            # Store uploaded file for future reference
            file_path = ExcelService._store_uploaded_file(file, user, audit_log.id)
            audit_log.file_path = file_path
            audit_log.save()
            
            # Process data in chunks
            valid_rows = []
            error_count = 0
            total_chunks = (len(df) + ExcelService.CHUNK_SIZE - 1) // ExcelService.CHUNK_SIZE
            
            for chunk_index, chunk_start in enumerate(range(0, len(df), ExcelService.CHUNK_SIZE)):
                chunk_end = min(chunk_start + ExcelService.CHUNK_SIZE, len(df))
                chunk_df = df.iloc[chunk_start:chunk_end]
                
                chunk_result = ExcelService._process_chunk(
                    chunk_df, chunk_start, user.company, audit_log
                )
                
                valid_rows.extend(chunk_result['valid_rows'])
                error_count += chunk_result['error_count']
            
            # Perform business validation on all valid rows
            business_validation_result = ExcelService._validate_business_rules(valid_rows, user.company, audit_log)
            valid_rows = business_validation_result['valid_rows']
            error_count += business_validation_result['error_count']
            
            # Update audit log
            audit_log.accepted_rows = len(valid_rows)
            audit_log.rejected_rows = error_count
            audit_log.save()
            
            # Create historical sales records with duplicate handling
            created_count, updated_count = ExcelService._create_historical_sales(
                valid_rows, user.company, audit_log
            )
            
            # Prepare summary
            summary = {
                'success': True,
                'audit_log_id': audit_log.id,
                'total_rows': len(df),
                'valid_rows': len(valid_rows),
                'error_rows': error_count,
                'records_created': created_count,
                'records_updated': updated_count,
                'message': f'Successfully processed {len(valid_rows)} records. Created: {created_count}, Updated: {updated_count}',
                'has_errors': error_count > 0
            }
            
            return summary
            
        except Exception as e:
            logger.error(f"Error parsing Excel file: {e}")
            return {
                'success': False,
                'error': f'Error processing file: {str(e)}',
                'data': []
            }
    
    @staticmethod
    def _process_chunk(chunk_df, chunk_start, company, audit_log):
        """
        Process a chunk of data with validation and error logging
        
        Args:
            chunk_df: DataFrame chunk to process
            chunk_start: Starting row number for this chunk
            company: Company object
            audit_log: UploadAuditLog object
            
        Returns:
            dict: Processing results for this chunk
        """
        valid_rows = []
        error_count = 0
        
        for idx, row in chunk_df.iterrows():
            actual_row_num = chunk_start + idx + 2  # +2 for Excel row numbering and header
            
            try:
                # Validate and clean row data
                validation_result = ExcelService._validate_row(row, actual_row_num)
                
                if validation_result['valid']:
                    # Add row number to data for business validation
                    validation_result['data']['_row_number'] = actual_row_num
                    valid_rows.append(validation_result['data'])
                else:
                    # Log validation errors using utility
                    ErrorLoggingUtils.log_validation_error(
                        audit_log, actual_row_num, validation_result['errors'], row.to_dict()
                    )
                    error_count += 1
                    
            except Exception as e:
                # Log unexpected errors using utility
                ErrorLoggingUtils.log_validation_error(
                    audit_log, actual_row_num, f"Unexpected error: {str(e)}", row.to_dict()
                )
                error_count += 1
        
        return {
            'valid_rows': valid_rows,
            'error_count': error_count
        }
    
    @staticmethod
    def _validate_date_field(row, result):
        """Validate date field"""
        try:
            if ValidationHelpers.is_empty_value(row.get('date')):
                result.add_error("Date is required")
            else:
                date_value = ValidationHelpers.parse_date_value(row['date'])
                
                if date_value is None:
                    result.add_error("Invalid date format. Use YYYY-MM-DD format")
                elif date_value > date.today():
                    result.add_error(f"Date {date_value} is in the future")
                else:
                    result.add_data('date', date_value)
        except Exception as e:
            logger.error(f"Date validation error: {e}")
            result.add_error("Invalid date format")
    
    @staticmethod
    def _validate_invoice_number_field(row, result):
        """Validate invoice number field (optional)"""
        invoice_value = row.get('invoice_number', '')
        if ValidationHelpers.is_empty_value(invoice_value):
            result.add_data('invoice_number', '')
        else:
            result.add_data('invoice_number', str(invoice_value).strip())
    
    @staticmethod
    def _validate_customer_field(row, result):
        """Validate customer field (optional)"""
        customer_value = row.get('customer', '')
        if ValidationHelpers.is_empty_value(customer_value):
            result.add_data('customer', '')
        else:
            cleaned_customer = ValidationHelpers.clean_string_value(customer_value)
            result.add_data('customer', cleaned_customer)
    
    @staticmethod
    def _validate_item_field(row, result):
        """Validate item field (required)"""
        item_value = row.get('item', '')
        if ValidationHelpers.is_empty_value(item_value):
            result.add_error("Item name is required")
        else:
            cleaned_item = ValidationHelpers.clean_string_value(item_value)
            result.add_data('item', cleaned_item)
    
    @staticmethod
    def _validate_quantity_field(row, result):
        """Validate quantity field (required positive integer)"""
        try:
            if ValidationHelpers.is_empty_value(row.get('quantity')):
                result.add_error("Quantity is required")
            else:
                quantity = ValidationHelpers.parse_numeric_value(row['quantity'], 'integer')
                if quantity <= 0:
                    result.add_error("Quantity must be greater than 0")
                else:
                    result.add_data('quantity', quantity)
        except ValueError:
            result.add_error("Invalid quantity format")
        except Exception as e:
            logger.error(f"Quantity validation error: {e}")
            result.add_error("Invalid quantity format")
    
    @staticmethod
    def _validate_unit_field(row, result):
        """Validate unit field (required, must be pcs/kg/bag)"""
        unit = str(row.get('unit', '')).strip().lower()
        if not unit:
            result.add_error("Unit is required")
        elif unit not in ['pcs', 'kg', 'bag']:
            result.add_error(f"Unit must be one of: pcs, kg, bag (got '{unit}')")
        else:
            result.add_data('unit', unit)
    
    @staticmethod
    def _validate_rate_field(row, result):
        """Validate rate field (optional, can be null/empty)"""
        try:
            if ValidationHelpers.is_empty_value(row.get('rate')):
                result.add_data('rate', None)
            else:
                rate = ValidationHelpers.parse_numeric_value(row['rate'], 'decimal')
                if rate < 0:
                    result.add_error("Rate must be non-negative")
                else:
                    result.add_data('rate', rate)
        except ValueError:
            result.add_error("Invalid rate format")
    
    @staticmethod
    def _validate_total_value_field(row, result, row_number):
        """Validate and calculate total value field"""
        quantity = result.data.get('quantity')
        rate = result.data.get('rate')
        
        if quantity is not None and rate is not None:
            # Calculate total value
            calculated_total = quantity * rate
            result.add_data('total_value', calculated_total)
            
            # Optional: Log warning if provided total differs significantly
            try:
                if not ValidationHelpers.is_empty_value(row.get('total_value')):
                    provided_total = ValidationHelpers.parse_numeric_value(row['total_value'], 'decimal')
                    if abs(calculated_total - provided_total) > Decimal('0.02'):
                        logger.warning(f"Row {row_number}: Provided total {provided_total} differs from calculated {calculated_total}, using calculated value")
            except (ValueError, Exception):
                pass
                
        elif quantity is not None and rate is None:
            # If rate is None/empty, set total_value to None as well
            result.add_data('total_value', None)
        else:
            # Try to use provided value if we can't calculate
            try:
                if not ValidationHelpers.is_empty_value(row.get('total_value')):
                    total_value = ValidationHelpers.parse_numeric_value(row['total_value'], 'decimal')
                    if total_value < 0:
                        result.add_error("Total value must be non-negative")
                    else:
                        result.add_data('total_value', total_value)
                else:
                    result.add_data('total_value', None)
            except ValueError:
                result.add_data('total_value', None)

    @staticmethod
    def _validate_row(row, row_number):
        """
        Validate a single row of data with strict validation (no auto-correction)
        
        Args:
            row: Pandas Series representing a row
            row_number: Excel row number for error reporting
            
        Returns:
            dict: Validation result with data or errors
        """
        # Check if this is an empty row
        essential_fields = ['date', 'item', 'quantity', 'unit']
        if all(ValidationHelpers.is_empty_value(row.get(field)) for field in essential_fields):
            return {
                'valid': False,
                'errors': ['Empty row - all essential fields are blank'],
                'data': {}
            }
        
        # Use ValidationResult for cleaner code
        result = ValidationResult()
        
        # Validate each field using extracted methods
        ExcelService._validate_date_field(row, result)
        ExcelService._validate_invoice_number_field(row, result)
        ExcelService._validate_customer_field(row, result)
        ExcelService._validate_item_field(row, result)
        ExcelService._validate_quantity_field(row, result)
        ExcelService._validate_unit_field(row, result)
        ExcelService._validate_rate_field(row, result)
        ExcelService._validate_total_value_field(row, result, row_number)
        
        return result.get_result_dict()

    @staticmethod
    def _clean_string(value):
        """Clean and normalize string values"""
        if not value:
            return ""
        
        # Remove extra spaces, normalize case
        cleaned = ' '.join(str(value).strip().split())
        return cleaned.title()  # Title case for better consistency
    
    @staticmethod
    def _create_historical_sales(valid_rows, company, audit_log):
        """
        Create HistoricalSales records with duplicate handling
        
        Args:
            valid_rows: List of validated row data
            company: Company object
            audit_log: UploadAuditLog object
            
        Returns:
            tuple: (created_count, updated_count)
        """
        created_count = 0
        updated_count = 0
        

        
        try:
            with transaction.atomic():
                for row_index, row_data in enumerate(valid_rows):
                    try:
                        # Get or create customer - handle empty customers and NaN values
                        customer = None
                        customer_name = row_data.get('customer', '')
                        if customer_name and str(customer_name).strip() and str(customer_name).strip().lower() != 'nan':
                            customer, customer_created = Customer.objects.get_or_create(
                                company=company,
                                customer_name__iexact=str(customer_name).strip(),
                                defaults={'customer_name': str(customer_name).strip()}
                            )
                        # For empty or NaN customer, leave as None (allowed by model)
                        # This allows for item-only sales data without specific customer attribution
                        
                        # Get or create item - fix the item_units field issue
                        # Additional safety check to prevent creating "nan" items
                        item_name = str(row_data['item']).strip()
                        if not item_name or item_name.lower() == 'nan':
                            logger.error(f"Skipping row {row_index + 1} - invalid item name: {item_name}")
                            continue
                            
                        item, item_created = Item.objects.get_or_create(
                            company=company,
                            item_name__iexact=item_name,
                            defaults={
                                'item_name': item_name,
                                'item_units': {'bag': 1, 'pcs': 1, 'kg': 1}  
                            }
                        )
                        
                        # Prepare values for database insertion (handle None/empty values and NaN)
                        invoice_value = row_data.get('invoice_number', '')
                        if invoice_value and str(invoice_value).strip().lower() != 'nan':
                            invoice_number = str(invoice_value).strip()
                        else:
                            invoice_number = None
                        rate = row_data['rate'] if row_data['rate'] is not None else None
                        total_value = row_data['total_value'] if row_data['total_value'] is not None else None
                        
                        # Handle duplicates - more comprehensive logic
                        existing_record = None
                        if invoice_number:
                            # If there's an invoice number, check for duplicates by invoice + customer + item
                            existing_record = HistoricalSales.objects.filter(
                                company=company,
                                customer=customer,
                                item=item,
                                inv_no=invoice_number
                            ).first()
                        else:
                            # For records without invoice numbers, check for duplicates by date + customer + item
                            # This prevents duplicate entries for the same item on the same date
                            existing_record = HistoricalSales.objects.filter(
                                company=company,
                                customer=customer,
                                item=item,
                                date=row_data['date'],
                                inv_no__isnull=True  # Only match records that also have no invoice
                            ).first()
                        
                        if existing_record:
                            # Update existing record (overwrite with new data)
                            existing_record.date = row_data['date']
                            existing_record.qty = row_data['quantity']
                            existing_record.unit = row_data['unit']
                            existing_record.rate = rate
                            existing_record.total_value = total_value
                            existing_record.save()
                            updated_count += 1
                        else:
                            
                            # Prepare creation data
                            create_data = {
                                'company': company,
                                'customer': customer,  # Can be None
                                'item': item,
                                'date': row_data['date'],
                                'inv_no': invoice_number,  # Can be None
                                'qty': row_data['quantity'],
                                'unit': row_data['unit'],
                                'rate': rate,  # Can be None
                                'total_value': total_value  # Can be None
                            }
                            
                            # Create new record - this will work for all cases now
                            new_record = HistoricalSales.objects.create(**create_data)
                            created_count += 1
                            
                    except Exception as e:
                        logger.error(f"Error processing row {row_index + 1}: {e}")
                        logger.error(f"Row data: {row_data}")
                        logger.error(f"Exception type: {type(e).__name__}")
                        import traceback
                        logger.error(f"Traceback: {traceback.format_exc()}")
                        # Don't continue with this row, but don't break the entire transaction
                        raise  # Re-raise to trigger transaction rollback for this batch
                        
        except Exception as e:
            logger.error(f"Transaction failed: {e}")
            logger.error(f"Exception type: {type(e).__name__}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            # The transaction will be rolled back automatically
            return 0, 0
        
        logger.info(f"Finished processing. Created: {created_count}, Updated: {updated_count}")
        
        # Update audit log with counts
        audit_log.records_created = created_count
        audit_log.save()
        
        return created_count, updated_count
    
    @staticmethod
    def _store_uploaded_file(file, user, audit_log_id):
        """Store uploaded file for future reference using S3 or local storage"""
        try:
            # Create file path
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            filename = f"uploads/{user.company.id}/{timestamp}_{audit_log_id}_{file.name}"
            
            # Get file content
            file.seek(0)
            file_content = file.read()
            
            # Store using S3 service
            success, stored_path, error = s3_service.store_file(
                file_content=file_content,
                file_path=filename,
                content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            )
            
            if success:
                logger.info(f"File stored successfully: {stored_path}")
                return stored_path
            else:
                logger.error(f"Failed to store file: {error}")
                return None
                
        except Exception as e:
            logger.error(f"Error storing uploaded file: {e}")
            return None
    
    @staticmethod
    def get_upload_summary(audit_log_id, user):
        """
        Get detailed upload summary with error logs
        
        Args:
            audit_log_id: ID of the upload audit log
            user: User requesting the summary
            
        Returns:
            dict: Comprehensive upload summary
        """
        try:
            audit_log = UploadAuditLog.objects.get(
                id=audit_log_id,
                company=user.company
            )
            
            # Get error logs
            error_logs = UploadErrorLog.objects.filter(
                upload_log=audit_log
            ).order_by('row_number')
            
            # Format errors
            errors = []
            for error_log in error_logs:
                errors.append({
                    'row_number': error_log.row_number,
                    'error_reason': error_log.error_reason,
                    'row_data': error_log.row_data
                })
            
            return {
                'success': True,
                'audit_log': {
                    'id': audit_log.id,
                    'filename': audit_log.filename,
                    'uploaded_by': audit_log.user.username,
                    'uploaded_at': audit_log.created_at,
                    'total_rows': audit_log.total_rows,
                    'accepted_rows': audit_log.accepted_rows,
                    'rejected_rows': audit_log.rejected_rows
                },
                'errors': errors,
                'has_file_download': bool(audit_log.file_path)
            }
            
        except UploadAuditLog.DoesNotExist:
            return {
                'success': False,
                'error': 'Upload summary not found'
            }
        except Exception as e:
            logger.error(f"Error getting upload summary: {e}")
            return {
                'success': False,
                'error': f'Error retrieving upload summary: {str(e)}'
            }
    
    @staticmethod
    def download_error_report(audit_log_id, user):
        """
        Generate and download error report for an upload
        
        Args:
            audit_log_id: ID of the upload audit log
            user: User requesting the report
            
        Returns:
            HttpResponse: Excel file with error report
        """
        try:
            audit_log = UploadAuditLog.objects.get(
                id=audit_log_id,
                company=user.company
            )
            
            # Get error logs with row data
            error_logs = UploadErrorLog.objects.filter(
                upload_log=audit_log
            ).order_by('row_number')
            
            if not error_logs.exists():
                return HttpResponse("No errors found for this upload", status=404)
            
            # Generate error report content
            error_report_content = ExcelService._generate_error_report_content(error_logs)
            
            # Create response using utility
            timestamp = audit_log.created_at.strftime('%Y%m%d_%H%M%S')
            filename = f"error_report_{timestamp}.xlsx"
            response = HttpResponseUtils.create_excel_response(error_report_content, filename)
            
            # Optionally store error report in S3 for future reference
            try:
                error_report_path = f"error_reports/{user.company.id}/{timestamp}_{audit_log_id}_error_report.xlsx"
                success, stored_path, error = s3_service.store_file(
                    file_content=error_report_content,
                    file_path=error_report_path,
                    content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                )
                if success:
                    logger.info(f"Error report stored for future reference: {stored_path}")
            except Exception as e:
                logger.warning(f"Failed to store error report in storage: {e}")
            
            return response
            
        except UploadAuditLog.DoesNotExist:
            return HttpResponse("Upload record not found", status=404)
        except Exception as e:
            logger.error(f"Error generating error report: {e}")
            return HttpResponse("Error generating error report", status=500)
    
    @staticmethod
    def _generate_error_report_content(error_logs):
        """
        Generate Excel content for error report
        
        Args:
            error_logs: QuerySet of UploadErrorLog objects
            
        Returns:
            bytes: Excel file content
        """
        # Prepare error data
        error_data = []
        for error_log in error_logs:
            # Handle row_data which might be JSON string or dict
            try:
                if isinstance(error_log.row_data, str):
                    row_data = json.loads(error_log.row_data) if error_log.row_data else {}
                else:
                    row_data = error_log.row_data or {}
            except json.JSONDecodeError:
                row_data = {}
            
            # Clean row data using utility
            cleaned_row_data = ErrorLoggingUtils.clean_row_data_for_json(row_data)
            # Convert None values to empty strings for display
            for key, value in cleaned_row_data.items():
                if value is None:
                    cleaned_row_data[key] = ''
            
            error_data.append({
                'Row Number': error_log.row_number,
                'Error Reason': error_log.error_reason,
                'Date': cleaned_row_data.get('date', ''),
                'Invoice Number': cleaned_row_data.get('invoice_number', ''),
                'Customer': cleaned_row_data.get('customer', ''),
                'Item': cleaned_row_data.get('item', ''),
                'Quantity': cleaned_row_data.get('quantity', ''),
                'Unit': cleaned_row_data.get('unit', ''),
                'Rate': cleaned_row_data.get('rate', ''),
                'Total Value': cleaned_row_data.get('total_value', '')
            })
        
        # Create Excel response
        df = pd.DataFrame(error_data)
        output = io.BytesIO()
        
        with pd.ExcelWriter(output, engine='openpyxl') as writer:
            df.to_excel(writer, sheet_name='Error Report', index=False)
            
            # Format the sheet
            workbook = writer.book
            worksheet = writer.sheets['Error Report']
            
            # Format headers using utility
            ExcelFormattingUtils.apply_header_formatting(worksheet, 1, len(df.columns), style_type='error')
            
            # Auto-adjust column widths using utility
            ExcelFormattingUtils.auto_adjust_column_widths(worksheet, max_width=50)
        
        output.seek(0)
        return output.getvalue()
    
    @staticmethod
    def download_original_file(audit_log_id, user):
        """
        Download the original uploaded file
        
        Args:
            audit_log_id: ID of the upload audit log
            user: User requesting the file
            
        Returns:
            HttpResponse: Original uploaded file
        """
        try:
            audit_log = UploadAuditLog.objects.get(
                id=audit_log_id,
                company=user.company
            )
            
            if not audit_log.file_path:
                return HttpResponse("Original file not available", status=404)
            
            # Check if file exists and retrieve it using S3 service
            success, file_content, error = s3_service.retrieve_file(audit_log.file_path)
            
            if not success:
                logger.error(f"Failed to retrieve file {audit_log.file_path}: {error}")
                return HttpResponse("Original file not found", status=404)
            
            # Create response using utility
            return HttpResponseUtils.create_excel_response(file_content, audit_log.filename)
            
        except UploadAuditLog.DoesNotExist:
            return HttpResponse("Upload record not found", status=404)
        except Exception as e:
            logger.error(f"Error downloading original file: {e}")
            return HttpResponse("Error downloading file", status=500)
    
    @staticmethod
    def cleanup_old_error_logs():
        """
        Clean up error logs older than retention period
        This should be called by a periodic task
        """
        try:
            cutoff_date = timezone.now() - timedelta(days=ExcelService.ERROR_LOG_RETENTION_DAYS)
            
            # Delete old error logs
            old_error_logs = UploadErrorLog.objects.filter(created_at__lt=cutoff_date)
            error_count = old_error_logs.count()
            old_error_logs.delete()
            
            # Delete old audit logs (but keep the main record)
            old_audit_logs = UploadAuditLog.objects.filter(
                created_at__lt=cutoff_date
            )
            
            # Delete associated files
            for audit_log in old_audit_logs:
                if audit_log.file_path and default_storage.exists(audit_log.file_path):
                    try:
                        default_storage.delete(audit_log.file_path)
                    except Exception as e:
                        logger.error(f"Error deleting file {audit_log.file_path}: {e}")
            
            logger.info(f"Cleaned up {error_count} error logs")
            
        except Exception as e:
            logger.error(f"Error cleaning up old logs: {e}")
    
    @staticmethod
    def _group_rows_by_invoice(valid_rows):
        """Group validation rows by invoice number for business rule validation"""
        invoice_groups = {}
        for i, row_data in enumerate(valid_rows):
            invoice_no = row_data.get('invoice_number', '').strip()
            # Only validate non-empty invoice numbers and exclude 'nan' values
            if invoice_no and invoice_no.lower() != 'nan':
                if invoice_no not in invoice_groups:
                    invoice_groups[invoice_no] = []
                invoice_groups[invoice_no].append((i, row_data))
        return invoice_groups
    
    @staticmethod
    def _validate_invoice_consistency_rules(invoice_no, invoice_rows, row_errors):
        """Validate business rules for a single invoice group"""
        if len(invoice_rows) <= 1:
            return  # Single row per invoice, no validation needed
            
        # Extract data for validation
        customers = set()
        dates = set()
        items = set()
        row_indices = []
        
        for row_idx, row_data in invoice_rows:
            customers.add(row_data.get('customer', ''))
            dates.add(str(row_data.get('date', '')))
            items.add(row_data.get('item', ''))
            row_indices.append(row_idx)
        
        # Rule 1: One invoice number can go to only one customer
        if len(customers) > 1:
            error_msg = f"Invoice {invoice_no} cannot span multiple customers: {', '.join(customers)}"
            for row_idx in row_indices:
                if row_idx not in row_errors:
                    row_errors[row_idx] = []
                row_errors[row_idx].append(error_msg)
        
        # Rule 2: Same invoice number cannot span multiple dates
        if len(dates) > 1:
            error_msg = f"Invoice {invoice_no} cannot span multiple dates: {', '.join(dates)}"
            for row_idx in row_indices:
                if row_idx not in row_errors:
                    row_errors[row_idx] = []
                row_errors[row_idx].append(error_msg)
        
        # Rule 3: Same invoice with same customer and same date must have different items
        if len(customers) == 1 and len(dates) == 1 and len(items) < len(invoice_rows):
            error_msg = f"Invoice {invoice_no} has duplicate items for same customer and date"
            for row_idx in row_indices:
                if row_idx not in row_errors:
                    row_errors[row_idx] = []
                row_errors[row_idx].append(error_msg)

    @staticmethod
    def _validate_business_rules(valid_rows, company, audit_log):
        """
        Validate business rules for invoice data:
        1. Same invoice number with same customer and same date must have different items
        2. Same invoice number cannot span multiple dates
        3. One invoice number can go to only one customer
        
        Args:
            valid_rows: List of validated row data
            company: Company object  
            audit_log: UploadAuditLog object
            
        Returns:
            dict: Updated valid rows and error count
        """
        final_valid_rows = []
        error_count = 0
        
        # Track errors for each row
        row_errors = {}
        
        # Group data by invoice number and validate each group
        invoice_groups = ExcelService._group_rows_by_invoice(valid_rows)
        
        # Validate each invoice group using helper method
        for invoice_no, invoice_rows in invoice_groups.items():
            ExcelService._validate_invoice_consistency_rules(invoice_no, invoice_rows, row_errors)
        
        # Process rows and log errors
        for i, row_data in enumerate(valid_rows):
            if i in row_errors:
                # Log business rule errors using utility
                UploadErrorLog.objects.create(
                    upload_log=audit_log,
                    row_number=row_data.get('_row_number', i + 2),
                    error_reason='; '.join(row_errors[i]),
                    row_data=ErrorLoggingUtils.format_row_data_for_business_rules(row_data)
                )
                error_count += 1
            else:
                # Row passed business validation, clean up internal fields
                clean_row_data = {k: v for k, v in row_data.items() if not k.startswith('_')}
                final_valid_rows.append(clean_row_data)
        
        return {
            'valid_rows': final_valid_rows,
            'error_count': error_count
        }
    
    @staticmethod
    def export_forecasts_to_csv(item_forecasts, customer_forecasts):
        """
        Export forecast results to CSV format
        
        Args:
            item_forecasts: QuerySet of ItemForecast objects
            customer_forecasts: QuerySet of CustomerForecast objects
            
        Returns:
            HttpResponse: CSV file response
        """
        # Prepare data for CSV
        data = []
        
        # Add item forecasts
        for forecast in item_forecasts:
            data.append({
                'Type': 'Item Forecast',
                'Item': forecast.item.item_name,
                'Customer': 'N/A',  # Item forecasts don't have specific customers
                'Forecast Month': forecast.forecast_month.strftime('%Y-%m'),
                'Predicted Quantity': forecast.predicted_quantity,
                'Final Quantity': forecast.final_quantity,
                'User Edited': 'Yes' if forecast.is_edited_by_user else 'No',
                'Created Date': forecast.created_at.strftime('%Y-%m-%d %H:%M:%S')
            })
        
        # Add customer forecasts
        for forecast in customer_forecasts:
            data.append({
                'Type': 'Customer Forecast',
                'Item': forecast.item.item_name,
                'Customer': forecast.customer.customer_name if forecast.customer else 'N/A',
                'Forecast Month': forecast.forecast_month.strftime('%Y-%m'),
                'Predicted Quantity': forecast.predicted_quantity,
                'Final Quantity': forecast.final_quantity,
                'User Edited': 'Yes' if forecast.is_edited_by_user else 'No',
                'Created Date': forecast.created_at.strftime('%Y-%m-%d %H:%M:%S')
            })
        
        # Create DataFrame and convert to CSV
        df = pd.DataFrame(data)
        
        # Create CSV response using utility
        response = HttpResponseUtils.create_csv_response(None, "sales_forecasts.csv")
        df.to_csv(response, index=False)
        
        return response


