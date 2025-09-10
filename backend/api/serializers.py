from rest_framework import serializers
from django.contrib.auth import authenticate
from .models import Company, User, Item, Customer, HistoricalSales, ItemForecast, CustomerForecast


class CompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = ['id', 'name', 'created_at']


class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    company_name = serializers.CharField(write_only=True, max_length=255)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'first_name', 'last_name', 'company_name']

    def create(self, validated_data):
        company_name = validated_data.pop('company_name')
        
        # Create or get company
        company, created = Company.objects.get_or_create(name=company_name)
        
        # Create user
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            company=company
        )
        
        return user


class UserLoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField()

    def validate(self, data):
        username = data.get('username')
        password = data.get('password')

        if username and password:
            user = authenticate(username=username, password=password)
            if not user:
                raise serializers.ValidationError('Invalid credentials')
            if not user.is_active:
                raise serializers.ValidationError('User account is disabled')
            data['user'] = user
            return data
        else:
            raise serializers.ValidationError('Must include username and password')


class UserSerializer(serializers.ModelSerializer):
    company = CompanySerializer(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'company']


class ItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = Item
        fields = ['id', 'item_name', 'item_units', 'created_at']


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ['id', 'customer_name', 'created_at']


class ItemCreateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Item
        fields = ['item_name', 'item_units']
    
    def create(self, validated_data):
        # Set default units if not provided
        if 'item_units' not in validated_data or not validated_data['item_units']:
            validated_data['item_units'] = {'bag': 1, 'pcs': 1, 'kg': 1}
        validated_data['company'] = self.context['request'].user.company
        return super().create(validated_data)


class CustomerCreateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ['customer_name']
    
    def create(self, validated_data):
        validated_data['company'] = self.context['request'].user.company
        return super().create(validated_data)


class HistoricalSalesSerializer(serializers.ModelSerializer):
    item = serializers.SerializerMethodField()
    customer = serializers.SerializerMethodField()

    class Meta:
        model = HistoricalSales
        fields = [
            'id', 'date', 'inv_no', 'item', 'customer', 
            'qty', 'unit', 'rate', 'total_value', 'created_at'
        ]

    def get_item(self, obj):
        return {
            'item_name': obj.item.item_name,
            'item_units': obj.item.item_units
        }

    def get_customer(self, obj):
        if obj.customer:
            return {
                'customer_name': obj.customer.customer_name
            }
        else:
            return {
                'customer_name': 'N/A'
            }

    def to_internal_value(self, data):
        """Override to handle nested customer and item data during updates"""
        # Let the parent handle the basic validation first
        internal_data = super().to_internal_value(data)
        
        # Handle customer nested data
        if 'customer' in data:
            customer_data = data['customer']
            if isinstance(customer_data, dict) and 'customer_name' in customer_data:
                internal_data['customer'] = customer_data
        
        # Handle item nested data  
        if 'item' in data:
            item_data = data['item']
            if isinstance(item_data, dict) and 'item_name' in item_data:
                internal_data['item'] = item_data
                
        return internal_data

    def update(self, instance, validated_data):
        # Handle nested customer update
        if 'customer' in validated_data:
            customer_data = validated_data.pop('customer')
            if isinstance(customer_data, dict) and 'customer_name' in customer_data:
                customer_name = customer_data['customer_name'].strip()
                if customer_name and customer_name.lower() not in ['', 'n/a', 'null', 'none']:
                    try:
                        customer = Customer.objects.get(
                            company=instance.company, 
                            customer_name=customer_name
                        )
                        validated_data['customer'] = customer
                    except Customer.DoesNotExist:
                        raise serializers.ValidationError(f"Customer '{customer_name}' not found")
                else:
                    # Set customer to None for N/A or empty values
                    validated_data['customer'] = None
        
        # Handle nested item update
        if 'item' in validated_data:
            item_data = validated_data.pop('item')
            if isinstance(item_data, dict) and 'item_name' in item_data:
                item_name = item_data['item_name']
                try:
                    item = Item.objects.get(
                        company=instance.company, 
                        item_name=item_name
                    )
                    validated_data['item'] = item
                except Item.DoesNotExist:
                    raise serializers.ValidationError(f"Item '{item_name}' not found")
        
        # Calculate total_value when updating
        if 'qty' in validated_data or 'rate' in validated_data:
            qty = validated_data.get('qty', instance.qty)
            rate = validated_data.get('rate', instance.rate)
            validated_data['total_value'] = qty * rate
        
        return super().update(instance, validated_data)


