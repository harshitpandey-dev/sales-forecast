# Sales Forecasting Platform

A comprehensive sales forecasting platform with AI-powered predictions, built with Django REST Framework and React TypeScript.

## 🚀 Features

### Backend (Django REST Framework)

- **Multi-tenant Architecture**: Company-based data isolation
- **JWT Authentication**: Secure token-based authentication
- **Excel Processing**: Upload and parse sales data from Excel files
- **S3 File Storage**: Optional AWS S3 integration for scalable file storage
- **AI Forecasting**: Linear regression-based sales forecasting using scikit-learn
- **RESTful API**: Paginated REST API with 100 records per page
- **Audit Logging**: Complete upload and error tracking
- **Performance Optimized**: Database indexes for optimal query performance

### Frontend (React TypeScript + Mantine UI)

- **Modern Dashboard**: Interactive analytics with time filtering (3M/6M/12M)
- **Responsive Design**: Works seamlessly on desktop and mobile
- **Real-time Statistics**: Live data visualization with charts
- **File Upload Interface**: Drag-and-drop Excel file uploads with progress tracking
- **Forecast Management**: Generate, view, and edit AI predictions
- **Professional UI**: Clean interface using Mantine component library

### Key Capabilities

- **Time-based Analytics**: Filter dashboard data by 3, 6, or 12 months
- **Top Items & Customers**: Dynamic ranking based on sales performance
- **Sales Trend Analysis**: Visual charts showing sales patterns over time
- **Error Handling**: Comprehensive error logging and user feedback
- **Data Validation**: Robust validation for uploaded sales data

## 🏗️ Architecture

```
sales-forecast-platform/
├── backend/                 # Django REST API
│   ├── api/                # Main application with models, views, services
│   ├── salesforecast/      # Django project settings
│   ├── requirements.txt    # Python dependencies
│   └── Dockerfile         # Backend container configuration
├── frontend/               # React TypeScript application
│   ├── src/               # Source code with components, pages, services
│   ├── public/            # Static assets and PWA configuration
│   ├── package.json       # Node.js dependencies
│   └── Dockerfile         # Frontend container configuration
├── compose.yaml           # Docker Compose orchestration
├── .env.example          # Environment variables template
├── DEPLOYMENT.md         # Detailed deployment guide
└── README.md             # This file
```

## 🚀 Quick Start

### Prerequisites

- Docker and Docker Compose
- PostgreSQL database (local or hosted)
- Linux VM (for production) or local development environment

### 1. Database Setup

#### For Development

```sql
-- Connect to PostgreSQL as superuser
sudo -u postgres psql

-- Create database and user
CREATE DATABASE sales_forecast_db;
CREATE USER sales_forecast_user WITH PASSWORD 'dev_password123';
GRANT ALL PRIVILEGES ON DATABASE sales_forecast_db TO sales_forecast_user;
ALTER USER sales_forecast_user CREATEDB;
\q
```

#### For Production

```bash
# Using command line (requires postgres password)
createdb -U postgres sales_forecast_db

# Or use the automated deployment script
./deploy.sh  # Will prompt for database setup
```

### 2. Development Setup

```bash
# Clone repository
git clone <your-repo-url>
cd sales-forecast-platform

# Copy environment file
cp .env.example .env

# Update database credentials in .env
DB_NAME=sales_forecast_db
DB_USER=postgres
DB_PASSWORD=your_password
DB_HOST=localhost  # or host.docker.internal for Docker

# Start services
docker-compose up --build
```

### 3. Production Deployment

```bash
# Automated deployment on Linux VM
chmod +x deploy.sh
./deploy.sh
```

The deployment script will:

- Install required packages (only if missing)
- Create database automatically
- Build and deploy with Docker + nginx
- Set up systemd services for auto-start

### 4. Initialize Database

Once deployed, initialize the database:

```bash
# Run migrations
docker-compose exec backend python manage.py migrate

# Create superuser (optional)
docker-compose exec backend python manage.py createsuperuser

# Seed database with sample data
docker-compose exec backend python manage.py seed_db
```

### 5. Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:8000/api/
- **Django Admin**: http://localhost:8000/admin/

### 6. S3 File Storage Configuration (Optional)

For scalable file storage, configure AWS S3 integration:

```bash
# Add to your .env file
USE_S3=true
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_STORAGE_BUCKET_NAME=your_bucket_name
AWS_S3_REGION_NAME=us-east-1
```

**Benefits of S3 Integration:**

- Unlimited file storage capacity
- 99.999999999% durability
- Multi-instance file accessibility
- Cost-effective pay-as-you-use pricing

### Default Login Credentials

After running the seed command:

- **Username**: test@example.com
- **Password**: password

### Backend Development

```bash
# Access backend container
docker-compose exec backend bash

# Run Django commands
python manage.py migrate
python manage.py collectstatic
python manage.py test
```

### Frontend Development

```bash
# Access frontend container
docker-compose exec frontend sh

# Install new dependencies
npm install <package-name>

# Run tests
npm test
```

## Technology Stack

### Backend

- **Django 4.2** - Web framework
- **Django REST Framework** - API framework
- **PostgreSQL** - Database
- **pandas** - Data processing
- **scikit-learn** - Machine learning
- **openpyxl** - Excel processing

### Frontend

- **React 18** - UI library
- **Mantine 7** - Component library
- **React Router** - Routing
- **Recharts** - Charts and graphs
- **Axios** - HTTP client
- **Zustand** - State management

### Infrastructure

- **Docker** - Containerization
- **Docker Compose** - Multi-container orchestration

## Project Status

This is a complete production-ready implementation with all core features:

✅ **Backend**: Django REST API with Docker deployment  
✅ **Frontend**: React TypeScript with Mantine UI  
✅ **Infrastructure**: Docker + nginx production setup  
✅ **Database**: PostgreSQL with automated setup  
✅ **Deployment**: Automated scripts for Linux VMs

### Completed Features

#### Backend

- Multi-tenant database models
- JWT authentication system
- Excel file processing service
- Linear regression forecasting engine
- Complete REST API with pagination
- Health check endpoints
- Database seeding management command

#### Frontend

- Complete dashboard with time-based filtering (3M/6M/12M)
- Authentication system (Login, Register)
- File upload interface with progress tracking
- Forecasting management and editing
- Data history viewer with pagination
- Responsive design with Mantine UI

#### Infrastructure

- Docker containerization with gunicorn
- nginx reverse proxy configuration
- Automated deployment scripts
- SSL-ready configuration
- Systemd service integration
- Database backup and monitoring tools

## 📚 Documentation

- **[DEPLOYMENT.md](DEPLOYMENT.md)** - Complete deployment guide with Docker + nginx setup

The platform is production-ready and can be deployed immediately on any Linux VM!
