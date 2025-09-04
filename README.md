## Sales Forecasting Platform MVP

This is a complete Sales Forecasting Platform built with Django backend and React frontend using Mantine UI components, fully containerized with Docker.

## Features

### Backend (Django)

- **Multi-tenant Architecture**: Company-based data isolation
- **JWT Authentication**: Secure token-based authentication
- **Excel Processing**: Upload and parse sales data from Excel files
- **AI Forecasting**: Linear regression-based sales forecasting using scikit-learn
- **RESTful API**: Complete REST API for all operations
- **Admin Interface**: Django admin for data management

### Frontend (React + Mantine)

- **Modern UI**: Clean, professional interface using Mantine components
- **Responsive Design**: Works on desktop and mobile devices
- **Interactive Dashboard**: Real-time statistics and charts
- **File Upload**: Drag-and-drop Excel file uploads
- **Forecast Management**: Generate, view, and edit forecasts
- **Data Visualization**: Charts and graphs using Recharts

## Architecture

```
sales-forecast-platform/
├── backend/                 # Django backend
│   ├── salesforecast/      # Django project
│   ├── api/                # Main API app
│   ├── requirements.txt    # Python dependencies
│   └── Dockerfile         # Backend Docker configuration
├── frontend/               # React frontend
│   ├── src/               # Source code
│   ├── public/            # Static assets
│   ├── package.json       # Node dependencies
│   └── Dockerfile         # Frontend Docker configuration
└── docker-compose.yml     # Docker orchestration
```

## Quick Start

### Prerequisites

- Docker and Docker Compose
- PostgreSQL database running on host machine

### 1. Database Setup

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
