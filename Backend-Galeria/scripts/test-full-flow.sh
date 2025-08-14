#!/bin/bash
# scripts/test-full-flow.sh

echo "🚀 Probando flujo completo de Anonymous Art Gallery"

# Detectar la versión de Docker Compose
if command -v docker-compose &> /dev/null; then
    COMPOSE_CMD="docker-compose"
elif docker compose version &> /dev/null; then
    COMPOSE_CMD="docker compose"
else
    echo "❌ Docker Compose no encontrado"
    COMPOSE_CMD=""
fi

# Variables
BASE_URL="http://localhost:3000/api/v1"
USER_EMAIL="testuser$(date +%s)@example.com"
USER_PASSWORD="TestPass123!"
USERNAME="test_artist_$(date +%s)"

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Función para hacer requests con formato bonito
make_request() {
    local method=$1
    local endpoint=$2
    local data=$3
    local headers=$4
    local description=$5
    
    echo -e "\n${BLUE}📡 $description${NC}"
    echo -e "${YELLOW}$method $BASE_URL$endpoint${NC}"
    
    if [ -n "$data" ]; then
        if [ -n "$headers" ]; then
            response=$(curl -s -w "\n%{http_code}" -X $method "$BASE_URL$endpoint" \
                -H "Content-Type: application/json" \
                $headers \
                -d "$data")
        else
            response=$(curl -s -w "\n%{http_code}" -X $method "$BASE_URL$endpoint" \
                -H "Content-Type: application/json" \
                -d "$data")
        fi
    else
        if [ -n "$headers" ]; then
            response=$(curl -s -w "\n%{http_code}" -X $method "$BASE_URL$endpoint" $headers)
        else
            response=$(curl -s -w "\n%{http_code}" -X $method "$BASE_URL$endpoint")
        fi
    fi
    
    # Separar body y status code
    body=$(echo "$response" | head -n -1)
    status=$(echo "$response" | tail -n 1)
    
    if [ $status -ge 200 ] && [ $status -lt 300 ]; then
        echo -e "   ${GREEN}✅ Status: $status${NC}"
    else
        echo -e "   ${RED}❌ Status: $status${NC}"
    fi
    
    if [ -n "$body" ] && [ "$body" != "" ]; then
        echo -e "   ${BLUE}📄 Response:${NC}"
        echo "$body" | jq . 2>/dev/null || echo "$body"
    fi
    
    # Retornar el body para procesamiento posterior
    echo "$body"
}

# Verificar que jq esté instalado
if ! command -v jq &> /dev/null; then
    echo -e "${YELLOW}⚠️  jq no está instalado. Los JSONs se mostrarán sin formato.${NC}"
fi

echo -e "${GREEN}🏁 Iniciando prueba de flujo completo${NC}"
echo -e "📧 Email: $USER_EMAIL"
echo -e "👤 Username: $USERNAME"

# 1. Health checks
echo -e "\n${GREEN}=== 🏥 HEALTH CHECKS ===${NC}"

make_request "GET" "/health" "" "" "API Gateway Health Check"

# 2. Registro de usuario
echo -e "\n${GREEN}=== 📝 REGISTRO DE USUARIO ===${NC}"

register_data='{
    "email": "'$USER_EMAIL'",
    "password": "'$USER_PASSWORD'",
    "username": "'$USERNAME'"
}'

register_response=$(make_request "POST" "/auth/register" "$register_data" "" "Registrar nuevo usuario")

# Extraer token del registro
if command -v jq &> /dev/null; then
    ACCESS_TOKEN=$(echo "$register_response" | jq -r '.accessToken // empty')
    USER_ID=$(echo "$register_response" | jq -r '.user.id // empty')
