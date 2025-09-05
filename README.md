# Sales Forecasting Platform

A comprehensive sales forecasting platform with AI-powered predictions, built with Django REST Framework and React TypeScript.

## 🚀 Features

### Backend (Django REST Framework)

- **Multi-tenant Architecture**: Company-based data isolation
- **JWT Authentication**: Secure token-based authentication
- **Excel Processing**: Upload and parse sales data from Excel files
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

### 1. Environment Setup

Create a PostgreSQL database:

```sql
CREATE DATABASE sales_forecast_db;
CREATE USER postgres WITH PASSWORD 'password123';
GRANT ALL PRIVILEGES ON DATABASE sales_forecast_db TO postgres;
```

### 2. Environment Configuration

Update the database connection in `docker-compose.yml`:

```yaml
environment:
  - DB_NAME=sales_forecast_db
  - DB_USER=postgres
  - DB_PASSWORD=password123
  - DB_HOST=host.docker.internal
  - DB_PORT=5432
```

### 3. Start the Application

```bash
cd sales-forecast-platform
docker-compose up --build
```

### 4. Initialize Database

Once the containers are running, initialize the database:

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

### Default Login Credentials

After running the seed command:

- **Username**: test@example.com
- **Password**: password

## API Endpoints

### Authentication

- `POST /api/auth/register/` - User registration
- `POST /api/auth/login/` - User login
- `POST /api/auth/refresh/` - Token refresh
- `GET /api/auth/profile/` - Get user profile

### Data Management

- `GET /api/template/` - Download Excel template
- `POST /api/upload/` - Upload Excel file
- `GET /api/historical-sales/` - Get historical sales data

### Forecasting

- `POST /api/forecast/generate/` - Generate forecasts
- `GET /api/forecast/results/` - Get forecast results
- `PUT /api/forecast/results/{id}/` - Update forecast
- `GET /api/forecast/download/` - Download forecasts as CSV

### Master Data

- `GET /api/items/` - Get items list
- `GET /api/customers/` - Get customers list
- `GET /api/dashboard/stats/` - Get dashboard statistics

## Development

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

This is a complete MVP implementation with all core features:

✅ **Phase 0**: Docker containerization  
✅ **Phase 1**: Django backend with forecasting engine  
🚧 **Phase 2**: React frontend with Mantine UI (In Progress)

### Completed Backend Features

- Multi-tenant database models
- JWT authentication system
- Excel file processing service
- Linear regression forecasting engine
- Complete REST API
- Database seeding management command

### Frontend Components (To Be Completed)

- Layout components (AuthLayout, AppLayout)
- Authentication pages (Login, Register)
- Dashboard with statistics and charts
- File upload interface
- Forecasting management interface
- Data history viewer

The backend is fully functional and can be tested via API endpoints. The frontend framework is set up and ready for component development.
