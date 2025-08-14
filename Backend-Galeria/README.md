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

