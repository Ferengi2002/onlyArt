#!/bin/bash
# Guía completa para configurar GitHub Copilot

echo "🤖 Configurando GitHub Copilot para el proyecto Anonymous Art Gallery"

# 1. ESTRUCTURA DE ARCHIVOS PARA COPILOT
# La estructura debe ser así:
#
# anonymous-art-gallery/
# ├── .copilot/
# │   └── instructions.md              # Instrucciones específicas para Copilot
# ├── .vscode/
# │   ├── settings.json               # Configuración de VS Code
# │   ├── extensions.json             # Extensiones recomendadas
# │   └── launch.json                 # Configuración de debugging
# ├── package.json                    # El que ya tienes (workspace)
# ├── README.md                       # Documentación del proyecto
# └── services/
#     ├── auth-service/
#     │   ├── .copilot.md            # Contexto específico del servicio
#     │   └── package.json
#     └── ...

# 2. CREAR DIRECTORIO .copilot (RECOMENDADO PARA GITHUB COPILOT)
mkdir -p .copilot

# 3. CREAR ARCHIVO DE INSTRUCCIONES PARA COPILOT
cat > .copilot/instructions.md << 'EOF'
# GitHub Copilot Instructions for Anonymous Art Gallery

## Project Context
This is a microservices-based anonymous art gallery system built with NestJS and TypeScript.

### Core Principles:
- **Complete anonymity** between buyers and sellers
- **Privacy by design** with encrypted PII data
- **Security layers** with JWT, validation, and rate limiting
- **UUID-based** identification (never sequential IDs)
- **Separate data stores** for personal and transactional data

### Tech Stack:
- **Backend**: Node.js 18+, NestJS, TypeORM
- **Database**: PostgreSQL with encrypted fields
- **Auth**: JWT with Argon2 password hashing
- **Validation**: class-validator, class-transformer
- **Security**: Helmet, rate limiting, input sanitization

### Code Patterns:
```typescript
// Always use UUIDs
@PrimaryGeneratedColumn('uuid')
id: string = uuidv4();

// Always validate DTOs
export class CreateDto {
  @IsString()
  @MinLength(3)
  property: string;
}

// Always separate PII data
// Never store personal info with business logic
```

### Security Requirements:
- Use prepared statements (TypeORM handles this)
- Validate all inputs with class-validator
- Encrypt sensitive data before storing
- Use UUIDs for all references
- Never log personal information
- Implement rate limiting on all endpoints

### File Naming Conventions:
- Services: `name.service.ts`
- Controllers: `name.controller.ts`
- DTOs: `create-name.dto.ts`, `update-name.dto.ts`
- Entities: `name.entity.ts`
- Guards: `name.guard.ts`
- Modules: `name.module.ts`

### When suggesting code, always include:
1. Proper validation decorators
2. Error handling
3. Security considerations
4. Type safety
5. Documentation comments
EOF

# 4. CREAR CONFIGURACIÓN DE VS CODE
mkdir -p .vscode

cat > .vscode/settings.json << 'EOF'
{
  "github.copilot.enable": {
    "*": true,
    "plaintext": false,
    "markdown": true,
    "scminput": false,
    "typescript": true,
    "javascript": true
  },
  "github.copilot.editor.enableAutoCompletions": true,
  "github.copilot.advanced": {
    "listCount": 10,
    "inlineSuggestCount": 3
  },
  "typescript.preferences.enableAutoImports": "on",
  "typescript.suggest.autoImports": true,
  "typescript.preferences.includePackageJsonAutoImports": "on",
  "editor.inlineSuggest.enabled": true,
  "editor.suggestSelection": "first",
  "files.associations": {
    "*.env.example": "properties",
    ".copilot.md": "markdown"
  },
  "search.exclude": {
    "**/node_modules": true,
    "**/dist": true,
    "**/.git": true
  },
  "files.exclude": {
    "**/node_modules": true,
    "**/dist": true
  }
}
EOF

# 5. EXTENSIONES RECOMENDADAS PARA VS CODE
cat > .vscode/extensions.json << 'EOF'
{
  "recommendations": [
    "github.copilot",
    "github.copilot-chat",
    "ms-vscode.vscode-typescript-next",
    "bradlc.vscode-tailwindcss",
    "ms-vscode.vscode-json",
    "formulahendry.auto-rename-tag",
    "christian-kohler.path-intellisense",
    "ms-vscode.vscode-eslint",
    "esbenp.prettier-vscode",
    "ms-vscode-remote.remote-containers"
  ]
}
EOF

