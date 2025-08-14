echo "🧪 Testing image upload and serving..."

# Variables
API_BASE="http://localhost:3000/api/v1"
TEST_IMAGE="test-image.jpg"

# 1. Crear imagen de prueba si no existe
if [ ! -f "$TEST_IMAGE" ]; then
    echo "📷 Creating test image..."
    # Crear una imagen simple con ImageMagick (si está instalado)
    if command -v convert >/dev/null 2>&1; then
        convert -size 800x600 plasma: "$TEST_IMAGE"
    else
        # Descargar imagen de prueba
        curl -o "$TEST_IMAGE" "https://picsum.photos/800/600" 2>/dev/null || {
            echo "❌ Cannot create test image. Please provide test-image.jpg"
            exit 1
        }
    fi
    echo "✅ Test image created: $TEST_IMAGE"
fi

# 2. Registrar usuario de prueba
echo "👤 Registering test user..."
USER_EMAIL="testartist$(date +%s)@example.com"
USER_PASSWORD="TestPass123!"
USERNAME="testartist$(date +%s)"

register_response=$(curl -s -X POST "$API_BASE/auth/register" \
    -H "Content-Type: application/json" \
    -d "{
        \"email\": \"$USER_EMAIL\",
        \"password\": \"$USER_PASSWORD\",
        \"username\": \"$USERNAME\",
        \"role\": \"author\"
    }")

echo "📝 Register response: $register_response"

# Extraer token
ACCESS_TOKEN=$(echo "$register_response" | grep -o '"accessToken":"[^"]*"' | cut -d'"' -f4)

if [ -z "$ACCESS_TOKEN" ]; then
    echo "❌ Failed to get access token"
    exit 1
fi

echo "🔑 Token: ${ACCESS_TOKEN:0:30}..."

# 3. Crear perfil
echo "👤 Creating profile..."
curl -s -X POST "$API_BASE/profiles" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
        \"username\": \"$USERNAME\",
        \"bio\": \"Test artist for image upload\",
        \"artistType\": \"digital\"
    }" > /dev/null

# 4. Crear artwork
echo "🎨 Creating artwork..."
artwork_response=$(curl -s -X POST "$API_BASE/artworks" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
        \"title\": \"Test Artwork\",
        \"description\": \"Test artwork for image upload\",
        \"category\": \"digital_art\",
        \"price\": 50.00,
        \"isForSale\": true
    }")

echo "🎨 Artwork response: $artwork_response"

# Extraer artwork ID
ARTWORK_ID=$(echo "$artwork_response" | grep -o '"id":"[^"]*"' | cut -d'"' -f4)

if [ -z "$ARTWORK_ID" ]; then
    echo "❌ Failed to create artwork"
    exit 1
fi

echo "🆔 Artwork ID: $ARTWORK_ID"

# 5. Subir imagen
echo "📤 Uploading image..."
upload_response=$(curl -s -X POST "$API_BASE/artworks/$ARTWORK_ID/upload" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -F "image=@$TEST_IMAGE")

echo "📤 Upload response: $upload_response"

# 6. Obtener artworks públicos
echo "🔍 Getting public artworks..."
public_response=$(curl -s "$API_BASE/artworks/public?limit=1")

echo "📋 Public artworks response: $public_response"

# 7. Extraer URL de imagen y probar acceso
image_url=$(echo "$public_response" | grep -o 'http://[^"]*\(thumbnail\|preview\)\.webp' | head -1)

if [ -n "$image_url" ]; then
    echo "🖼️  Testing image URL: $image_url"
    
    if curl -I "$image_url" 2>/dev/null | grep -q "200 OK"; then
        echo "✅ Image accessible!"
    else
        echo "❌ Image not accessible"
    fi
else
    echo "⚠️  No image URL found in response"
fi

echo "🏁 Image test completed!"
