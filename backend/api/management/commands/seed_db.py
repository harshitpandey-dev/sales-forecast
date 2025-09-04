from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from datetime import datetime, timedelta, date
from decimal import Decimal
import random

from api.models import Company, User, Item, Customer, HistoricalSales

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed database with sample data for development'

    def add_arguments(self, parser):
        parser.add_argument(
            '--months',
            type=int,
            default=12,
            help='Number of months of historical data to generate'
        )

    def handle(self, *args, **options):
        months = options['months']
        
        self.stdout.write(self.style.SUCCESS('Starting database seeding...'))
        
        # Create default company
        company, created = Company.objects.get_or_create(
            name='Demo Company',
            defaults={'name': 'Demo Company'}
        )
        
        if created:
            self.stdout.write(f'Created company: {company.name}')
        else:
            self.stdout.write(f'Using existing company: {company.name}')
        
        # Create default user
        if not User.objects.filter(username='test@example.com').exists():
            user = User.objects.create_user(
                username='test@example.com',
                email='test@example.com',
                password='password',
                first_name='Demo',
                last_name='User',
                company=company
            )
            self.stdout.write(f'Created user: {user.username}')
        else:
            user = User.objects.get(username='test@example.com')
            self.stdout.write(f'Using existing user: {user.username}')
        
        # Create sample items
        items_data = [
            'Hex Bolt M8x40',
            'Hex Bolt M10x50',
            'Hex Nut M8',
            'Hex Nut M10',
            'Washer M8',
            'Washer M10',
            'Socket Head Cap Screw M6x30',
            'Socket Head Cap Screw M8x40'
        ]
        
        items = []
        for item_name in items_data:
            item, created = Item.objects.get_or_create(
                company=company,
                item_name=item_name,
                defaults={'item_name': item_name}
            )
            items.append(item)
            if created:
                self.stdout.write(f'Created item: {item.item_name}')
        
        # Create sample customers
        customers_data = [
            'ABC Manufacturing Ltd',
            'XYZ Industries Pvt Ltd',
            'Tech Solutions Inc',
            'Precision Engineering Co',
            'Industrial Components Ltd',
            'FastCorp Manufacturing',
            'Global Parts Supply',
            'Metro Hardware Solutions'
        ]
        
        customers = []
        for customer_name in customers_data:
            customer, created = Customer.objects.get_or_create(
                company=company,
                customer_name=customer_name,
                defaults={'customer_name': customer_name}
            )
            customers.append(customer)
            if created:
                self.stdout.write(f'Created customer: {customer.customer_name}')
        
        # Generate historical sales data
        self.stdout.write(f'Generating {months} months of historical sales data...')
        
        # Clear existing historical sales for this company
        HistoricalSales.objects.filter(company=company).delete()
        
        sales_records = []
        start_date = date.today() - timedelta(days=months * 30)
        
        # Base rates for items (price per unit)
        item_rates = {
            'Hex Bolt M8x40': Decimal('2.50'),
            'Hex Bolt M10x50': Decimal('3.75'),
            'Hex Nut M8': Decimal('1.20'),
            'Hex Nut M10': Decimal('1.80'),
            'Washer M8': Decimal('0.50'),
            'Washer M10': Decimal('0.75'),
            'Socket Head Cap Screw M6x30': Decimal('5.25'),
            'Socket Head Cap Screw M8x40': Decimal('7.50')
        }
        
        # Generate random sales for each month
        for month_offset in range(months):
            current_month = start_date + timedelta(days=month_offset * 30)
            
            # Generate 15-25 sales records per month
            num_records = random.randint(15, 25)
            
            for _ in range(num_records):
                # Random date within the month
                day_offset = random.randint(0, 29)
                sale_date = current_month + timedelta(days=day_offset)
                
                # Ensure date doesn't exceed today
                if sale_date > date.today():
                    sale_date = date.today()
                
                # Random item and customer
                item = random.choice(items)
                customer = random.choice(customers)
                
                # Generate realistic quantities based on item type
                if 'Bolt' in item.item_name or 'Screw' in item.item_name:
                    qty = Decimal(random.randint(100, 2000))
                elif 'Nut' in item.item_name or 'Washer' in item.item_name:
                    qty = Decimal(random.randint(200, 3000))
                else:
                    qty = Decimal(random.randint(50, 1500))
                
                # Get base rate and add some variation
                base_rate = item_rates.get(item.item_name, Decimal('1.00'))
                rate_variation = Decimal(random.uniform(0.8, 1.2))
                rate = base_rate * rate_variation
                rate = rate.quantize(Decimal('0.01'))
                
                total_value = qty * rate
                
                # Generate invoice number
                inv_no = f'INV-{random.randint(1000, 9999)}'
                
                sales_record = HistoricalSales(
                    company=company,
                    item=item,
                    customer=customer,
                    date=sale_date,
                    inv_no=inv_no,
                    qty=qty,
                    unit='pcs',
                    rate=rate,
                    total_value=total_value
                )
                
                sales_records.append(sales_record)
        
        # Bulk create sales records
        HistoricalSales.objects.bulk_create(sales_records, batch_size=100)
        
        self.stdout.write(
            self.style.SUCCESS(
                f'Successfully created {len(sales_records)} historical sales records'
            )
        )
        
        # Print summary
        self.stdout.write(self.style.SUCCESS('Database seeding completed!'))
        self.stdout.write(f'Company: {company.name}')
        self.stdout.write(f'User: {user.username} (password: password)')
        self.stdout.write(f'Items: {len(items)}')
        self.stdout.write(f'Customers: {len(customers)}')
        self.stdout.write(f'Historical Sales Records: {len(sales_records)}')
        
        # Calculate and display some statistics
        total_sales_value = sum(record.total_value for record in sales_records)
        self.stdout.write(f'Total Sales Value: ₹{total_sales_value:,.2f}')
        
        # Show login instructions
        self.stdout.write(self.style.WARNING('Login Credentials:'))
        self.stdout.write(f'Username: test@example.com')
        self.stdout.write(f'Password: password')
