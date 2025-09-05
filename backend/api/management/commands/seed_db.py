from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from api.models import Company

User = get_user_model()


class Command(BaseCommand):
    help = 'Create initial admin user and company for production deployment'

    def add_arguments(self, parser):
        parser.add_argument(
            '--company',
            type=str,
            default='Pankaj Fasterner private Limited',
            help='Name of the initial company'
        )
        parser.add_argument(
            '--username',
            type=str,
            default='admin@pankajsteel.com',
            help='Admin username/email'
        )
        parser.add_argument(
            '--password',
            type=str,
            default='admin@123',
            help='Admin password'
        )
        parser.add_argument(
            '--first-name',
            type=str,
            default='Admin',
            help='Admin first name'
        )
        parser.add_argument(
            '--last-name',
            type=str,
            default='User',
            help='Admin last name'
        )

    def handle(self, *args, **options):
        company_name = options['company']
        username = options['username']
        password = options['password']
        first_name = options['first_name']
        last_name = options['last_name']
        
        self.stdout.write(self.style.SUCCESS('Creating initial admin user and company...'))
        
        # Create default company
        company, created = Company.objects.get_or_create(
            name=company_name,
            defaults={'name': company_name}
        )
        
        if created:
            self.stdout.write(f'✓ Created company: {company.name}')
        else:
            self.stdout.write(f'✓ Using existing company: {company.name}')
        
        # Create admin user
        if not User.objects.filter(username=username).exists():
            user = User.objects.create_user(
                username=username,
                email=username,
                password=password,
                first_name=first_name,
                last_name=last_name,
                company=company,
                is_staff=True,
                is_superuser=True
            )
            self.stdout.write(f'✓ Created admin user: {user.username}')
        else:
            user = User.objects.get(username=username)
            # Update user to be admin if not already
            if not user.is_staff or not user.is_superuser:
                user.is_staff = True
                user.is_superuser = True
                user.save()
                self.stdout.write(f'✓ Updated existing user to admin: {user.username}')
            else:
                self.stdout.write(f'✓ Using existing admin user: {user.username}')
        
        # Print summary
        self.stdout.write(self.style.SUCCESS('\n🎉 Production setup completed!'))
        self.stdout.write(f'Company: {company.name}')
        self.stdout.write(f'Admin User: {user.username}')
        
        # Show login instructions
        self.stdout.write(self.style.WARNING('\n🔐 Admin Login Credentials:'))
        self.stdout.write(f'Username: {username}')
        self.stdout.write(f'Password: {password}')
        self.stdout.write(self.style.WARNING('\n⚠️  IMPORTANT: Change the password after first login!'))
        
        self.stdout.write(self.style.SUCCESS('\n✨ You can now log in to the platform and start uploading your sales data.'))
