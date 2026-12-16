# Widya v1.2 - Multi-Tenant Retail POS

> **Production-ready, multi-tenant Retail POS (Point of Sale) system for Indonesian market**

[![Node.js](https://img.shields.io/badge/Node.js-20.x-green.svg)](https://nodejs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-10.x-red.svg)](https://nestjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue.svg)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.x-2D3748.svg)](https://www.prisma.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![Docker](https://img.shields.io/badge/Docker-ready-blue.svg)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## 🎯 Overview

**Widya v1.2** adalah sistem **POS (Point of Sale) Retail Multi-Tenant** yang dibangun untuk pasar Indonesia. Didesain untuk toko kelontong, minimart, dan franchise retail dengan arsitektur **multi-tenant native** seperti BPCU Ecosystem.

### ✨ Key Features

| Fitur | Deskripsi |
|-------|-----------|
| 🏪 **Multi-Tenant** | 1 instance serve ribuan toko/tenant |
| 🌐 **Custom Domain** | Setiap tenant bisa pakai domain sendiri |
| 💰 **Tax Flexible** | **PPN On/Off per outlet** - cocok toko klontong (non-PPN) sampai franchise (PPN) |
| 📱 **Offline-First** | POS tetap jalan saat internet putus, sync otomatis |
| 🏪 **Multi-Outlet** | Manajemen cabang dengan stok terpisah/terpusat |
| 📊 **Reports Lengkap** | Sales, Stock, Customer, Tax (PPN), Cash Session |
| 👥 **RBAC** | Role: Owner, Manager, Cashier, Accountant, Viewer |
| 🔐 **Secure** | JWT + Refresh Token, Argon2id, Rate Limiting, Audit Log |
| 📦 **Multi-Outlet Stock** | Transfer antar cabang, stock take, adjustment |
| 👥 **Customer & Loyalty** | Credit/Debt, Points, Tier (Regular → VIP) |
| 🧾 **PPN Compliant** | e-Faktur ready, NPWP, Tax Invoice |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        WIDYA PLATFORM                            │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                    API GATEWAY (Kong/Traefik)             │   │
│  │         Rate Limit │ Auth │ Routing │ Logging │ Metrics   │   │
│  └──────────────────────────────────────────────────────────┘   │
│                              ▲                                   │
│        ┌───────────────────┼───────────────────┐               │
│        ▼                   ▼                   ▼               │
│  ┌──────────┐        ┌──────────┐        ┌──────────┐        │
│  │  AUTH    │        │  TENANT  │        │  CORE    │        │
│  │ SERVICE  │        │ SERVICE  │        │ SERVICES │        │
│  └──────────┘        └──────────┘        └──────────┘        │
│                                                     ▲          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────┴────┐    │
│  │ PRODUCT  │  │  STOCK   │  │TRANSACT- │  │  CUSTOMER  │    │
│  │ SERVICE  │  │ SERVICE  │  │   ION    │  │  SERVICE   │    │
│  └──────────┘  └──────────┘  └──────────┘  └────────────┘    │
└─────────────────────────────────────────────────────────────────┘
                              ▲
                              │ PostgreSQL (Primary) + Redis (Cache)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        DATA LAYER                                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐          │
│  │ PostgreSQL   │  │   Redis      │  │  Object      │          │
│  │ (Primary)    │  │ (Cache/Sess) │  │  Storage     │          │
│  │ Read Replica │  │ Pub/Sub      │  │  (S3/MinIO)  │          │
│  └──────────────┘  └──────────────┘  └──────────────┘          │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Technology | Version |
|-------|------------|---------|
| **Runtime** | Node.js | 20 LTS |
| **Framework** | NestJS | 10.x |
| **Language** | TypeScript | 5.3 |
| **Database** | PostgreSQL | 16 |
| **ORM** | Prisma | 5.x |
| **Cache/Queue** | Redis | 7.x |
| **Auth** | JWT + Passport | - |
| **Validation** | class-validator + Zod | - |
| **API Docs** | Swagger/OpenAPI | 3.1 |
| **Testing** | Jest + Supertest | 29.x |
| **Container** | Docker | 24.x |
| **Orchestration** | Kubernetes | 1.28+ |
| **CI/CD** | GitHub Actions | - |
| **Observability** | OpenTelemetry + Prometheus + Grafana | - |

---

## 📦 Project Structure

```
widya-v1.2/
├── apps/
│   ├── backend/          # NestJS API
│   │   ├── src/
│   │   │   ├── core/          # Platform core (Auth, Tenant, RBAC, Billing)
│   │   │   ├── modules/       # Domain modules (Products, Stock, Transactions, etc)
│   │   │   ├── common/        # Shared utilities
│   │   │   ├── config/        # Configuration
│   │   │   └── prisma/        # Database
│   │   └── prisma/            # Schema & migrations
│   └── frontend/          # Next.js 14
├── packages/              # Shared packages
│   ├── shared-types/
│   ├── shared-utils/
│   └── api-contracts/
├── prisma/
│   └── schema.prisma      # Multi-tenant schema
├── docker-compose.yml     # Development
├── docker-compose.prod.yml # Production
├── turbo.json             # Turborepo config
├── .github/workflows/     # CI/CD
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites
- **Docker Desktop for Windows** (with WSL2 backend enabled)
- **WSL2** (Windows Subsystem for Linux 2) - Ubuntu 22.04+ recommended
- **Git** for Windows

> **Note:** Widya v1.2 is designed to run entirely in Docker containers. No local Node.js, PostgreSQL, or Redis installation required.

### Installation (Docker Desktop Windows + WSL2)

```bash
# 1. Open WSL2 terminal (Ubuntu)
#    - From Start Menu: "Ubuntu"
#    - Or from PowerShell: `wsl -d Ubuntu`

# 2. Clone repository inside WSL2 filesystem (NOT /mnt/c/ - use ~/ for performance)
cd ~
git clone https://github.com/Drumiery/widya-v1.2.git
cd widya-v1.2

# 3. Create environment file from example
cp .env.example .env

# 4. Generate secure JWT secrets (run in WSL2 terminal)
openssl rand -base64 32  # copy output to JWT_SECRET
openssl rand -base64 32  # copy output to JWT_REFRESH_SECRET

# 5. Edit .env with your secrets
#    - Use a terminal editor: nano .env
#    - Or: code .env (if VS Code with WSL extension installed)
#    - Fill in: JWT_SECRET, JWT_REFRESH_SECRET, POSTGRES_PASSWORD

# 6. Start all services with Docker Compose
docker-compose up -d

# 7. Wait for services to be healthy (check with: docker-compose ps)
#    Expected: postgres, redis, backend, frontend all showing "healthy" or "Up"

# 8. Run database migrations (inside backend container)
docker-compose exec backend npx prisma migrate deploy --schema=/app/prisma/schema.prisma

# 9. Seed demo data (optional, for development)
docker-compose exec backend npx ts-node --transpile-only -r tsconfig-paths/register /app/prisma/seed.ts

# 10. Access the application:
#     - Frontend (Next.js): http://localhost:3000
#     - Backend API: http://localhost:3002
#     - Swagger Docs: http://localhost:3002/api/docs
```

### Access Points

| Service | URL | Port Mapping |
|---------|-----|--------------|
| **Frontend (Next.js)** | http://localhost:3000 | 3000:3000 |
| **Backend API** | http://localhost:3002 | 3002:3001 |
| **Swagger Docs** | http://localhost:3002/api/docs | - |
| **PostgreSQL** | localhost:5433 | 5433:5432 |
| **Redis** | localhost:6380 | 6380:6379 |

### Demo Credentials (after seeding)

| Role | Email | Password |
|------|-------|----------|
| Super Admin | superadmin@widya.app | SuperAdmin123! |
| Owner | owner@demo.widya.app | Owner123! |
| Kasir | kasir1@demo.widya.app | Cashier123! |

### Common Docker Commands

```bash
# View logs
docker-compose logs -f backend
docker-compose logs -f frontend

# Check service status
docker-compose ps

# Restart a service
docker-compose restart backend

# Rebuild after code changes
docker-compose build --no-cache backend

# Stop all services
docker-compose down

# Stop and remove volumes (⚠️ deletes database!)
docker-compose down -v

# Run Prisma commands inside backend container
docker-compose exec backend npx prisma migrate deploy
docker-compose exec backend npx prisma studio
docker-compose exec backend npx ts-node --transpile-only -r tsconfig-paths/register /app/prisma/seed.ts
```

---

## 📚 API Documentation

Swagger UI available at: `http://localhost:3002/api/docs`

### Key Endpoints

```
POST   /api/auth/login
POST   /api/auth/refresh
GET    /api/auth/me

GET    /api/tenants
POST   /api/tenants

GET    /api/outlets
POST   /api/outlets

GET    /api/products
POST   /api/products
GET    /api/products/:id

GET    /api/stock
GET    /api/stock/low
POST   /api/stock/adjust

POST   /api/transactions
GET    /api/transactions

GET    /api/customers
POST   /api/customers

GET    /api/reports/daily
GET    /api/reports/sales
GET    /api/reports/stock
GET    /api/reports/tax
```

---

## 🔧 Configuration

### Environment Variables (`.env`)

```env
# Database (Docker Compose - use service names)
DATABASE_URL=postgresql://${POSTGRES_USER:-postgres}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB:-widya}?schema=public
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your-secure-postgres-password
POSTGRES_DB=widya

# Redis (Docker Compose - use service names)
REDIS_URL=redis://redis:6379

# JWT (generate with: openssl rand -base64 32)
# MUST be at least 32 characters - NO DEFAULT FALLBACKS
JWT_SECRET=your-super-secret-jwt-key-min-32-chars
JWT_REFRESH_SECRET=your-super-secret-refresh-key-min-32-chars

# Token Expiry
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# App
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
BASE_DOMAIN=widya.app
API_PREFIX=api
API_VERSION=v1

# CORS
CORS_ORIGIN=http://localhost:3000
CORS_CREDENTIALS=true

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=10000
RATE_LIMIT_LOGIN_MAX=5

# Multi-Tenancy
DEFAULT_TENANT_SLUG=demo
TENANT_SUBDOMAIN_ENABLED=true

# Frontend (Next.js)
NEXT_PUBLIC_API_URL=http://localhost:3002
```

---

## 🐳 Docker Deployment

### Development

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop
docker-compose down

# Rebuild backend
docker-compose build --no-cache backend
```

### Production

```bash
# Build images
docker-compose -f docker-compose.prod.yml build

# Deploy
docker-compose -f docker-compose.prod.yml up -d
```

### Kubernetes (Helm)

```bash
helm repo add widya https://charts.widya.app
helm install widya widya/widya \
  --namespace production \
  --create-namespace \
  -f values-production.yaml
```

---

## 🧪 Testing

```bash
# Unit tests
npm run test

# Watch mode
npm run test:watch

# Coverage
npm run test:cov

# E2E tests
npm run test:e2e
```

---

## 📖 Documentation

| Document | Description |
|----------|-------------|
| [PRD](docs/PRD.md) | Product Requirements Document |
| [Architecture](docs/ARCHITECTURE.md) | System Architecture & ADRs |
| [API Spec](docs/API_SPEC.md) | OpenAPI 3.1 Specification |
| [Database Design](docs/DATABASE_DESIGN.md) | Schema decisions |
| [Deployment](docs/DEPLOYMENT.md) | Production deployment guide |
| [Development](docs/DEVELOPMENT.md) | Development setup |
| [Testing](docs/TESTING.md) | Testing strategy |
| [Security](docs/SECURITY.md) | Security considerations |
| [Multi-Tenancy](docs/MULTI_TENANCY.md) | Implementation details |
| [Tax Compliance](docs/TAX_COMPLIANCE.md) | PPN Indonesia compliance |

---

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
2. Commit changes (`git commit -m 'feat: add amazing feature'`)
3. Push to branch (`git push origin feature/amazing-feature`)
4. Open Pull Request

### Commit Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):
- `feat:` - New feature
- `fix:` - Bug fix
- `docs:` - Documentation
- `style:` - Formatting
- `refactor:` - Code restructuring
- `test:` - Tests
- `chore:` - Maintenance

---

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgments

- [NestJS](https://nestjs.com/) - Progressive Node.js framework
- [Prisma](https://www.prisma.io/) - Next-generation ORM
- [PostgreSQL](https://www.postgresql.org/) - Advanced open source database
- [Indonesian Tax Regulation](https://www.pajak.go.id/id/ppn) - PPN compliance reference

---

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/Drumiery/widya-v1.2/issues)
- **Discussions**: [GitHub Discussions](https://github.com/Drumiery/widya-v1.2/discussions)
- **Email**: support@widya.app

---

**Made with ❤️ for Indonesian Retail Business**
