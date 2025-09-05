# Sales Forecast Platform - Deployment Guide

## Overview

This guide covers the deployment process for the Sales Forecast Platform using Docker backend and nginx frontend on a Linux VM with existing infrastructure.

## Prerequisites

- Linux VM with existing projects (Ubuntu 20.04+ recommended)
- PostgreSQL installed and running
- Basic packages: curl, git (others will be installed automatically if needed)

## 🚀 Quick Start (Recommended)

### Automated Deployment

For the fastest setup on any Linux VM:

```bash
# Clone your repository
git clone <your-repo-url>
cd sales-forecast-platform

# Make deploy script executable
chmod +x deploy.sh

# Run automated deployment
./deploy.sh
```

The deployment script will:

- Check and install only missing packages (Docker, nginx, etc.)
- Create PostgreSQL database automatically
- Build frontend and backend
- Configure nginx with your domain
- Set up systemd services for auto-start
- Initialize database and create admin user

## Architecture

- **Frontend**: React app served by nginx (port 80/443)
- **Backend**: Django in Docker container with gunicorn (port 8000)
- **Database**: PostgreSQL (local or external)
- **Reverse Proxy**: nginx handles routing and static files

```
Internet → nginx (80/443) → React Frontend (Static)
              ↓
          API Proxy → Docker Backend (8000) → Django + Gunicorn
                            ↓
                      PostgreSQL Database
```

## Database Setup

### Automatic (via deploy.sh)

The deployment script will:

- Prompt for PostgreSQL password
- Create database `sales_forecast_db`
- Configure environment variables automatically

### Manual Database Creation

```bash
# Connect as postgres user
sudo -u postgres psql

# Create database and user
CREATE DATABASE sales_forecast_db;
CREATE USER sales_forecast_user WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE sales_forecast_db TO sales_forecast_user;
ALTER USER sales_forecast_user CREATEDB;
\q

# Or using command line
createdb -U postgres sales_forecast_db
```

### Alternative: Using existing PostgreSQL setup

```bash
# If you have existing PostgreSQL with credentials
export PGPASSWORD=your_postgres_password
createdb -h localhost -U postgres sales_forecast_db

# Verify database creation
psql -h localhost -U postgres -l | grep sales_forecast_db
```

Update the following variables for production:

```bash
DEBUG=0
SECRET_KEY=your-production-secret-key-minimum-50-characters
ALLOWED_HOSTS=your-domain.com,www.your-domain.com
DB_PASSWORD=secure-database-password
CORS_ALLOWED_ORIGINS=https://your-domain.com,https://www.your-domain.com
```

### 2. Database Setup

## Manual Deployment

### 1. Environment Configuration

Create production environment file:

```bash
cp .env.production.example .env.production
```

Update the following variables for production:

```bash
DEBUG=0
SECRET_KEY=your-production-secret-key-minimum-50-characters
ALLOWED_HOSTS=your-domain.com,www.your-domain.com
DB_PASSWORD=secure-database-password
CORS_ALLOWED_ORIGINS=https://your-domain.com,https://www.your-domain.com
```

### 2. Backend Deployment (Docker)

```bash
# Build and start backend with Docker
docker-compose -f compose.production.yaml build
docker-compose -f compose.production.yaml up -d

# Run database migrations
docker-compose -f compose.production.yaml exec backend python manage.py migrate

# Collect static files
docker-compose -f compose.production.yaml exec backend python manage.py collectstatic --noinput
```

### 3. Frontend Deployment (nginx)

```bash
# Build frontend
cd frontend
npm install
npm run build

# Copy nginx configuration
sudo cp nginx.conf /etc/nginx/sites-available/sales-forecast
sudo ln -s /etc/nginx/sites-available/sales-forecast /etc/nginx/sites-enabled/

# Update paths in nginx config if needed
sudo nano /etc/nginx/sites-available/sales-forecast

# Test and restart nginx
sudo nginx -t
sudo systemctl restart nginx
```

### 4. Frontend Deployment (nginx)

```bash
# Build frontend
cd frontend
npm install
npm run build

# Copy nginx configuration
sudo cp nginx.conf /etc/nginx/sites-available/sales-forecast
sudo ln -s /etc/nginx/sites-available/sales-forecast /etc/nginx/sites-enabled/

# Update paths in nginx config if needed
sudo nano /etc/nginx/sites-available/sales-forecast

# Test and restart nginx
sudo nginx -t
sudo systemctl restart nginx
```

## Create Initial Admin User

After deployment, create an initial admin user to access the platform:

```bash
# Create admin user with default settings
docker-compose -f compose.production.yaml exec backend python manage.py seed_db

# Or customize the admin user details
docker-compose -f compose.production.yaml exec backend python manage.py seed_db --company "Your Company Name" --username "admin@yourcompany.com" --password "secure_password" --first-name "Admin" --last-name "User"
```

This command creates:

- An initial company
- An admin user with superuser privileges
- Login credentials for accessing the platform

⚠️ **Important**: Change the password after first login for security!

## Key Files

| File                      | Purpose                        |
| ------------------------- | ------------------------------ |
| `compose.production.yaml` | Docker setup for backend       |
| `nginx.conf`              | nginx configuration            |
| `.env.production.example` | Environment variables template |
| `deploy.sh`               | Automated deployment script    |

## Management Commands

```bash
# Backend logs
docker-compose -f compose.production.yaml logs -f

# Restart backend
sudo systemctl restart sales-forecast

# Restart nginx
sudo systemctl restart nginx

# Update frontend
cd frontend && npm run build && sudo systemctl restart nginx

# Database migration
docker-compose -f compose.production.yaml exec backend python manage.py migrate

# Create admin user
docker-compose -f compose.production.yaml exec backend python manage.py seed_db
```

