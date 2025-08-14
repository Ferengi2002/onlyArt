#!/bin/bash

echo "🎨 Starting Anonymous Art Gallery Platform (Minimal Setup)"
echo "=========================================================="

# Verificar Docker
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

# Crear directorio scripts si no existe
mkdir -p scripts

# Verificar que existe el archivo de inicialización de DB
if [ ! -f "scripts/init-databases.sql" ]; then
    echo "❌ Missing scripts/init-databases.sql file!"
    echo "This file is required to create the databases."
    echo "Please create it with the database initialization commands."
    exit 1
fi

# Iniciar servicios
echo "🚀 Starting all services..."
docker compose up --build -d

echo "⏳ Waiting for services to initialize (60 seconds)..."
sleep 60

# Verificación básica
echo "🔍 Quick service check..."

# Verificar PostgreSQL
if docker compose exec -T postgres pg_isready -U postgres > /dev/null 2>&1; then
    echo "✅ PostgreSQL: Running"
else
    echo "❌ PostgreSQL: Not ready"
fi

# Verificar API Gateway
if curl -s http://localhost:3000/api/v1/health > /dev/null 2>&1; then
    echo "✅ API Gateway: Running"
else
    echo "❌ API Gateway: Not ready"
fi

echo ""
echo "🌐 Platform URLs:"
echo "=================="
echo "🔌 Main API:        http://localhost:3000/api/v1"
echo "🏥 Health Check:    http://localhost:3000/api/v1/health"
echo "💾 Database Admin:  http://localhost:8080"
echo ""
echo "🧪 Quick Test:"
echo "==============="
echo "curl http://localhost:3000/api/v1/health"
echo ""
echo "✅ Platform started! Services may take a few more seconds to be fully ready."