# 6. CONFIGURACIÓN DE DEBUGGING
cat > .vscode/launch.json << 'EOF'
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Auth Service",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/services/auth-service/src/main.ts",
      "outFiles": ["${workspaceFolder}/services/auth-service/dist/**/*.js"],
      "runtimeArgs": ["-r", "ts-node/register"],
      "env": {
        "NODE_ENV": "development"
      },
      "cwd": "${workspaceFolder}/services/auth-service"
    },
    {
      "name": "Debug Identity Vault Service",
      "type": "node",
      "request": "launch", 
      "program": "${workspaceFolder}/services/identity-vault-service/src/main.ts",
      "outFiles": ["${workspaceFolder}/services/identity-vault-service/dist/**/*.js"],
      "runtimeArgs": ["-r", "ts-node/register"],
      "env": {
        "NODE_ENV": "development"
      },
      "cwd": "${workspaceFolder}/services/identity-vault-service"
    }
  ]
}
EOF

# 7. CREAR ARCHIVO DE CONTEXTO ESPECÍFICO PARA CADA SERVICIO
create_service_copilot_context() {
  local service_name=$1
  local service_description=$2
  local port=$3
  
  cat > "services/${service_name}/.copilot.md" << EOF
# ${service_name} - GitHub Copilot Context

## Service Purpose
${service_description}

## Port: ${port}

## Key Responsibilities:
- [Lista específica de responsabilidades del servicio]

## Database Schema:
- Uses PostgreSQL
- Primary keys are UUIDs
- [Descripción específica de las tablas]

## Security Considerations:
- [Consideraciones específicas de seguridad para este servicio]

## Common Patterns for this Service:
\`\`\`typescript
// Ejemplo de patrón específico para este servicio
\`\`\`

## Environment Variables:
- PORT=${port}
- DB_DATABASE=${service_name//-/_}_db
- [Otras variables específicas]
EOF
}

# Crear contextos para servicios existentes
if [ -d "services/auth-service" ]; then
  create_service_copilot_context "auth-service" "Handles user authentication, JWT tokens, and account security" "3001"
fi

if [ -d "services/identity-vault-service" ]; then
  create_service_copilot_context "identity-vault-service" "Stores encrypted personal data (PII) separately from business logic" "3002"
fi

# 8. ACTUALIZAR README.md PRINCIPAL
cat > README.md << 'EOF'
# Anonymous Art Gallery - Microservices

A privacy-first art gallery platform with complete anonymity between buyers and sellers.

## 🤖 GitHub Copilot Setup

This project is optimized for GitHub Copilot. Key files:
- `.copilot/instructions.md` - Main project context
- `services/*/. copilot.md` - Service-specific context
- `.vscode/settings.json` - Copilot configuration

## 🚀 Quick Start

```bash
# Setup development environment
./scripts/setup-dev.sh

# Start services
docker-compose -f docker-compose.dev.yml up -d

# Test a service
./scripts/test-service.sh auth-service
```

## 🔧 Using GitHub Copilot Effectively

1. **Open service-specific files** to give Copilot context
2. **Write descriptive comments** before coding:
   ```typescript
   // Create secure JWT authentication middleware with rate limiting
   ```
3. **Use established patterns** (DTOs, Controllers, Services)
4. **Reference the .copilot.md files** for service-specific context

## 📁 Project Structure

```
anonymous-art-gallery/
├── .copilot/                    # Copilot instructions
├── services/                    # Microservices
│   ├── api-gateway/            # Entry point and routing
│   ├── auth-service/           # Authentication & JWT
│   ├── identity-vault-service/ # Encrypted PII storage
│   └── ...
├── shared/                     # Shared utilities
├── infrastructure/             # Docker configs
└── scripts/                    # Development scripts
```

## 🛡️ Security Principles

- **Complete anonymity** between users
- **Encrypted PII data** with AES-256
- **UUID-based references** (no sequential IDs)
- **Separated data stores** for personal vs business data
- **Rate limiting** and input validation
- **Audit logs** without personal information

## 🔨 Development Workflow

1. Create service: `./scripts/create-service.sh service-name`
2. Implement with Copilot assistance
3. Test: `./scripts/test-service.sh service-name`
4. Add to docker-compose.dev.yml
5. Integration testing

EOF

echo "✅ GitHub Copilot configurado correctamente!"
echo ""
echo "📋 Próximos pasos:"
echo "1. Instala las extensiones recomendadas en VS Code"
echo "2. Abre el proyecto en VS Code"
echo "3. GitHub Copilot ya tendrá el contexto del proyecto"
echo "4. Empieza a escribir código con comentarios descriptivos"
echo ""
echo "🎯 Ejemplo de uso:"
echo "   // Crear servicio de validación de username anónimo"
echo "   // Copilot sugerirá código siguiendo los patrones del proyecto"