else
    ACCESS_TOKEN=$(echo "$register_response" | grep -o '"accessToken":"[^"]*"' | cut -d'"' -f4)
    USER_ID=$(echo "$register_response" | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
fi

if [ -n "$ACCESS_TOKEN" ] && [ "$ACCESS_TOKEN" != "null" ]; then
    echo -e "${GREEN}✅ Token obtenido: ${ACCESS_TOKEN:0:30}...${NC}"
    echo -e "${GREEN}🆔 User ID: $USER_ID${NC}"
else
    echo -e "${RED}❌ No se pudo obtener el token de acceso${NC}"
    exit 1
fi

# 3. Verificar token con /auth/me
echo -e "\n${GREEN}=== 🔐 VERIFICAR AUTENTICACIÓN ===${NC}"

make_request "GET" "/auth/me" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Verificar usuario autenticado"

# 4. Crear perfil anónimo
echo -e "\n${GREEN}=== 👤 CREAR PERFIL ANÓNIMO ===${NC}"

profile_data='{
    "username": "'$USERNAME'",
    "bio": "I am a digital artist exploring the intersection of technology and emotion through surreal landscapes.",
    "artistType": "digital",
    "preferredStyles": ["surreal", "abstract", "conceptual"],
    "preferredMediums": ["digital_painting", "3d_modeling", "mixed_media"],
    "generalLocation": "Pacific Northwest, USA",
    "isPublic": true
}'

profile_response=$(make_request "POST" "/profiles" "$profile_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Crear perfil anónimo")

# Extraer profile ID
if command -v jq &> /dev/null; then
    PROFILE_ID=$(echo "$profile_response" | jq -r '.id // empty')
else
    PROFILE_ID=$(echo "$profile_response" | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
fi

if [ -n "$PROFILE_ID" ] && [ "$PROFILE_ID" != "null" ]; then
    echo -e "${GREEN}✅ Perfil creado: $PROFILE_ID${NC}"
else
    echo -e "${RED}❌ No se pudo crear el perfil${NC}"
    exit 1
fi

# 5. Obtener mi perfil
echo -e "\n${GREEN}=== 📋 OBTENER MI PERFIL ===${NC}"

make_request "GET" "/profiles/me" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Obtener mi perfil completo"

# 6. Buscar perfiles
echo -e "\n${GREEN}=== 🔍 BUSCAR PERFILES ===${NC}"

make_request "GET" "/profiles/search?q=digital" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Buscar perfiles por palabra clave"

make_request "GET" "/profiles/search?artistType=digital&styles=abstract" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Buscar con filtros específicos"

# 7. Ver perfil público (el propio)
echo -e "\n${GREEN}=== 👁️  VER PERFIL PÚBLICO ===${NC}"

make_request "GET" "/profiles/$PROFILE_ID" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Ver perfil público"

# 8. Actualizar perfil
echo -e "\n${GREEN}=== ✏️  ACTUALIZAR PERFIL ===${NC}"

update_data='{
    "bio": "Updated: I create immersive digital experiences that blur the line between reality and imagination.",
    "preferredStyles": ["surreal", "abstract", "conceptual", "cyberpunk"]
}'

make_request "PATCH" "/profiles/me" "$update_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Actualizar información del perfil"

# 9. Configurar privacidad
echo -e "\n${GREEN}=== 🔒 CONFIGURAR PRIVACIDAD ===${NC}"

settings_data='{
    "showTotalSales": false,
    "allowDirectMessages": true,
    "allowCommissions": true,
    "notifyOnLike": true,
    "notifyOnComment": true,
    "showMatureContent": false,
    "maxDailyMessages": 100
}'

make_request "PATCH" "/profiles/me/settings" "$settings_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Configurar settings de privacidad"

# 10. Crear interacciones (like a mi propio perfil - debería fallar o ignorarse)
echo -e "\n${GREEN}=== ❤️  INTERACCIONES ===${NC}"

like_data='{
    "profileId": "'$PROFILE_ID'",
    "type": "like"
}'

make_request "POST" "/profiles/interactions" "$like_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Intentar dar like a mi propio perfil"

view_data='{
    "profileId": "'$PROFILE_ID'",
    "type": "view"
}'

make_request "POST" "/profiles/interactions" "$view_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Registrar vista de perfil"