## nginx Configuration Features

The included `nginx.conf` provides:

- Frontend static file serving
- API proxy to Docker backend
- Static/media file serving
- Gzip compression
- Security headers
- Health check endpoint
- SSL-ready configuration

## Docker Backend Features

- **Gunicorn WSGI server** for production performance
- **Health checks** for monitoring
- **Non-root user** for security
- **Volume mounts** for persistent data
- **Auto-restart** policies

## Security Checklist

- [ ] Update SECRET_KEY in `.env.production`
- [ ] Set DEBUG=0 in production
- [ ] Configure proper ALLOWED_HOSTS
- [ ] Set up SSL certificate
- [ ] Change default admin password
- [ ] Configure firewall (ports 80, 443, 22)
- [ ] Regular security updates

## SSL Configuration (Recommended)

Install SSL certificate using Let's Encrypt:

```bash
# Install certbot
sudo apt install certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d your-domain.com -d www.your-domain.com

# Auto-renewal (already set up by certbot)
sudo crontab -l | grep certbot
```

## Troubleshooting

1. **Backend not starting**: Check logs with `docker-compose -f compose.production.yaml logs`
2. **nginx errors**: Check config with `sudo nginx -t`
3. **Database connection**: Verify credentials in `.env.production`
4. **Frontend not loading**: Check if build was successful and nginx is serving files
5. **API calls failing**: Verify CORS settings and proxy configuration
6. **Permission issues**: Ensure proper file ownership: `sudo chown -R $USER:$USER /var/www/sales-forecast`

## Advanced Configuration

### Custom Domain Setup

1. Update `nginx.conf` with your domain name
2. Update `.env.production` ALLOWED_HOSTS and CORS_ALLOWED_ORIGINS
3. Set up DNS A records pointing to your server IP
4. Configure SSL certificates for HTTPS

### Database Backup

```bash
# Create database backup
docker-compose -f compose.production.yaml exec -T backend pg_dump -h localhost -U postgres sales_forecast_db > backup.sql

# Restore database backup
docker-compose -f compose.production.yaml exec -T backend psql -h localhost -U postgres sales_forecast_db < backup.sql
```

### Monitoring Setup

```bash
# View real-time logs
docker-compose -f compose.production.yaml logs -f backend

# Monitor system resources
htop
df -h
docker stats
```

This completes the Docker + nginx deployment setup for the Sales Forecast Platform!
python manage.py migrate
python manage.py collectstatic --noinput
gunicorn salesforecast.wsgi:application --bind 0.0.0.0:8000

````

#### Frontend Deployment

```bash
cd frontend
npm install
npm run build
# Serve the build folder with nginx or similar web server
```

### Option 3: Production with Nginx

1. Build frontend: `npm run build`
2. Configure nginx to serve static files and proxy API requests
3. Use gunicorn for Django backend
4. Set up SSL certificates for HTTPS

## Create Initial Admin User

After migration, create an initial admin user to access the platform:

```bash
# Create admin user with default settings
python manage.py seed_db

# Or customize the admin user details
python manage.py seed_db --company "Your Company Name" --username "admin@yourcompany.com" --password "secure_password" --first-name "Admin" --last-name "User"
```

This command creates:

- An initial company
- An admin user with superuser privileges
- Login credentials for accessing the platform

⚠️ **Important**: Change the password after first login for security!

## Key Features Included

- ✅ User authentication with JWT
- ✅ Company-based data isolation
- ✅ Excel file upload and processing
- ✅ Historical sales data management
- ✅ AI-powered sales forecasting
- ✅ Interactive dashboard with time filtering (3M/6M/12M)
- ✅ Responsive React frontend with Mantine UI
- ✅ RESTful API with pagination
- ✅ Audit logging for uploads and errors

## Security Considerations

1. **Change default SECRET_KEY** in production
2. **Set DEBUG=False** in production
3. **Configure ALLOWED_HOSTS** properly
4. **Use HTTPS** in production
5. **Secure database credentials**
6. **Regular security updates**

## Performance Optimizations

1. Database indexes are included for optimal query performance
2. API pagination (100 records per page) to handle large datasets
3. Efficient data aggregation for dashboard statistics
4. Optimized React components with proper state management

## Monitoring and Maintenance

1. Set up logging for Django application
2. Monitor database performance
3. Regular backups of database
4. Update dependencies regularly
5. Monitor disk space for uploaded files

## Troubleshooting

### Common Issues

1. **Migration Errors**: Ensure database is accessible and empty for initial deployment
2. **CORS Issues**: Update CORS_ALLOWED_ORIGINS in settings.py for production domain
3. **Static Files**: Run collectstatic for production deployments
4. **Database Connection**: Verify database credentials and network connectivity

### Support

- Check Django logs for backend issues
- Check browser console for frontend issues
- Verify environment variables are properly set
- Ensure all services are running and accessible

## File Structure

```
sales-forecast-platform/
├── backend/                 # Django REST API
│   ├── api/                # Main application
│   ├── salesforecast/      # Django project settings
│   ├── requirements.txt    # Python dependencies
│   └── Dockerfile         # Backend container config
├── frontend/               # React TypeScript app
│   ├── src/               # Source code
│   ├── public/            # Static assets
│   ├── package.json       # Node.js dependencies
│   └── Dockerfile         # Frontend container config
├── compose.yaml           # Docker Compose configuration
├── .env.example          # Environment variables template
└── README.md             # Project documentation
```

This deployment guide ensures a smooth production deployment of the Sales Forecast Platform.
````
