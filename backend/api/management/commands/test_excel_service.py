from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from api.models import Company
from api.services.excel_service import ExcelService
from io import BytesIO

User = get_user_model()

class Command(BaseCommand):
    help = 'Test the enhanced Excel service functionality'

    def handle(self, *args, **options):
        self.stdout.write("Testing Enhanced Excel Service...")
        
        try:
            # Get or create a test company and user
            company, created = Company.objects.get_or_create(
                name='Test Company'
            )
            
            user, created = User.objects.get_or_create(
                username='testuser',
                defaults={
                    'email': 'test@user.com',
                    'company': company
                }
            )
            
            self.stdout.write(f"Using company: {company.name}, user: {user.username}")
            
            # Test 1: Generate Template
            self.stdout.write("\n1. Testing template generation...")
            template_response = ExcelService.generate_template()
            
            if template_response and hasattr(template_response, 'content'):
                template_data = template_response.content
                self.stdout.write(self.style.SUCCESS("✓ Template generated successfully"))
                self.stdout.write(f"  Template size: {len(template_data)} bytes")
            else:
                self.stdout.write(self.style.ERROR("✗ Template generation failed"))
                return
            
            # Test 2: Validate Template Structure
            self.stdout.write("\n2. Testing template validation...")
            template_file = BytesIO(template_data)
            template_file.name = 'test_template.xlsx'
            
            # This should succeed as it's our own template
            parse_result = ExcelService.parse_uploaded_file(template_file, user)
            
            if parse_result['success']:
                self.stdout.write(self.style.SUCCESS("✓ Template validation passed"))
                self.stdout.write(f"  Total rows: {parse_result.get('total_rows', 0)}")
                self.stdout.write(f"  Valid rows: {parse_result.get('valid_rows', 0)}")
                self.stdout.write(f"  Message: {parse_result.get('message', 'No message')}")
            else:
                self.stdout.write(self.style.WARNING("⚠ Template validation had issues"))
                self.stdout.write(f"  Error: {parse_result.get('error', 'Unknown error')}")
                if 'errors' in parse_result:
                    for error in parse_result['errors'][:5]:  # Show first 5 errors
                        self.stdout.write(f"    - {error}")
            
            # Test 3: Check Audit Logging
            self.stdout.write("\n3. Testing audit logging...")
            from api.models import UploadAuditLog
            
            recent_logs = UploadAuditLog.objects.filter(
                company=company
            ).order_by('-created_at')[:5]
            
            if recent_logs.exists():
                self.stdout.write(self.style.SUCCESS(f"✓ Found {recent_logs.count()} recent upload logs"))
                for log in recent_logs:
                    self.stdout.write(f"  - {log.filename} - {log.created_at}")
            else:
                self.stdout.write(self.style.WARNING("⚠ No recent upload logs found"))
            
            self.stdout.write(self.style.SUCCESS("\nExcel Service Test Completed!"))
            
        except Exception as e:
            self.stdout.write(self.style.ERROR(f"Test failed with error: {str(e)}"))
            import traceback
            self.stdout.write(traceback.format_exc())