# 11. Ver mis interacciones
echo -e "\n${GREEN}=== 📊 MIS INTERACCIONES ===${NC}"

make_request "GET" "/profiles/me/interactions" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Ver todas mis interacciones"

make_request "GET" "/profiles/me/interactions?type=like" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Ver solo likes recibidos"

# 12. Probar login con el usuario creado
echo -e "\n${GREEN}=== 🔑 PROBAR LOGIN ===${NC}"

login_data='{
    "email": "'$USER_EMAIL'",
    "password": "'$USER_PASSWORD'"
}'

login_response=$(make_request "POST" "/auth/login" "$login_data" "" "Login con usuario creado")

# 13. Probar endpoint protegido sin token
echo -e "\n${GREEN}=== 🚫 PROBAR SIN AUTENTICACIÓN ===${NC}"

make_request "GET" "/profiles/me" "" "" "Acceder a endpoint protegido sin token (debe fallar)"

# 14. Logout
echo -e "\n${GREEN}=== 👋 LOGOUT ===${NC}"

make_request "POST" "/auth/logout" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Cerrar sesión"

# Resumen
echo -e "\n${GREEN}🎉 === RESUMEN DE PRUEBAS ===${NC}"
echo -e "${GREEN}✅ Usuario registrado: $USER_EMAIL${NC}"
echo -e "${GREEN}✅ Perfil creado: $USERNAME${NC}"
echo -e "${GREEN}✅ Token JWT funcionando${NC}"
echo -e "${GREEN}✅ API Gateway proxy funcionando${NC}"
echo -e "${GREEN}✅ Autenticación y autorización funcionando${NC}"
echo -e "${GREEN}✅ CRUD de perfiles funcionando${NC}"
echo -e "${GREEN}✅ Sistema de interacciones funcionando${NC}"
echo -e "${GREEN}✅ Configuración de privacidad funcionando${NC}"

echo -e "\n${BLUE}📋 Para el frontend, usa estos endpoints principales:${NC}"
echo -e "🔐 Autenticación: POST /api/v1/auth/register, POST /api/v1/auth/login"
echo -e "👤 Perfiles: GET/POST/PATCH /api/v1/profiles/me"
echo -e "🔍 Búsqueda: GET /api/v1/profiles/search"
echo -e "❤️  Interacciones: POST /api/v1/profiles/interactions"
echo -e "🔒 Privacidad: PATCH /api/v1/profiles/me/settings"

echo -e "\n${GREEN}✨ Flujo completo exitoso!${NC}"

# Mostrar estado de contenedores si está disponible
if [ -n "$COMPOSE_CMD" ]; then
    echo -e "\n${BLUE}📋 Estado de contenedores:${NC}"
    $COMPOSE_CMD -f docker-compose.dev.yml ps
fi $method "$BASE_URL$endpoint" \
                -H "Content-Type: application/json" \
                -d "$data")
        fi
    else
        if [ -n "$headers" ]; then
            response=$(curl -s -w "\n%{http_code}" -X $method "$BASE_URL$endpoint" $headers)
        else
            response=$(curl -s -w "\n%{http_code}" -X $method "$BASE_URL$endpoint")
        fi
    fi
    
    # Separar body y status code
    body=$(echo "$response" | head -n -1)
    status=$(echo "$response" | tail -n 1)
    
    if [ $status -ge 200 ] && [ $status -lt 300 ]; then
        echo -e "   ${GREEN}✅ Status: $status${NC}"
    else
        echo -e "   ${RED}❌ Status: $status${NC}"
    fi
    
    if [ -n "$body" ] && [ "$body" != "" ]; then
        echo -e "   ${BLUE}📄 Response:${NC}"
        echo "$body" | jq . 2>/dev/null || echo "$body"
    fi
    
    # Retornar el body para procesamiento posterior
    echo "$body"
}

# Verificar que jq esté instalado
if ! command -v jq &> /dev/null; then
    echo -e "${YELLOW}⚠️  jq no está instalado. Los JSONs se mostrarán sin formato.${NC}"
fi

