FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Install system dependencies (build tools + BLAS/LAPACK needed for pmdarima/numpy)
RUN apt-get update && apt-get install -y \
    gcc \
    gfortran \
    build-essential \
    libopenblas-dev \
    liblapack-dev \
    postgresql-client \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first (better caching)
COPY requirements.txt .

# Upgrade pip and install dependencies inside global env (not ~/.local)
RUN pip install --no-cache-dir --upgrade pip setuptools wheel \
 && pip install --no-cache-dir -r requirements.txt \
 && pip install --no-cache-dir gunicorn

# Copy application code
COPY . .

# Create directories for static and media files
RUN mkdir -p staticfiles media/uploads

# Collect static files (for production)
RUN python manage.py collectstatic --noinput --settings=salesforecast.settings || true

# Create non-root user for runtime security
RUN adduser --disabled-password --gecos '' appuser && chown -R appuser:appuser /app
USER appuser

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:8000/api/health/ || exit 1

# Default command (can be overridden in docker-compose)
CMD ["gunicorn", "salesforecast.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3"]
