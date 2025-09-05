#!/bin/bash

# Sales Forecast Platform - Linux VM Deployment Script
# This script deploys the backend using Docker and frontend using nginx
# Designed for VMs with existing projects and infrastructure

set -e  # Exit on any error

echo "🚀 Starting Sales Forecast Platform deployment..."

# Configuration
APP_DIR="/var/www/sales-forecast"
NGINX_SITES_AVAILABLE="/etc/nginx/sites-available"
NGINX_SITES_ENABLED="/etc/nginx/sites-enabled"
SERVICE_NAME="sales-forecast"

# Database configuration (update these values)
DB_NAME="sales_forecast_db"
DB_USER="postgres"
DB_HOST="localhost"
DB_PORT="5432"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

# Check if running as root
if [[ $EUID -eq 0 ]]; then
   print_error "This script should not be run as root. Please run as a regular user with sudo privileges."
   exit 1
fi

# Function to check if service is running
check_service() {
    if systemctl is-active --quiet $1; then
        print_status "$1 is already running"
        return 0
    else
        print_warning "$1 is not running"
        return 1
    fi
}

# Function to check if package is installed
check_package() {
    if dpkg -l | grep -q "^ii  $1 "; then
        print_status "$1 is already installed"
        return 0
    else
        print_warning "$1 is not installed"
        return 1
    fi
}

print_info "Checking existing infrastructure..."

# Check for existing packages (only install if needed)
PACKAGES_TO_INSTALL=()

if ! check_package "docker.io"; then
    PACKAGES_TO_INSTALL+=("docker.io")
fi

if ! check_package "docker-compose"; then
    PACKAGES_TO_INSTALL+=("docker-compose")
fi

if ! check_package "nginx"; then
    PACKAGES_TO_INSTALL+=("nginx")
fi

if ! check_package "postgresql-client"; then
    PACKAGES_TO_INSTALL+=("postgresql-client")
fi

if ! check_package "curl"; then
    PACKAGES_TO_INSTALL+=("curl")
fi

