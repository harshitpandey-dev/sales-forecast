# Sales Forecast Platform - Deployment Guide

## Overview

This guide covers the deployment process for the Sales Forecast Platform, which consists of a Django REST API backend and React TypeScript frontend.

## Prerequisites

- Docker and Docker Compose
- PostgreSQL database (local or hosted)
- Node.js 18+ (for local development)
- Python 3.11+ (for local development)

## Pre-Deployment Checklist

### 1. Environment Configuration

1. Copy `.env.example` to `.env`
2. Update the following variables for production:
   ```bash
   DEBUG=0
   SECRET_KEY=your-production-secret-key-minimum-50-characters
   ALLOWED_HOSTS=your-domain.com,www.your-domain.com
   DB_PASSWORD=secure-database-password
   REACT_APP_API_URL=https://your-api-domain.com/api
   ```

### 2. Database Setup

1. Ensure PostgreSQL is running and accessible
2. Create database: `CREATE DATABASE sales_forecast_db;`
3. Update database credentials in `.env`

### 3. Initial Migration

The codebase includes a consolidated initial migration that creates all necessary tables:

- Run: `python manage.py migrate` (this will apply `0001_initial.py`)

### 4. Static Files (Production)

```bash
cd backend
python manage.py collectstatic --noinput
```

## Deployment Options

### Option 1: Docker Compose (Recommended for Development/Testing)

```bash
# Build and start services
docker-compose up --build

# For production mode, update compose.yaml command to use gunicorn:
# command: gunicorn salesforecast.wsgi:application --bind 0.0.0.0:8000
```

### Option 2: Manual Deployment

#### Backend Deployment

```bash
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py collectstatic --noinput
gunicorn salesforecast.wsgi:application --bind 0.0.0.0:8000
```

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
