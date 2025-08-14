echo "⚡ Starting FAST development environment..."

# Solo infraestructura
echo "🔄 Starting only infrastructure (PostgreSQL + Redis)..."
docker compose -f docker-compose.dev-fast.yml up -d postgres redis adminer

echo "⏳ Waiting for database..."
sleep 10

# Verificar que PostgreSQL está listo
until docker compose -f docker-compose.dev-fast.yml exec postgres pg_isready -U postgres; do
  echo "Waiting for PostgreSQL..."
  sleep 2
done

echo "✅ Infrastructure ready!"
echo ""
echo "🚀 Now start your services manually:"
echo "=================================="
echo "Terminal 1: cd services/auth-service && npm run start:dev"
echo "Terminal 2: cd services/artwork-service && npm run start:dev"
echo "Terminal 3: cd services/anonymous-profile-service && npm run start:dev"
echo "Terminal 4: cd services/api-gateway && npm run start:dev"
echo ""
echo "🔗 URLs:"
echo "PostgreSQL: localhost:5432"
echo "Redis: localhost:6379"
echo "Adminer: http://localhost:8080"
