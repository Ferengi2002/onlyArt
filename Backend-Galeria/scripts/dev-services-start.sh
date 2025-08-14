echo "🚀 Starting all services in development mode..."

# Verificar que la infraestructura está corriendo
if ! docker compose -f docker-compose.dev-fast.yml exec postgres pg_isready -U postgres > /dev/null 2>&1; then
    echo "❌ PostgreSQL not running. Start infrastructure first:"
    echo "   ./scripts/dev-fast-start.sh"
    exit 1
fi

# Variables de entorno comunes
export NODE_ENV=development
export DB_HOST=localhost
export DB_PORT=5432
export DB_USERNAME=postgres
export DB_PASSWORD=gallery_password_2024
export REDIS_HOST=localhost
export REDIS_PORT=6379
export JWT_SECRET=super-secret-jwt-key-for-anonymous-gallery-2024

# Crear directorios para artwork-service
mkdir -p services/artwork-service/uploads/temp
mkdir -p services/artwork-service/processed/artworks

echo "Starting services..."

# Función para verificar que un puerto está libre
check_port() {
    if lsof -ti:$1 > /dev/null; then
        echo "⚠️  Port $1 is already in use"
        return 1
    fi
    return 0
}

# Verificar puertos
check_port 3001 && echo "✅ Port 3001 (auth-service) is free"
check_port 3003 && echo "✅ Port 3003 (profile-service) is free"  
check_port 3004 && echo "✅ Port 3004 (artwork-service) is free"
check_port 3000 && echo "✅ Port 3000 (api-gateway) is free"

echo ""
echo "🔄 Starting services in background..."

# Auth Service
cd services/auth-service
export PORT=3001
export DB_DATABASE=auth_db
npm run start:dev > ../../logs/auth-service.log 2>&1 &
AUTH_PID=$!
echo "📝 Auth Service started (PID: $AUTH_PID)"
cd ../../

# Profile Service  
cd services/anonymous-profile-service
export PORT=3003
export DB_DATABASE=profile_db
npm run start:dev > ../../logs/profile-service.log 2>&1 &
PROFILE_PID=$!
echo "👤 Profile Service started (PID: $PROFILE_PID)"
cd ../../

# Artwork Service
cd services/artwork-service
export PORT=3004
export DB_DATABASE=artwork_db
export UPLOAD_DIR=./uploads/artworks
export PROCESSED_DIR=./processed/artworks
export PUBLIC_BASE_URL=http://localhost:3000  # Sin nginx por ahora
export NGINX_ENABLED=false
npm run start:dev > ../../logs/artwork-service.log 2>&1 &
ARTWORK_PID=$!
echo "🎨 Artwork Service started (PID: $ARTWORK_PID)"
cd ../../

# Esperar un momento para que los servicios se inicien
echo "⏳ Waiting for services to initialize..."
sleep 15

# API Gateway
cd services/api-gateway
export PORT=3000
export AUTH_SERVICE_URL=http://localhost:3001
export PROFILE_SERVICE_URL=http://localhost:3003
export ARTWORK_SERVICE_URL=http://localhost:3004
export TRANSACTION_SERVICE_URL=http://localhost:3005
export PAYMENT_SERVICE_URL=http://localhost:3006
npm run start:dev > ../../logs/api-gateway.log 2>&1 &
GATEWAY_PID=$!
echo "🌐 API Gateway started (PID: $GATEWAY_PID)"
cd ../../

# Guardar PIDs para poder parar los servicios después
echo "$AUTH_PID" > .dev-pids/auth.pid
echo "$PROFILE_PID" > .dev-pids/profile.pid
echo "$ARTWORK_PID" > .dev-pids/artwork.pid
echo "$GATEWAY_PID" > .dev-pids/gateway.pid

echo ""
echo "✅ All services started!"
echo ""
echo "🔗 Service URLs:"
echo "================"
echo "🔐 Auth Service:     http://localhost:3001/health"
echo "👤 Profile Service:  http://localhost:3003/health"
echo "🎨 Artwork Service:  http://localhost:3004/health"
echo "🌐 API Gateway:      http://localhost:3000/api/v1/health"
echo ""
echo "📋 Logs:"
echo "========"
echo "tail -f logs/auth-service.log"
echo "tail -f logs/artwork-service.log"
echo "tail -f logs/api-gateway.log"
echo ""
echo "🛑 To stop services: ./scripts/dev-services-stop.sh"
