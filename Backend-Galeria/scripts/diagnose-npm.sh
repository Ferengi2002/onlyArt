#!/bin/bash
# scripts/diagnose-npm.sh

echo "🔍 Diagnosticando problema con npm install..."

# Verificar Node.js y npm
echo "📦 Versiones instaladas:"
echo "   Node.js: $(node --version)"
echo "   npm: $(npm --version)"
echo "   Directorio actual: $(pwd)"

echo ""
echo "🔍 Verificando permisos y estructura..."

# Verificar si estamos en el directorio correcto
if [ -f "package.json" ]; then
    echo "✅ package.json encontrado en directorio actual"
    echo "📄 Contenido del package.json:"
    head -20 package.json
else
    echo "❌ package.json NO encontrado en directorio actual"
    echo "📁 Archivos en directorio actual:"
    ls -la
    exit 1
fi

echo ""
echo "🔍 Verificando permisos de escritura..."
if [ -w "." ]; then
    echo "✅ Permisos de escritura OK en directorio actual"
else
    echo "❌ Sin permisos de escritura en directorio actual"
    echo "💡 Solución: sudo chown -R $(whoami) ."
fi

echo ""
echo "🔍 Verificando cache de npm..."
npm cache verify

echo ""
echo "🔍 Verificando configuración de npm..."
echo "   Registry: $(npm config get registry)"
echo "   Cache: $(npm config get cache)"
echo "   Prefix: $(npm config get prefix)"

echo ""
echo "🧹 Limpiando y probando instalación..."

# Limpiar cache
echo "🗑️ Limpiando cache npm..."
npm cache clean --force

# Eliminar node_modules y package-lock.json si existen
if [ -d "node_modules" ]; then
    echo "🗑️ Eliminando node_modules existente..."
    rm -rf node_modules
fi

if [ -f "package-lock.json" ]; then
    echo "🗑️ Eliminando package-lock.json existente..."
    rm -f package-lock.json
fi

echo ""
echo "📦 Intentando npm install con verbose..."
npm install --verbose

echo ""
echo "🔍 Verificando resultado..."
if [ -d "node_modules" ]; then
    echo "✅ node_modules creado exitosamente!"
    echo "📊 Packages instalados: $(ls node_modules | wc -l | xargs)"
    echo "📁 Algunos packages instalados:"
    ls node_modules | head -10
else
    echo "❌ node_modules NO se creó"
    echo "🚨 Esto indica un problema serio"
fi

if [ -f "package-lock.json" ]; then
    echo "✅ package-lock.json creado"
else
    echo "❌ package-lock.json NO se creó"
fi