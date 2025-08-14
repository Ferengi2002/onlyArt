echo "🛑 Stopping development services..."

# Crear directorio para PIDs si no existe
mkdir -p .dev-pids logs

# Función para parar un servicio
stop_service() {
    local service_name=$1
    local pid_file=".dev-pids/${service_name}.pid"
    
    if [ -f "$pid_file" ]; then
        local pid=$(cat "$pid_file")
        if kill -0 "$pid" 2>/dev/null; then
            echo "🛑 Stopping $service_name (PID: $pid)..."
            kill "$pid"
            rm "$pid_file"
        else
            echo "⚠️  $service_name was not running"
            rm -f "$pid_file"
        fi
    else
        echo "⚠️  No PID file for $service_name"
    fi
}

# Parar servicios en orden inverso
stop_service "gateway"
stop_service "artwork" 
stop_service "profile"
stop_service "auth"

# Parar servicios por puerto (backup)
echo "🔍 Checking for remaining processes..."
for port in 3000 3001 3003 3004; do
    pid=$(lsof -ti:$port 2>/dev/null)
    if [ -n "$pid" ]; then
        echo "🛑 Killing process on port $port (PID: $pid)"
        kill $pid 2>/dev/null
    fi
done

# Limpiar logs antiguos
if [ "$1" = "--clean" ]; then
    echo "🧹 Cleaning logs..."
    rm -f logs/*.log
fi

echo "✅ All services stopped!"