class HistoricalSalesCreateSerializer(serializers.Serializer):
    """Serializer for bulk creating historical sales data from Excel upload"""
    sales_data = serializers.ListField(
        child=serializers.DictField(),
        write_only=True
    )

    def create(self, validated_data):
        sales_data = validated_data['sales_data']
        company = self.context['request'].user.company
        created_records = []

        for record in sales_data:
            # Get or create item
            item, _ = Item.objects.get_or_create(
                company=company,
                item_name=record['item'],
                defaults={'item_name': record['item']}
            )

            # Get or create customer (handle null/empty customer names)
            customer = None
            customer_name = record.get('customer', '').strip()
            if customer_name and customer_name.lower() not in ['', 'n/a', 'null', 'none']:
                customer, _ = Customer.objects.get_or_create(
                    company=company,
                    customer_name=customer_name,
                    defaults={'customer_name': customer_name}
                )

            # Create historical sales record
            historical_sale = HistoricalSales.objects.create(
                company=company,
                item=item,
                customer=customer,
                date=record['date'],
                inv_no=record.get('inv_no', ''),
                qty=record['qty'],
                unit=record.get('unit', 'pcs'),
                rate=record['rate'],
                total_value=record['total_value']
            )
            created_records.append(historical_sale)

        return created_records


# ForecastResultSerializer removed - use ItemForecastSerializer and CustomerForecastSerializer instead


class ItemForecastSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source='item.item_name', read_only=True)
    final_quantity = serializers.SerializerMethodField()
    final_value = serializers.SerializerMethodField()
    edited_by_username = serializers.CharField(source='edited_by.username', read_only=True)

    class Meta:
        model = ItemForecast
        fields = [
            'id', 'item_name', 'forecast_month',
            'predicted_quantity', 'predicted_value',
            'edited_quantity', 'edited_value', 'final_quantity', 'final_value',
            'is_edited_by_user', 'edited_by_username',
            'generation_month', 'generation_batch_id', 'history_months_used',
            'rate_reference_date', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'predicted_quantity', 'predicted_value', 'generation_month',
            'generation_batch_id', 'history_months_used', 'rate_reference_date'
        ]
    
    def get_final_quantity(self, obj):
        return obj.final_quantity
    
    def get_final_value(self, obj):
        return obj.final_value

    def update(self, instance, validated_data):
        # Only allow updating edit fields
        allowed_fields = ['edited_quantity', 'edited_value']
        
        # Check if any editable fields are being updated
        has_edits = any(field in validated_data for field in allowed_fields)
        
        if has_edits:
            validated_data['is_edited_by_user'] = True
            validated_data['edited_by'] = self.context['request'].user
            
        return super().update(instance, validated_data)


class CustomerForecastSerializer(serializers.ModelSerializer):
    item_name = serializers.CharField(source='item.item_name', read_only=True)
    customer_name = serializers.SerializerMethodField()
    final_quantity = serializers.SerializerMethodField()
    final_value = serializers.SerializerMethodField()
    edited_by_username = serializers.CharField(source='edited_by.username', read_only=True)

    def get_customer_name(self, obj):
        return obj.customer.customer_name if obj.customer else 'N/A'

    class Meta:
        model = CustomerForecast
        fields = [
            'id', 'item_name', 'customer_name', 'forecast_month',
            'predicted_quantity', 'predicted_value',
            'edited_quantity', 'edited_value', 'final_quantity', 'final_value',
            'is_edited_by_user', 'edited_by_username',
            'generation_month', 'generation_batch_id', 'history_months_used',
            'rate_reference_date', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'predicted_quantity', 'predicted_value', 'generation_month',
            'generation_batch_id', 'history_months_used', 'rate_reference_date'
        ]
    
    def get_final_quantity(self, obj):
        return obj.final_quantity
    
    def get_final_value(self, obj):
        return obj.final_value

    def update(self, instance, validated_data):
        # Only allow updating edit fields
        allowed_fields = ['edited_quantity', 'edited_value']
        
        # Check if any editable fields are being updated
        has_edits = any(field in validated_data for field in allowed_fields)
        
        if has_edits:
            validated_data['is_edited_by_user'] = True
            validated_data['edited_by'] = self.context['request'].user
            
        return super().update(instance, validated_data)


class ForecastGenerationSerializer(serializers.Serializer):
    """Serializer for forecast generation request"""
    months_to_forecast = serializers.IntegerField(default=3, min_value=1, max_value=12)
    run_month = serializers.DateField(required=False, help_text="Optional: Month to use as generation month (YYYY-MM-DD)")

    def validate(self, data):
        # Ensure run_month is first day of month if provided
        if 'run_month' in data and data['run_month']:
            data['run_month'] = data['run_month'].replace(day=1)
        return data