# Install only missing packages
if [ ${#PACKAGES_TO_INSTALL[@]} -gt 0 ]; then
    print_status "Installing missing packages: ${PACKAGES_TO_INSTALL[*]}"
    sudo apt update
    sudo apt install -y "${PACKAGES_TO_INSTALL[@]}"
else
    print_status "All required packages are already installed"
fi

# Check if user is in docker group
if groups $USER | grep -q '\bdocker\b'; then
    print_status "User is already in docker group"
else
    print_status "Adding user to docker group..."
    sudo usermod -aG docker $USER
    print_warning "Please log out and log back in for docker group membership to take effect"
fi

# Start services if not running
if ! check_service "docker"; then
    print_status "Starting Docker service..."
    sudo systemctl start docker
    sudo systemctl enable docker
fi

if ! check_service "nginx"; then
    print_status "Starting nginx service..."
    sudo systemctl start nginx
    sudo systemctl enable nginx
fi

# Create application directory
print_status "Setting up application directory..."
if [ -d "$APP_DIR" ]; then
    print_warning "Application directory already exists. Backing up..."
    sudo mv $APP_DIR $APP_DIR.backup.$(date +%Y%m%d_%H%M%S)
fi
sudo mkdir -p $APP_DIR
sudo chown $USER:$USER $APP_DIR

# Copy application files (assuming they're in current directory)
print_status "Copying application files..."
if [ -f "compose.production.yaml" ]; then
    cp -r . $APP_DIR/
    print_status "Application files copied to $APP_DIR"
else
    print_warning "Application files not found in current directory"
    print_warning "Please ensure you're running this script from the project root directory"
    print_warning "Or manually copy the project files to $APP_DIR"
    exit 1
fi

# Database Setup
print_info "Setting up database..."
print_warning "Please ensure PostgreSQL is installed and running on your system"
print_warning "Database setup requires postgres user privileges"

read -p "Enter PostgreSQL superuser password (usually for 'postgres' user): " -s POSTGRES_PASSWORD
echo

# Check if database exists and create if needed
print_status "Checking/Creating database: $DB_NAME"
export PGPASSWORD=$POSTGRES_PASSWORD

if psql -h $DB_HOST -p $DB_PORT -U $DB_USER -lqt | cut -d \| -f 1 | grep -qw $DB_NAME; then
    print_warning "Database '$DB_NAME' already exists"
    read -p "Do you want to continue with existing database? (y/N): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_error "Deployment cancelled by user"
        exit 1
    fi
else
    print_status "Creating database: $DB_NAME"
    createdb -h $DB_HOST -p $DB_PORT -U $DB_USER $DB_NAME
    print_status "Database '$DB_NAME' created successfully"
fi

# Create production environment file
print_status "Setting up environment configuration..."
if [ ! -f "$APP_DIR/.env.production" ]; then
    if [ -f "$APP_DIR/.env.production.example" ]; then
        cp $APP_DIR/.env.production.example $APP_DIR/.env.production
        
        # Update database password in env file
        sed -i "s/your_secure_production_password/$POSTGRES_PASSWORD/g" $APP_DIR/.env.production
        sed -i "s/sales_forecast_db/$DB_NAME/g" $APP_DIR/.env.production
        
        print_status "Created .env.production with database configuration"
        print_warning "Please update .env.production with your actual values:"
        print_warning "  - Secret key (generate a secure 50+ character key)"
        print_warning "  - Domain names (replace 'your-domain.com')"
        print_warning "  - CORS origins for frontend"
    else
        print_error ".env.production.example not found. Please create .env.production manually."
        exit 1
    fi
else
    print_status "Using existing .env.production file"
fi

# Clean up password variable
unset PGPASSWORD

# Check if Node.js is installed
if ! command -v npm &> /dev/null; then
    print_warning "Node.js/npm not found. Installing..."
    curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
    sudo apt-get install -y nodejs
fi

# Build frontend
print_status "Building frontend..."
cd $APP_DIR/frontend
if [ -d "node_modules" ]; then
    print_status "node_modules exists, running npm ci for faster install"
    npm ci
else
    npm install
fi
npm run build
print_status "Frontend built successfully"

# Set up nginx configuration
print_status "Setting up nginx configuration..."

# Check if site already exists
if [ -f "$NGINX_SITES_AVAILABLE/$SERVICE_NAME" ]; then
    print_warning "nginx site configuration already exists. Backing up..."
    sudo cp $NGINX_SITES_AVAILABLE/$SERVICE_NAME $NGINX_SITES_AVAILABLE/$SERVICE_NAME.backup.$(date +%Y%m%d_%H%M%S)
fi

sudo cp $APP_DIR/nginx.conf $NGINX_SITES_AVAILABLE/$SERVICE_NAME

# Update nginx config with actual paths
sudo sed -i "s|/var/www/sales-forecast|$APP_DIR|g" $NGINX_SITES_AVAILABLE/$SERVICE_NAME

# Ask for domain name
read -p "Enter your domain name (or press Enter for localhost): " DOMAIN_NAME
if [ ! -z "$DOMAIN_NAME" ]; then
    sudo sed -i "s|your-domain.com|$DOMAIN_NAME|g" $NGINX_SITES_AVAILABLE/$SERVICE_NAME
    print_status "Updated nginx configuration with domain: $DOMAIN_NAME"
fi

# Enable nginx site
if [ -f "$NGINX_SITES_ENABLED/$SERVICE_NAME" ]; then
    print_warning "nginx site already enabled. Removing old symlink..."
    sudo rm $NGINX_SITES_ENABLED/$SERVICE_NAME
fi
sudo ln -s $NGINX_SITES_AVAILABLE/$SERVICE_NAME $NGINX_SITES_ENABLED/$SERVICE_NAME

# Ask about removing default site
if [ -f "$NGINX_SITES_ENABLED/default" ]; then
    read -p "Remove nginx default site? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        sudo rm $NGINX_SITES_ENABLED/default
        print_status "Default nginx site removed"
    fi
fi

# Test nginx configuration
print_status "Testing nginx configuration..."
if sudo nginx -t; then
    print_status "nginx configuration is valid"
else
    print_error "nginx configuration test failed. Please check the configuration."
    exit 1
fi

# Stop existing container if running
if docker-compose -f $APP_DIR/compose.production.yaml ps | grep -q "Up"; then
    print_warning "Existing containers found. Stopping..."
    docker-compose -f $APP_DIR/compose.production.yaml down
fi

# Build and start backend with Docker
print_status "Building and starting backend with Docker..."
cd $APP_DIR
docker-compose -f compose.production.yaml build
docker-compose -f compose.production.yaml up -d

# Wait for backend to be ready
print_status "Waiting for backend to be ready..."
sleep 10

# Run database migrations
print_status "Running database migrations..."
docker-compose -f compose.production.yaml exec backend python manage.py migrate

# Collect static files
print_status "Collecting static files..."
docker-compose -f compose.production.yaml exec backend python manage.py collectstatic --noinput

# Create admin user (optional)
print_status "Creating admin user..."
docker-compose -f compose.production.yaml exec backend python manage.py seed_db

# Restart nginx
print_status "Restarting nginx..."
sudo systemctl restart nginx
sudo systemctl enable nginx

# Create systemd service for auto-start
print_status "Creating systemd service for auto-start..."
cat << EOF | sudo tee /etc/systemd/system/$SERVICE_NAME.service
[Unit]
Description=Sales Forecast Platform
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=$APP_DIR
ExecStart=/usr/bin/docker-compose -f compose.production.yaml up -d
ExecStop=/usr/bin/docker-compose -f compose.production.yaml down
TimeoutStartSec=0

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl enable $SERVICE_NAME.service

# Show status
print_status "Checking service status..."
docker-compose -f compose.production.yaml ps
sudo systemctl status nginx --no-pager

# Final instructions
echo ""
echo "🎉 Deployment completed successfully!"
echo ""
echo "📋 Next steps:"
echo "1. Update your DNS to point to this server's IP address"
echo "2. Edit $APP_DIR/.env.production with your actual configuration"
echo "3. Update nginx configuration at $NGINX_SITES_AVAILABLE/$SERVICE_NAME with your domain"
echo "4. Restart services: sudo systemctl restart $SERVICE_NAME nginx"
echo "5. Set up SSL certificate (recommended): sudo certbot --nginx"
echo ""
echo "🔗 Access your application:"
echo "   Frontend: http://your-domain.com"
echo "   Backend API: http://your-domain.com/api/"
echo "   Admin: http://your-domain.com/admin/"
echo ""
echo "🔐 Default admin credentials (change after first login):"
echo "   Username: admin@company.com"
echo "   Password: admin123"
echo ""
echo "📊 Useful commands:"
echo "   View logs: docker-compose -f $APP_DIR/compose.production.yaml logs"
echo "   Restart backend: sudo systemctl restart $SERVICE_NAME"
echo "   Restart nginx: sudo systemctl restart nginx"
