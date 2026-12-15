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
│   └── frontend/          # Next.js 14 (coming soon)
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
- Node.js 20+
- PostgreSQL 16+
- Redis 7+
- Docker (optional)

### Development Setup

```bash
# 1. Clone repository
git clone https://github.com/Drumiery/widya-v1.2.git
cd widya-v1.2

# 2. Install dependencies
npm install

# 3. Setup environment
cp .env.example .env
# Edit .env with your database credentials

# 4. Start with Docker (recommended)
docker-compose up -d

# 5. Run migrations & seed
cd apps/backend
npm run db:migrate
npm run db:seed

# 6. Start development server
npm run start:dev
```

### Access Points

| Service | URL |
|---------|-----|
| **API** | http://localhost:3002 |
| **Swagger Docs** | http://localhost:3002/api/docs |
| **PostgreSQL** | localhost:5433 |
| **Redis** | localhost:6380 |

### Demo Credentials
| Role | Email | Password |
|------|-------|----------|
| Super Admin | superadmin@widya.app | SuperAdmin123! |
| Owner | owner@demo.widya.app | Owner123! |
| Kasir | kasir1@demo.widya.app | Cashier123! |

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
# Database
DATABASE_URL="postgresql://postgres:postgres123@localhost:5433/widya?schema=public"

# Redis
REDIS_URL="redis://localhost:6380"

# JWT (generate with: openssl rand -base64 32)
JWT_SECRET="your-super-secret-jwt-key-min-32-chars"
JWT_REFRESH_SECRET="your-super-secret-refresh-key-min-32-chars"

# App
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:3000

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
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
