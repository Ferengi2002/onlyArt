#!/bin/bash

echo "🎨 Starting Anonymous Art Gallery Platform with nginx"
echo "====================================================="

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

# ← NUEVO: Verificar configuración de nginx
if [ ! -f "nginx/nginx.conf" ]; then
    echo "❌ Missing nginx/nginx.conf file!"
    echo "Please create the nginx configuration files."
    echo "Run: mkdir -p nginx && create the config files"
    exit 1
fi

if [ ! -f "nginx/default.conf" ]; then
    echo "❌ Missing nginx/default.conf file!"
    echo "Please create the nginx site configuration."
    exit 1
fi

# Iniciar servicios
echo "🚀 Starting all services with nginx..."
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

# ← CAMBIO: Verificar nginx (puerto 80) en lugar de API Gateway directo
if curl -s http://localhost/health > /dev/null 2>&1; then
    echo "✅ nginx: Running"
else
    echo "❌ nginx: Not ready"
fi

# ← NUEVO: Verificar API Gateway a través de nginx
if curl -s http://localhost/api/v1/health > /dev/null 2>&1; then
    echo "✅ API through nginx: Running"
else
    echo "❌ API through nginx: Not ready"
fi

# ← OPCIONAL: Verificar API Gateway directo (para debugging)
if curl -s http://localhost:3000/api/v1/health > /dev/null 2>&1; then
    echo "✅ API Gateway (direct): Running"
else
    echo "⚠️  API Gateway (direct): Not ready (this is OK if nginx is working)"
fi

# ← NUEVO: Verificar que nginx está sirviendo imágenes
if curl -I http://localhost/images/ > /dev/null 2>&1; then
    echo "✅ nginx static files: Ready"
else
    echo "⚠️  nginx static files: Not configured (OK if no images uploaded yet)"
fi

echo ""
echo "🌐 Platform URLs (UPDATED):"
echo "============================"
echo "🌟 Main Entry Point:    http://localhost"
echo "🔌 Main API:            http://localhost/api/v1"
echo "🏥 Health Check:        http://localhost/health"
echo "🖼️  Images:             http://localhost/images/"
echo "💾 Database Admin:      http://localhost:8080"
echo ""
echo "🔧 Development URLs:"
echo "===================="
echo "🔌 API Gateway (direct): http://localhost:3000/api/v1"
echo "🎨 Artwork Service:     http://localhost:3004"
echo "🔐 Auth Service:        http://localhost:3001"
echo ""
echo "🧪 Quick Tests:"
echo "==============="
echo "curl http://localhost/health"
echo "curl http://localhost/api/v1/health"
echo "curl http://localhost/api/v1/artworks/public"
echo ""

# ← NUEVO: Mostrar logs de nginx si hay errores
if ! curl -s http://localhost/health > /dev/null 2>&1; then
    echo "🔍 nginx logs (last 10 lines):"
    docker compose logs nginx --tail=10
    echo ""
fi

# ← NUEVO: Mostrar estado de contenedores
echo "📊 Container Status:"
echo "==================="
docker compose ps

echo ""
echo "✅ Platform started with nginx! Services may take a few more seconds to be fully ready."

# ← NUEVO: Instrucciones adicionales
echo ""
echo "📋 Next Steps:"
echo "=============="
echo "1. Test the API: curl http://localhost/api/v1/artworks/public"
echo "2. Upload an artwork to test image serving"
echo "3. Check nginx logs: docker compose logs nginx"
echo "4. For development, you can still use: http://localhost:3000/api/v1"