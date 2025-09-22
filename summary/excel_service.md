ExcelService Features Summary
🏗️ Architecture & Configuration
Service Layer Pattern: Follows the service architecture with dedicated business logic separation
Multi-tenant Support: Company-based data isolation throughout all operations
Constants Configuration:
MAX_ROWS = 10000: Maximum rows per upload
CHUNK_SIZE = 2000: Processing chunk size for performance
TEMPLATE_VERSION = "v1.0": Template versioning system
ERROR_LOG_RETENTION_DAYS = 7: Error log cleanup period
📋 Template Generation Features

1. generate_template() - Excel Template Creation
   Structured Headers: 8 columns (Date, Invoice Number, Customer, Item, Quantity, Unit, Rate, Total Value)
   Human-readable Names: Display names mapped to field names for user-friendly interface
   Sample Data: Pre-filled examples showing correct format
   Hidden Metadata Sheet: Contains template ID, version, creation time for validation
   Professional Formatting: Blue headers with white text, optimized column widths
   Auto-generated Filename: Timestamped files (sales_data_template_YYYYMMDD_HHMMSS.xlsx)
2. \_format_headers() - Header Styling
   Visual Design: Bold white text on blue background (#366092)
   Layout: Center alignment, locked protection
   Column Sizing: Optimized widths (12-30 characters per column)
3. \_add_data_validations() - Excel Data Validation Rules
   Date Validation: Range from 1900 to today, prevents future dates
   Quantity Validation: Positive integers only (whole numbers > 0)
   Unit Validation: Dropdown with exactly 3 options (pcs, kg, bag)
   Rate Validation: Non-negative decimals, allows blank (defaults to 0)
   Formula Integration: Auto-calculation for Total Value (=Quantity × Rate)
4. \_protect_worksheet() - Sheet Protection
   Flexible Protection: Minimal restrictions, allows full user editing
   Formula Preservation: Total Value formulas remain but are editable
5. \_create_instructions_sheet() - User Documentation
   Comprehensive Guide: Field descriptions, format rules, examples
   Business Rules: Detailed validation requirements
   Usage Instructions: How to use dropdowns, formulas, copy-paste operations
   🔍 Template Validation Features
6. validate_template_file() - Template Integrity Check
   Metadata Verification: Checks for hidden **metadata** sheet
   Version Control: Ensures template version matches system requirements
   Template ID: UUID-based unique identification
   Security: Prevents uploads of non-system templates
   📊 File Upload & Processing Features
7. parse_uploaded_file() - Main Upload Processing Engine
   Template Validation: Pre-processing template integrity check
   Header Normalization: Accepts both field names and display names
   Empty Row Filtering: Intelligent detection and removal of empty rows
   Chunk Processing: Large file handling with 2000-row chunks for performance
   Multi-stage Validation: Data validation → Business rules → Database operations
   Audit Trail: Comprehensive logging with UploadAuditLog records
   File Storage: Backup of original uploaded files (S3/local storage)
   Performance Monitoring: Detailed timing logs for each processing stage
8. \_process_chunk() - Chunk-based Processing
   Memory Management: Processes large files in manageable chunks
   Row-by-row Validation: Individual row validation with error tracking
   Performance Optimization: Reduces memory footprint for large datasets
   🛡️ Data Validation Features
9. \_validate_row() - Individual Row Validation
   Date Validation: Past/present dates only, multiple format support
   Invoice Number: Optional field, allows empty values
   Customer: Optional, defaults to "N/A" for item-only forecasts
   Item Name: Required, case-insensitive matching
   Quantity: Positive integers, auto-rounding of decimal inputs
   Unit: Must be exactly "pcs", "kg", or "bag"
   Rate: Non-negative decimals, defaults to 0 if empty
   Total Value: Must match Quantity × Rate calculation
10. \_validate_business_rules() - Advanced Business Logic
    Invoice Consistency Rules:
    One invoice number → one customer only
    Same invoice cannot span multiple dates
    Same invoice + customer + date → different items only
    Item-Unit Compatibility: For existing items, validates against item's valid units
    Error Aggregation: Combines multiple business rule violations per row
    🗄️ Database Operations Features
11. \_create_historical_sales() - Data Persistence
    Duplicate Detection: Handles existing records with update vs. create logic
    Customer Auto-creation: Creates new customers if they don't exist
    Item Auto-creation: Creates new items with default unit mappings
    Transaction Safety: Atomic database operations
    Performance Tracking: Returns counts of created vs. updated records
12. \_store_uploaded_file() - File Backup System
    S3 Integration: Optional AWS S3 storage for file backups
    Local Storage Fallback: File storage in Django media directory
    Organized Structure: Company-based folder organization
    Audit Integration: Links stored files to audit logs
    📈 Reporting & Analytics Features
13. get_upload_summary() - Upload Results Dashboard
    Comprehensive Statistics: Total, accepted, rejected row counts
    Error Details: Full error log with row numbers and reasons
    User Information: Upload metadata (user, timestamp, filename)
    File Access: Links to download original files and error reports
14. download_error_report() - Error Analysis Export
    Excel Error Reports: Detailed error logs in Excel format
    Row-level Details: Original data with specific error reasons
    Formatted Output: Properly structured for business users
    Audit Trail Integration: Links to original upload sessions
15. \_generate_error_report_content() - Error Report Generator
    Structured Error Data: Organized error information for export
    Excel Formatting: Professional error report layouts
    Data Preservation: Maintains original input data for reference
16. download_original_file() - File Retrieval System
    S3/Local Retrieval: Fetches originally uploaded files
    Access Control: Multi-tenant security (user can only access their company's files)
    HTTP Response: Proper file download with correct headers
17. export_forecasts_to_csv() - Forecast Data Export
    CSV Generation: Exports forecast results in CSV format
    Data Transformation: Converts forecast objects to tabular data
    Business Intelligence: Supports external analysis tools
    🧹 Maintenance & Utility Features
18. cleanup_old_error_logs() - Automated Maintenance
    Scheduled Cleanup: Removes error logs older than retention period (7 days)
    Storage Optimization: Prevents unlimited error log growth
    Performance: Maintains database performance over time
19. \_clean_string() - Data Normalization
    String Cleaning: Removes extra whitespace, normalizes formatting
    Case Standardization: Title case conversion for consistency
    Null Handling: Safe processing of empty/null values
20. \_clean_row_data_for_json() - JSON Serialization
    Data Sanitization: Handles pandas NaT values for JSON compatibility
    Type Conversion: Ensures data types are JSON-serializable
    Error Prevention: Prevents serialization errors in audit logs
    🔧 Technical Features
    Excel Library Integration: Uses openpyxl for advanced Excel operations
    Pandas Integration: Leverages pandas for efficient data processing
    Logging System: Comprehensive logging throughout all operations
    Error Handling: Robust exception handling with user-friendly messages
    Memory Management: Efficient processing of large files through chunking
    Multi-format Support: Handles both .xlsx and .xls files
    UUID Integration: Unique identification for templates and audit trails
    📋 Validation Coverage
    Field-level Validations:

✅ Date: Format, range (past/present only)
✅ Invoice: Optional, text format
✅ Customer: Optional, defaults to "N/A"
✅ Item: Required, case-insensitive
✅ Quantity: Positive integers, auto-rounding
✅ Unit: Exact match (pcs/kg/bag)
✅ Rate: Non-negative, optional (defaults to 0)
✅ Total: Calculated field validation
Business-level Validations:

✅ Invoice-customer consistency
✅ Invoice-date consistency
✅ Item-duplicate detection per invoice
✅ Item-unit compatibility
✅ Template integrity verification