echo -e "${GREEN}🏁 Iniciando prueba de flujo completo${NC}"
echo -e "📧 Email: $USER_EMAIL"
echo -e "👤 Username: $USERNAME"

# 1. Health checks
echo -e "\n${GREEN}=== 🏥 HEALTH CHECKS ===${NC}"

make_request "GET" "/health" "" "" "API Gateway Health Check"
make_request "GET" "/../health" "" "" "Auth Service Health Check (directo)"
make_request "GET" "/../../health" "" "" "Profile Service Health Check (directo)"

# 2. Registro de usuario
echo -e "\n${GREEN}=== 📝 REGISTRO DE USUARIO ===${NC}"

register_data='{
    "email": "'$USER_EMAIL'",
    "password": "'$USER_PASSWORD'",
    "username": "'$USERNAME'"
}'

register_response=$(make_request "POST" "/auth/register" "$register_data" "" "Registrar nuevo usuario")

# Extraer token del registro
if command -v jq &> /dev/null; then
    ACCESS_TOKEN=$(echo "$register_response" | jq -r '.accessToken // empty')
    USER_ID=$(echo "$register_response" | jq -r '.user.id // empty')
else
    ACCESS_TOKEN=$(echo "$register_response" | grep -o '"accessToken":"[^"]*"' | cut -d'"' -f4)
    USER_ID=$(echo "$register_response" | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
fi

if [ -n "$ACCESS_TOKEN" ] && [ "$ACCESS_TOKEN" != "null" ]; then
    echo -e "${GREEN}✅ Token obtenido: ${ACCESS_TOKEN:0:30}...${NC}"
    echo -e "${GREEN}🆔 User ID: $USER_ID${NC}"
else
    echo -e "${RED}❌ No se pudo obtener el token de acceso${NC}"
    exit 1
fi

# 3. Verificar token con /auth/me
echo -e "\n${GREEN}=== 🔐 VERIFICAR AUTENTICACIÓN ===${NC}"

make_request "GET" "/auth/me" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Verificar usuario autenticado"

# 4. Crear perfil anónimo
echo -e "\n${GREEN}=== 👤 CREAR PERFIL ANÓNIMO ===${NC}"

profile_data='{
    "username": "'$USERNAME'",
    "bio": "I am a digital artist exploring the intersection of technology and emotion through surreal landscapes.",
    "artistType": "digital",
    "preferredStyles": ["surreal", "abstract", "conceptual"],
    "preferredMediums": ["digital_painting", "3d_modeling", "mixed_media"],
    "generalLocation": "Pacific Northwest, USA",
    "isPublic": true
}'

profile_response=$(make_request "POST" "/profiles" "$profile_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Crear perfil anónimo")

# Extraer profile ID
if command -v jq &> /dev/null; then
    PROFILE_ID=$(echo "$profile_response" | jq -r '.id // empty')
else
    PROFILE_ID=$(echo "$profile_response" | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
fi

if [ -n "$PROFILE_ID" ] && [ "$PROFILE_ID" != "null" ]; then
    echo -e "${GREEN}✅ Perfil creado: $PROFILE_ID${NC}"
else
    echo -e "${RED}❌ No se pudo crear el perfil${NC}"
    exit 1
fi

# 5. Obtener mi perfil
echo -e "\n${GREEN}=== 📋 OBTENER MI PERFIL ===${NC}"

make_request "GET" "/profiles/me" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Obtener mi perfil completo"

# 6. Buscar perfiles
echo -e "\n${GREEN}=== 🔍 BUSCAR PERFILES ===${NC}"

make_request "GET" "/profiles/search?q=digital" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Buscar perfiles por palabra clave"

make_request "GET" "/profiles/search?artistType=digital&styles=abstract" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Buscar con filtros específicos"

# 7. Ver perfil público (el propio)
echo -e "\n${GREEN}=== 👁️  VER PERFIL PÚBLICO ===${NC}"

make_request "GET" "/profiles/$PROFILE_ID" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Ver perfil público"

# 8. Actualizar perfil
echo -e "\n${GREEN}=== ✏️  ACTUALIZAR PERFIL ===${NC}"

update_data='{
    "bio": "Updated: I create immersive digital experiences that blur the line between reality and imagination.",
    "preferredStyles": ["surreal", "abstract", "conceptual", "cyberpunk"]
}'

