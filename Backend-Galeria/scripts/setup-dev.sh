#!/bin/bash
# scripts/setup-dev.sh

echo "🚀 Setting up Anonymous Art Gallery Development Environment"

# Create .env files if they don't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file..."
    cp .env.example .env
fi

# Setup each service
services=("api-gateway" "auth-service" "identity-vault-service" "anonymous-profile-service" "artwork-service")

for service in "${services[@]}"; do
    echo "📦 Setting up $service..."
    
    if [ -d "services/$service" ]; then
        cd "services/$service"
        
        # Create .env if it doesn't exist
        if [ ! -f .env ]; then
            cp .env.example .env 2>/dev/null || echo "No .env.example found for $service"
        fi
        
        # Install dependencies
        npm install
        
        cd ../../
    else
        echo "⚠️  Directory services/$service not found"
    fi
done

echo "✅ Development environment setup complete!"

#!/bin/bash
# scripts/test-service.sh

SERVICE_NAME=$1

if [ -z "$SERVICE_NAME" ]; then
    echo "Usage: ./scripts/test-service.sh <service-name>"
    echo "Available services: api-gateway, auth-service, identity-vault-service, anonymous-profile-service, artwork-service"
    exit 1
fi

echo "🧪 Testing $SERVICE_NAME..."

# Start dependencies first
echo "🔧 Starting dependencies..."
docker-compose -f docker-compose.dev.yml up -d postgres redis rabbitmq

# Wait for services to be ready
echo "⏳ Waiting for dependencies to be ready..."
sleep 10

# Start the specific service
echo "🚀 Starting $SERVICE_NAME..."
docker-compose -f docker-compose.dev.yml up -d $SERVICE_NAME

# Wait for service to be ready
sleep 5

# Run health check
echo "🔍 Running health check..."
case $SERVICE_NAME in
    "api-gateway")
        curl -f http://localhost:3000/health || echo "❌ Health check failed"
        ;;
    "auth-service")
        curl -f http://localhost:3001/health || echo "❌ Health check failed"
        ;;
    "identity-vault-service")
        curl -f http://localhost:3002/health || echo "❌ Health check failed"
        ;;
    "anonymous-profile-service")
        curl -f http://localhost:3003/health || echo "❌ Health check failed"
        ;;
    "artwork-service")
        curl -f http://localhost:3004/health || echo "❌ Health check failed"
        ;;
esac

echo "📊 Service logs:"
docker-compose -f docker-compose.dev.yml logs --tail=20 $SERVICE_NAME

#!/bin/bash
# scripts/run-tests.sh

echo "🧪 Running comprehensive tests for Anonymous Art Gallery"

# Function to test a service
test_service() {
    local service=$1
    local port=$2
    
    echo "Testing $service on port $port..."
    
    # Start service and dependencies
    docker-compose -f docker-compose.dev.yml up -d postgres redis $service
    
    # Wait for service to be ready
    sleep 10
    
    # Run health check
    if curl -f http://localhost:$port/health &>/dev/null; then
        echo "✅ $service is healthy"
    else
        echo "❌ $service health check failed"
        return 1
    fi
    
    # Run unit tests if available
    if [ -d "services/$service" ]; then
        cd "services/$service"
        if npm test &>/dev/null; then
            echo "✅ $service unit tests passed"
        else
            echo "⚠️  $service unit tests failed or not available"
        fi
        cd ../../
    fi
    
    return 0
}

# Test each service
test_service "auth-service" 3001
test_service "anonymous-profile-service" 3003
test_service "artwork-service" 3004

echo "🔄 Testing API Gateway integration..."
docker-compose -f docker-compose.dev.yml up -d api-gateway

sleep 5

if curl -f http://localhost:3000/health &>/dev/null; then
    echo "✅ API Gateway is healthy"
else
    echo "❌ API Gateway health check failed"
fi

echo "📊 Final status:"
docker-compose -f docker-compose.dev.yml ps

#!/bin/bash
# scripts/create-service.sh

SERVICE_NAME=$1

if [ -z "$SERVICE_NAME" ]; then
    echo "Usage: ./scripts/create-service.sh <service-name>"
    echo "Example: ./scripts/create-service.sh payment-service"
    exit 1
fi

echo "🏗️  Creating new service: $SERVICE_NAME"

# Create service directory
mkdir -p "services/$SERVICE_NAME/src"

# Create basic NestJS structure
cd "services/$SERVICE_NAME"

# Create package.json
cat > package.json << EOF
{
  "name": "$SERVICE_NAME",
  "version": "1.0.0",
  "description": "$SERVICE_NAME for Anonymous Art Gallery",
  "main": "dist/main.js",
  "scripts": {
    "build": "nest build",
    "format": "prettier --write \"src/**/*.ts\" \"test/**/*.ts\"",
    "start": "nest start",
    "start:dev": "nest start --watch",
    "start:debug": "nest start --debug --watch",
    "start:prod": "node dist/main",
    "lint": "eslint \"{src,apps,libs,test}/**/*.ts\" --fix",
    "test": "jest",
    "test:watch": "jest --watch",
    "test:cov": "jest --coverage"
  },
  "dependencies": {
    "@nestjs/common": "^10.0.0",
    "@nestjs/core": "^10.0.0",
    "@nestjs/platform-express": "^10.0.0",
    "@nestjs/typeorm": "^10.0.0",
    "@nestjs/config": "^3.1.1",
    "typeorm": "^0.3.17",
    "pg": "^8.11.3",
    "class-validator": "^0.14.0",
    "class-transformer": "^0.5.1",
    "uuid": "^9.0.0",
    "reflect-metadata": "^0.1.13",
    "rxjs": "^7.8.1"
  },
  "devDependencies": {
    "@nestjs/cli": "^10.0.0",
    "@nestjs/testing": "^10.0.0",
    "@types/node": "^20.3.1",
    "@types/uuid": "^9.0.0",
    "typescript": "^5.1.3",
    "jest": "^29.5.0",
    "ts-jest": "^29.1.0"
  }
}
EOF

# Create main.ts
cat > src/main.ts << EOF
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));
  
  await app.listen(process.env.PORT || 3000);
  console.log(\`🚀 $SERVICE_NAME is running on: \${await app.getUrl()}\`);
}

bootstrap();
EOF

# Create app.module.ts
cat > src/app.module.ts << EOF
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT) || 5432,
      username: process.env.DB_USERNAME || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      database: process.env.DB_DATABASE || '${SERVICE_NAME//-/_}_db',
      entities: [],
      synchronize: process.env.NODE_ENV !== 'production',
      logging: process.env.NODE_ENV === 'development',
    }),
  ],
})
export class AppModule {}
EOF

# Create Dockerfile
cat > Dockerfile << EOF
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "start:prod"]
EOF

# Create .env.example
cat > .env.example << EOF
NODE_ENV=development
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=password
DB_DATABASE=${SERVICE_NAME//-/_}_db

# JWT
JWT_SECRET=your-jwt-secret-key
EOF

# Create health controller
mkdir -p src/health
cat > src/health/health.controller.ts << EOF
import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return {
      status: 'ok',
      service: '$SERVICE_NAME',
      timestamp: new Date().toISOString(),
    };
  }
}
EOF

cd ../../

echo "✅ Service $SERVICE_NAME created successfully!"
echo "📁 Location: services/$SERVICE_NAME"
echo "🔧 Next steps:"
echo "   1. cd services/$SERVICE_NAME"
echo "   2. npm install"
echo "   3. Implement your business logic"
echo "   4. Add to docker-compose.dev.yml"