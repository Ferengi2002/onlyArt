#!/bin/bash
# scripts/test-all-services.sh

echo "🧪 Probando todos los servicios de Anonymous Art Gallery"

# Función para esperar que un servicio esté listo
wait_for_service() {
    local service_name=$1
    local port=$2
    local max_attempts=30
    local attempt=1

    echo "⏳ Esperando que $service_name esté listo en puerto $port..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -s http://localhost:$port/health > /dev/null 2>&1; then
            echo "✅ $service_name está listo!"
            return 0
        fi
        
        echo "   Intento $attempt/$max_attempts..."
        sleep 2
        ((attempt++))
    done
    
    echo "❌ $service_name no respondió después de $max_attempts intentos"
    return 1
}

# Función para probar un endpoint
test_endpoint() {
    local name=$1
    local method=$2
    local url=$3
    local data=$4
    local expected_status=$5
    
    echo "🔍 Probando: $name"
    
    if [ -n "$data" ]; then
        response=$(curl -s -w "%{http_code}" -X $method "$url" \
            -H "Content-Type: application/json" \
            -d "$data")
    else
        response=$(curl -s -w "%{http_code}" -X $method "$url")
    fi
    
    status_code="${response: -3}"
    body="${response%???}"
    
    if [ "$status_code" = "$expected_status" ]; then
        echo "   ✅ $name - Status: $status_code"
        if [ -n "$body" ] && [ "$body" != "null" ]; then
            echo "   📄 Response: ${body:0:100}..."
        fi
    else
        echo "   ❌ $name - Expected: $expected_status, Got: $status_code"
        echo "   📄 Response: $body"
    fi
    echo ""
}

# Iniciar infraestructura
echo "🚀 Iniciando infraestructura..."
docker compose -f docker-compose.dev.yml up -d postgres redis

# Esperar que la infraestructura esté lista
echo "⏳ Esperando que PostgreSQL esté listo..."
sleep 10

# Verificar PostgreSQL
if docker compose -f docker-compose.dev.yml exec postgres pg_isready -U postgres > /dev/null 2>&1; then
    echo "✅ PostgreSQL está listo"
else
    echo "❌ PostgreSQL no está respondiendo"
    exit 1
fi

# Verificar Redis
if docker compose -f docker-compose.dev.yml exec redis redis-cli ping > /dev/null 2>&1; then
    echo "✅ Redis está listo"
else
    echo "❌ Redis no está respondiendo"
    exit 1
fi

echo ""
echo "📊 Estado inicial de la infraestructura:"
docker compose -f docker-compose.dev.yml ps
echo ""

# Probar Auth Service
echo "🔐 === PROBANDO AUTH SERVICE ==="
docker compose -f docker-compose.dev.yml up -d auth-service

if wait_for_service "auth-service" 3001; then
    # Test health endpoint
    test_endpoint "Health Check" "GET" "http://localhost:3001/health" "" "200"
    
    # Test user registration
    test_endpoint "User Registration" "POST" "http://localhost:3001/auth/register" \
        '{"email":"test@example.com","password":"Test123!@#","username":"testuser123"}' "201"
    
    # Test user login
    test_endpoint "User Login" "POST" "http://localhost:3001/auth/login" \
        '{"email":"test@example.com","password":"Test123!@#"}' "200"
    
    # Test invalid login
    test_endpoint "Invalid Login" "POST" "http://localhost:3001/auth/login" \
        '{"email":"test@example.com","password":"wrongpassword"}' "401"
else
    echo "❌ Auth Service no se pudo iniciar"
fi

echo ""

# Probar Identity Vault Service
echo "🗄️ === PROBANDO IDENTITY VAULT SERVICE ==="
docker compose -f docker-compose.dev.yml up -d identity-vault-service

if wait_for_service "identity-vault-service" 3002; then
    # Test health endpoint
    test_endpoint "Health Check" "GET" "http://localhost:3002/health" "" "200"
    
    # Test create identity (requires internal token)
    test_endpoint "Create Identity (without token)" "POST" "http://localhost:3002/identity" \
        '{"userReference":"test-user-123","email":"vault@example.com"}' "401"
    
    echo "   ℹ️  Identity Vault requiere token interno (correcto comportamiento de seguridad)"
else
    echo "❌ Identity Vault Service no se pudo iniciar"
fi

echo ""

# Probar API Gateway
echo "🌐 === PROBANDO API GATEWAY ==="
docker compose -f docker-compose.dev.yml up -d api-gateway

if wait_for_service "api-gateway" 3000; then
    # Test health endpoint
    test_endpoint "Health Check" "GET" "http://localhost:3000/health" "" "200"
    
    echo "   ℹ️  API Gateway está funcionando como proxy"
else
    echo "❌ API Gateway no se pudo iniciar"
fi

echo ""
echo "📊 === RESUMEN FINAL ==="
echo "🔍 Estado de todos los servicios:"
docker compose -f docker-compose.dev.yml ps

echo ""
echo "🌐 URLs de los servicios:"
echo "   🔐 Auth Service:         http://localhost:3001"
echo "   🗄️  Identity Vault:      http://localhost:3002"  
echo "   🌐 API Gateway:         http://localhost:3000"
echo "   🗃️  PostgreSQL:         localhost:5432"
echo "   🔴 Redis:              localhost:6379"

echo ""
echo "📋 Para seguir probando manualmente:"
echo "   curl http://localhost:3001/health"
echo "   curl http://localhost:3002/health"
echo "   curl http://localhost:3000/health"

echo ""
echo "🧪 Testing completado!"