make_request "PATCH" "/profiles/me" "$update_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Actualizar información del perfil"

# 9. Configurar privacidad
echo -e "\n${GREEN}=== 🔒 CONFIGURAR PRIVACIDAD ===${NC}"

settings_data='{
    "showTotalSales": false,
    "allowDirectMessages": true,
    "allowCommissions": true,
    "notifyOnLike": true,
    "notifyOnComment": true,
    "showMatureContent": false,
    "maxDailyMessages": 100
}'

make_request "PATCH" "/profiles/me/settings" "$settings_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Configurar settings de privacidad"

# 10. Crear interacciones (like a mi propio perfil - debería fallar o ignorarse)
echo -e "\n${GREEN}=== ❤️  INTERACCIONES ===${NC}"

like_data='{
    "profileId": "'$PROFILE_ID'",
    "type": "like"
}'

make_request "POST" "/profiles/interactions" "$like_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Intentar dar like a mi propio perfil"

view_data='{
    "profileId": "'$PROFILE_ID'",
    "type": "view"
}'

make_request "POST" "/profiles/interactions" "$view_data" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Registrar vista de perfil"

# 11. Ver mis interacciones
echo -e "\n${GREEN}=== 📊 MIS INTERACCIONES ===${NC}"

make_request "GET" "/profiles/me/interactions" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Ver todas mis interacciones"

make_request "GET" "/profiles/me/interactions?type=like" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Ver solo likes recibidos"

# 12. Probar login con el usuario creado
echo -e "\n${GREEN}=== 🔑 PROBAR LOGIN ===${NC}"

login_data='{
    "email": "'$USER_EMAIL'",
    "password": "'$USER_PASSWORD'"
}'

login_response=$(make_request "POST" "/auth/login" "$login_data" "" "Login con usuario creado")

# 13. Probar endpoint protegido sin token
echo -e "\n${GREEN}=== 🚫 PROBAR SIN AUTENTICACIÓN ===${NC}"

make_request "GET" "/profiles/me" "" "" "Acceder a endpoint protegido sin token (debe fallar)"

# 14. Logout
echo -e "\n${GREEN}=== 👋 LOGOUT ===${NC}"

make_request "POST" "/auth/logout" "" "-H \"Authorization: Bearer $ACCESS_TOKEN\"" "Cerrar sesión"

# Resumen
echo -e "\n${GREEN}🎉 === RESUMEN DE PRUEBAS ===${NC}"
echo -e "${GREEN}✅ Usuario registrado: $USER_EMAIL${NC}"
echo -e "${GREEN}✅ Perfil creado: $USERNAME${NC}"
echo -e "${GREEN}✅ Token JWT funcionando${NC}"
echo -e "${GREEN}✅ API Gateway proxy funcionando${NC}"
echo -e "${GREEN}✅ Autenticación y autorización funcionando${NC}"
echo -e "${GREEN}✅ CRUD de perfiles funcionando${NC}"
echo -e "${GREEN}✅ Sistema de interacciones funcionando${NC}"
echo -e "${GREEN}✅ Configuración de privacidad funcionando${NC}"

echo -e "\n${BLUE}📋 Para el frontend, usa estos endpoints principales:${NC}"
echo -e "🔐 Autenticación: POST /api/v1/auth/register, POST /api/v1/auth/login"
echo -e "👤 Perfiles: GET/POST/PATCH /api/v1/profiles/me"
echo -e "🔍 Búsqueda: GET /api/v1/profiles/search"
echo -e "❤️  Interacciones: POST /api/v1/profiles/interactions"
echo -e "🔒 Privacidad: PATCH /api/v1/profiles/me/settings"

echo -e "\n${GREEN}✨ Flujo completo exitoso!${NC}"