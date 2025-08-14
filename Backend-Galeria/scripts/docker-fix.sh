#!/bin/bash
# scripts/docker-fix.sh

echo "🔧 Solucionando problemas de Docker..."

# 1. Verificar versión de Docker
echo "📋 Versión de Docker:"
docker --version
docker-compose --version

# 2. Verificar estado de Docker
echo "🔍 Estado del Docker daemon:"
docker info

# 3. Limpiar Docker (cuidado: esto elimina contenedores parados)
echo "🧹 Limpiando Docker..."
docker system prune -f

# 4. Verificar conectividad de red
echo "🌐 Verificando conectividad..."
ping -c 3 hub.docker.com

# 5. Intentar descargar imágenes manualmente
echo "📥 Descargando imágenes manualmente..."
docker pull postgres:15-alpine
docker pull redis:7-alpine
docker pull rabbitmq:3-management-alpine
docker pull minio/minio

# 6. Verificar que las imágenes se descargaron
echo "📋 Imágenes disponibles:"
docker images

echo "✅ Diagnóstico completado!"

#!/bin/bash
# scripts/start-infrastructure.sh

echo "🚀 Iniciando infraestructura básica..."

# Crear directorio para SQL si no existe
mkdir -p infrastructure/sql

# Crear archivo de inicialización de DB si no existe
if [ ! -f infrastructure/sql/init.sql ]; then
    cat > infrastructure/sql/init.sql << 'EOF'
-- Create databases for each service
CREATE DATABASE auth_db;
CREATE DATABASE identity_vault_db;
CREATE DATABASE profile_db;
CREATE DATABASE artwork_db;
CREATE DATABASE transaction_db;
CREATE DATABASE payment_db;
CREATE DATABASE notification_db;
CREATE DATABASE analytics_db;
CREATE DATABASE audit_db;

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE auth_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE identity_vault_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE profile_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE artwork_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE transaction_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE payment_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE notification_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE analytics_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE audit_db TO postgres;
EOF
    echo "✅ Archivo SQL de inicialización creado"
fi

# Intentar iniciar solo la infraestructura básica
echo "🔄 Iniciando PostgreSQL..."
docker compose -f docker-compose.dev.yml up -d postgres

echo "⏳ Esperando que PostgreSQL esté listo..."
sleep 10

# Verificar que PostgreSQL está corriendo
if docker compose -f docker-compose.dev.yml ps postgres | grep -q "Up"; then
    echo "✅ PostgreSQL está corriendo"
else
    echo "❌ PostgreSQL falló al iniciar"
    docker compose -f docker-compose.dev.yml logs postgres
    exit 1
fi

echo "🔄 Iniciando Redis..."
docker compose -f docker-compose.dev.yml up -d redis

echo "⏳ Esperando que Redis esté listo..."
sleep 5

# Verificar que Redis está corriendo
if docker compose -f docker-compose.dev.yml ps redis | grep -q "Up"; then
    echo "✅ Redis está corriendo"
else
    echo "❌ Redis falló al iniciar"
    docker compose -f docker-compose.dev.yml logs redis
    exit 1
fi

echo "🔄 Iniciando RabbitMQ..."
docker compose -f docker-compose.dev.yml up -d rabbitmq

echo "⏳ Esperando que RabbitMQ esté listo..."
sleep 10

echo "🔄 Iniciando MinIO..."
docker compose -f docker-compose.dev.yml up -d minio

echo "📊 Estado de todos los servicios:"
docker compose -f docker-compose.dev.yml ps

echo "🔍 URLs de servicios:"
echo "PostgreSQL: localhost:5432 (user: postgres, pass: postgres123)"
echo "Redis: localhost:6379"
echo "RabbitMQ: localhost:15672 (user: admin, pass: admin123)"
echo "MinIO: localhost:9001 (user: minioadmin, pass: minioadmin)"

echo "✅ Infraestructura iniciada correctamente!"

#!/bin/bash
# scripts/test-connections.sh

echo "🧪 Probando conexiones a la infraestructura..."

# Test PostgreSQL
echo "📊 Probando PostgreSQL..."
if docker exec -it $(docker compose -f docker-compose.dev.yml ps -q postgres) pg_isready -U postgres; then
    echo "✅ PostgreSQL: Conexión exitosa"
else
    echo "❌ PostgreSQL: Error de conexión"
fi

# Test Redis
echo "📊 Probando Redis..."
if docker exec -it $(docker compose -f docker-compose.dev.yml ps -q redis) redis-cli ping | grep -q "PONG"; then
    echo "✅ Redis: Conexión exitosa"
else
    echo "❌ Redis: Error de conexión"
fi

# Test RabbitMQ
echo "📊 Probando RabbitMQ..."
if curl -f http://localhost:15672 >/dev/null 2>&1; then
    echo "✅ RabbitMQ: Interfaz web accesible"
else
    echo "❌ RabbitMQ: Interfaz web no accesible"
fi

# Test MinIO
echo "📊 Probando MinIO..."
if curl -f http://localhost:9001 >/dev/null 2>&1; then
    echo "✅ MinIO: Interfaz web accesible"
else
    echo "❌ MinIO: Interfaz web no accesible"
fi

echo "🏁 Pruebas de conexión completadas!"

#!/bin/bash
# scripts/reset-docker.sh

echo "🔄 Reiniciando completamente Docker..."

# Parar todos los contenedores
docker compose -f docker-compose.dev.yml down

# Eliminar volúmenes (CUIDADO: esto borra todos los datos)
read -p "¿Quieres eliminar todos los volúmenes? (y/N): " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    docker compose -f docker-compose.dev.yml down -v
    echo "🗑️ Volúmenes eliminados"
fi

# Limpiar sistema Docker
docker system prune -f

# Reiniciar Docker daemon (solo en Linux)
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    sudo systemctl restart docker
    echo "🔄 Docker daemon reiniciado"
fi

echo "✅ Reset completado!"