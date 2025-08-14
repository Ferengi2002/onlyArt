#!/bin/bash
# scripts/fix-package-locks.sh

echo "🔧 Solucionando package-lock.json para todos los servicios..."

# Servicios a procesar
services=("auth-service" "identity-vault-service" "api-gateway")

for service in "${services[@]}"; do
    if [ -d "services/$service" ]; then
        echo "📦 Procesando $service..."
        cd "services/$service"
        
        # Verificar si package.json existe
        if [ -f "package.json" ]; then
            # Limpiar node_modules si existe
            rm -rf node_modules
            
            # Generar package-lock.json
            npm install
            
            echo "✅ $service: package-lock.json generado"
        else
            echo "❌ $service: package.json no encontrado"
        fi
        
        cd ../../
    else
        echo "⚠️  $service: directorio no encontrado"
    fi
done

echo "🎉 Todos los package-lock.json han sido generados!"

# Verificar que se generaron correctamente
echo ""
echo "📋 Verificación:"
for service in "${services[@]}"; do
    if [ -f "services/$service/package-lock.json" ]; then
        echo "✅ services/$service/package-lock.json - OK"
    else
        echo "❌ services/$service/package-lock.json - MISSING"
    fi
done