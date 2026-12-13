# System Architecture - Widya v1.2

**Version:** 1.2.0  
**Status:** Production Ready  
**Last Updated:** 2024-12-12

---

## 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │  Next.js    │  │  Mobile     │  │  Third-     │  │  Webhooks   │        │
│  │  Frontend   │  │  App (v2)   │  │  Party Apps │  │  / Integrations    │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘        │
└─────────┼────────────────┼────────────────┼────────────────┼─────────────────┘
          │                │                │                │
          ▼                ▼                ▼                ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           API GATEWAY (Kong / Traefik)                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐        │
│  │ Rate Limit  │  │   Auth      │  │  Routing    │  │  Logging    │        │
│  │ (100/min)   │  │  (JWT)      │  │ (Tenant)    │  │  (Structured)      │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘        │
└─────────────────────────────────┬───────────────────────────────────────────┘
                                  │
          ┌───────────────────────┼───────────────────────┐
          ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   AUTH SERVICE  │    │  TENANT SERVICE │    │  CORE SERVICES  │
│  (JWT, MFA,     │    │ (Provisioning,  │    │ (Products,      │
│  Sessions,      │    │  Domain, Billing)│   │  Stock,         │
│  Refresh)       │    │                 │    │  Transactions,  │
└─────────────────┘    └─────────────────┘    │  Customers,     │
                                               │  Reports)       │
                                               └────────┬────────┘
                                                        │
                            ┌───────────────────────────┼───────────────────────────┐
                            ▼                           ▼                           ▼
                   ┌─────────────────┐         ┌─────────────────┐         ┌─────────────────┐
                   │  PostgreSQL     │         │     Redis       │         │  Object Storage │
                   │  (Primary +     │         │  (Cache,        │         │  (S3/MinIO)     │
                   │   Read Replica) │         │   Sessions,     │         │  (Images,       │
                   │  Row Level Sec) │         │   Rate Limit,   │         │   Exports)      │
                   └─────────────────┘         │   Pub/Sub)      │         └─────────────────┘
                                               └─────────────────┘
```

---

## 2. Technology Stack

| Layer | Technology | Version | Justification |
|-------|------------|---------|---------------|
| **Runtime** | Node.js | 20 LTS | Long-term support, performance |
| **Backend Framework** | NestJS | 10.x | Modular, DI, TypeScript-native, OpenAPI |
| **Frontend Framework** | Next.js | 14 (App Router) | SSR, ISR, React Server Components |
| **Language** | TypeScript | 5.3 | Type safety, developer experience |
| **Database** | PostgreSQL | 16 | ACID, JSONB, Row Level Security |
| **ORM** | Prisma | 5.x | Type-safe, migrations, multi-tenancy middleware |
| **Cache/Queue** | Redis | 7.x | Sessions, cache, rate limit, pub/sub |
| **Auth** | JWT + Passport | - | Stateless, scalable |
| **Validation** | class-validator + Zod | - | Runtime + compile-time |
| **API Docs** | Swagger/OpenAPI | 3.1 | Auto-generated from decorators |
| **Testing** | Jest + Supertest | 29.x | Unit, integration, e2e |
| **Container** | Docker | 24.x | Consistent environments |
| **Orchestration** | Kubernetes | 1.28+ | Production scaling |
| **CI/CD** | GitHub Actions | - | Native integration |
| **Observability** | OpenTelemetry + Prometheus + Grafana | - | Vendor-neutral |

---

## 3. Backend Architecture (NestJS)

### 3.1 Module Structure
```
apps/backend/src/
├── core/                      # Platform Core (Shared across all tenants)
│   ├── auth/                  # Authentication & Authorization
│   │   ├── guards/            # JwtAuthGuard, RolesGuard, TenantGuard
│   │   ├── strategies/        # JwtStrategy, RefreshTokenStrategy
│   │   ├── decorators/        # @CurrentUser, @CurrentTenant, @Roles
│   │   └── dto/               # LoginDto, RegisterDto, RefreshDto
│   ├── tenant/                # Multi-Tenancy
│   │   ├── middleware/        # TenantMiddleware (extract tenantId)
│   │   ├── prisma/            # PrismaMiddleware (auto-filter tenantId)
│   │   ├── guards/            # TenantGuard (validate access)
│   │   └── service/           # TenantService (provisioning, billing)
│   ├── rbac/                  # Role-Based Access Control
│   │   ├── roles.enum.ts      # SUPERADMIN, OWNER, MANAGER, CASHIER...
│   │   ├── permissions.ts     # Permission matrix
│   │   └── guards/            # RolesGuard, PermissionsGuard
│   ├── billing/               # Subscription & Billing
│   │   ├── plans/             # Free, Starter, Professional, Enterprise
│   │   ├── limits/            # Usage limits per plan
│   │   └── webhooks/          # Midtrans/Xendit callbacks
│   ├── audit/                 # Audit Logging
│   │   ├── middleware/        # AuditMiddleware (auto-log mutations)
│   │   ├── service/           # AuditService (query, export)
│   │   └── entity/            # AuditLog entity
│   └── common/                # Shared utilities
│       ├── filters/           # Global exception filter
│       ├── interceptors/      # Transform, Logging, Cache
│       ├── pipes/             # Validation, ParseUUID, ParseDate
│       ├── decorators/        # Custom decorators
│       └── utils/             # Helpers, constants
│
├── modules/                   # Domain Modules (Tenant-scoped)
│   ├── products/              # Products, Categories, Variants
│   ├── stock/                 # Stock movements, transfers, adjustments
│   ├── transactions/          # POS transactions, payments, refunds
│   ├── customers/             # Customers, loyalty, credit/debt
│   ├── outlets/               # Outlets, settings, printers
│   ├── users/                 # Users, roles per tenant
│   ├── reports/               # Sales, stock, tax, cash session reports
│   └── settings/              # Tax, receipt, numbering configuration
│
├── config/                    # Configuration
│   ├── app.config.ts
│   ├── database.config.ts
│   ├── jwt.config.ts
│   ├── redis.config.ts
│   └── swagger.config.ts
│
├── prisma/                    # Database
│   ├── schema.prisma          # Full schema
│   ├── migrations/            # Migration history
│   └── seed/                  # Seed data
│
└── main.ts                    # Bootstrap
```

### 3.2 Key Architectural Patterns

#### Multi-Tenancy Implementation (Double Layer)
```typescript
// 1. HTTP Middleware - Extract tenant from header/subdomain
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const tenantId = req.headers['x-tenant-id'] || 
                     this.extractFromSubdomain(req.hostname);
    req['tenantId'] = tenantId;
    next();
  }
}

// 2. Prisma Middleware - Auto-filter ALL queries
prisma.$use(async (params, next) => {
  if (params.model && params.action === 'findMany') {
    params.args.where = {
      ...params.args.where,
      tenantId: getCurrentTenantId() // From AsyncLocalStorage
    };
  }
  return next(params);
});
```

#### RBAC Permission Matrix
| Resource | SUPERADMIN | OWNER | MANAGER | CASHIER | ACCOUNTANT | VIEWER |
|----------|:----------:|:-----:|:-------:|:-------:|:----------:|:------:|
| Tenant Management | CRUD | R | - | - | - | - |
| User Management | CRUD | CRUD | CRUD | - | - | R |
| Outlet Management | CRUD | CRUD | CRUD | - | - | R |
| Products | CRUD | CRUD | CRUD | R | - | R |
| Stock | CRUD | CRUD | CRUD | R | - | R |
| Transactions | CRUD | CRUD | CRUD | C,R | - | R |
| Refunds/Void | CRUD | CRUD | C,R | - | - | - |
| Customers | CRUD | CRUD | CRUD | C,R | - | R |
| Credit/Debt | CRUD | CRUD | CRUD | R | CRUD | R |
| Reports | R | R | R | - | R | R |
| Tax Settings | CRUD | CRUD | R | - | R | - |
| Billing | CRUD | R | - | - | - | - |
| Audit Logs | R | R | R | - | R | - |

---

## 4. Database Architecture

### 4.1 Multi-Tenant Schema Strategy: **Shared Schema + TenantId Column**

**Rationale:**
- ✅ Lower operational overhead (single DB to manage)
- ✅ Easier migrations (one schema)
- ✅ Cross-tenant analytics possible (superadmin)
- ✅ Cost-effective for SaaS

**Implementation:**
```prisma
// Every tenant-scoped model includes:
model Product {
  id        String   @id @default(cuid())
  tenantId  String   @index
  tenant    Tenant   @relation(fields: [tenantId], references: [id])
  // ... other fields
  
  @@index([tenantId, sku]) // Composite for tenant-scoped queries
}
```

### 4.2 Row Level Security (RLS) - Defense in Depth
```sql
-- Enable RLS on all tenant tables
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;

-- Policy: Users only see their tenant's data
CREATE POLICY tenant_isolation ON "Product"
  USING ("tenantId" = current_setting('app.current_tenant_id'));

-- Set via Prisma middleware or connection pool
SET app.current_tenant_id = 'tenant_123';
```

### 4.3 Key Models Relationship
```
Tenant 1──◄──● Outlet 1──◄──● UserTenant (User + Role + Outlet)
   │               │
   ├──● Product ◄──┼──● Variant
   │     │         │
   │     ├──● StockMovement (IN/OUT/ADJ/TRANSFER)
   │     │
   │     └──● Transaction ◄──● TransactionItem
   │                    │
   │                    ├──● Payment (CASH/QRIS/CARD/...)
   │                    └──● Customer (optional)
   │
   ├──● Customer ◄──● CustomerDebt (Hutang/Piutang)
   │
   └──● Settings (Tax, Receipt, Printer, Numbering)
```

---

## 5. Frontend Architecture (Next.js 14)

### 5.1 App Router Structure
```
apps/frontend/src/
├── app/
│   ├── (auth)/              # Auth layout group
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   └── layout.tsx
│   ├── (pos)/               # POS layout group
│   │   ├── pos/page.tsx     # Main POS interface
│   │   └── layout.tsx       # POS-specific providers
│   ├── (admin)/             # Admin layout group
│   │   ├── admin/page.tsx   # Admin Dashboard
│   │   └── layout.tsx       # Admin sidebar, providers
│   ├── api/                 # API routes (proxy to backend)
│   ├── layout.tsx           # Root layout + providers
│   ├── page.tsx             # Landing → redirect
│   └── globals.css          # Tailwind + CSS variables
│
├── components/
│   ├── ui/                  # Radix UI primitives (20+ components)
│   ├── pos/                 # POS-specific components
│   └── admin/               # Admin-specific components
│
├── hooks/
│   ├── useAuth.ts           # Auth state + API calls
│   ├── use-keyboard-shortcuts.ts # F1-F12 handling
│   └── useToast.ts          # Toast notifications
│
├── stores/                  # Zustand (persisted)
│   ├── authStore.ts         # User, tokens, permissions
│   ├── posCartStore.ts      # Cart, payments, customer
│   └── uiStore.ts           # Theme, sidebar, modals
│
├── lib/
│   ├── api.ts               # TanStack Query hooks + API client
│   └── utils.ts             # formatCurrency, cn(), date helpers
│
└── middleware.ts            # Auth protection, security headers
```

### 5.2 State Management Strategy
| State Type | Solution | Persistence |
|------------|----------|-------------|
| **Server State** | TanStack Query (React Query) | Cache (5min stale) |
| **Auth State** | Zustand + httpOnly cookies | localStorage (user) + Cookie (tokens) |
| **POS Cart** | Zustand | localStorage (survive refresh) |
| **UI State** | Zustand | localStorage (theme, sidebar) |
| **Form State** | React Hook Form + Zod | In-memory |

### 5.3 Offline-First Architecture
```typescript
// Service Worker Strategy
const CACHE_STRATEGIES = {
  static: 'cache-first',        // JS, CSS, images, fonts
  api: 'network-first',         // API calls (with offline queue)
  pages: 'stale-while-revalidate' // POS, Admin pages
};

// Background Sync for offline transactions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-transactions') {
    event.waitUntil(syncOfflineTransactions());
  }
});
```

---

## 6. API Design

### 6.1 RESTful Conventions
| Aspect | Convention |
|--------|------------|
| **Base URL** | `/api/v1` |
| **Tenant Context** | Header `x-tenant-id` or subdomain |
| **Auth** | `Authorization: Bearer <access_token>` |
| **Pagination** | `?page=1&limit=20` (cursor for large datasets) |
| **Filtering** | `?field=value&field[gte]=100` |
| **Sorting** | `?sort=createdAt:desc` |
| **Response Envelope** | `{ success: boolean, data: T, meta?: PaginationMeta }` |
| **Error Format** | `{ success: false, error: { code, message, details } }` |

### 6.2 Key Endpoints Summary
```yaml
Auth:
  POST   /auth/login
  POST   /auth/refresh
  POST   /auth/register        # Tenant provisioning
  GET    /auth/me

Tenants:
  GET    /tenants
  POST   /tenants
  GET    /tenants/:id
  PATCH  /tenants/:id
  GET    /tenants/:id/usage    # Billing usage

Outlets:
  GET    /outlets
  POST   /outlets
  GET    /outlets/:id
  PATCH  /outlets/:id
  GET    /outlets/:id/stock    # Real-time stock

Products:
  GET    /products
  POST   /products
  GET    /products/:id
  PATCH  /products/:id
  GET    /products/search?q=   # POS search (optimized)

Stock:
  GET    /stock                # Current stock per outlet
  GET    /stock/low            # Low stock alerts
  POST   /stock/adjust         # Adjustment
  POST   /stock/transfer       # Transfer request
  POST   /stock/take           # Stock take

Transactions:
  POST   /transactions         # Create sale
  GET    /transactions
  GET    /transactions/:id
  POST   /transactions/:id/refund
  POST   /transactions/:id/void
  GET    /transactions/:id/receipt

Customers:
  GET    /customers
  POST   /customers
  GET    /customers/:id
  PATCH  /customers/:id
  GET    /customers/:id/history
  POST   /customers/:id/payment  # Debt payment

Reports:
  GET    /reports/daily
  GET    /reports/sales
  GET    /reports/stock
  GET    /reports/customers
  GET    /reports/tax
  GET    /reports/cash-session
```

---

## 7. Security Architecture

### 7.1 Defense in Depth
```
┌─────────────────────────────────────────────────────────────┐
│                    EDGE (Cloudflare / WAF)                   │
│  DDoS Protection │ Bot Management │ Rate Limiting │ Geo IP  │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                    API GATEWAY (Kong)                        │
│  TLS Termination │ Auth Validation │ Rate Limit │ Routing   │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                    APPLICATION (NestJS)                      │
│  Helmet (Headers) │ CORS │ Input Validation │ RBAC │ Audit  │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                    DATA LAYER                                │
│  RLS (PostgreSQL) │ Prisma Middleware │ Encryption at Rest  │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 Security Headers (Middleware)
```typescript
// middleware.ts
response.headers.set('X-Frame-Options', 'DENY');
response.headers.set('X-Content-Type-Options', 'nosniff');
response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
response.headers.set(
  'Content-Security-Policy',
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' http://localhost:3001 https://api.widya.app;"
);
```

### 7.3 Secrets Management
| Environment | Solution |
|-------------|----------|
| **Development** | `.env` (gitignored) |
| **Staging** | GitHub Environments + Secrets |
| **Production** | HashiCorp Vault / AWS Secrets Manager / Kubernetes Secrets |

---

## 8. Deployment Architecture

### 8.1 Development (Docker Compose)
```yaml
services:
  postgres:  # PostgreSQL 16
  redis:     # Redis 7
  backend:   # NestJS (hot reload)
  frontend:  # Next.js (hot reload)
  pgadmin:   # DB management
  redis-commander: # Redis management
```

### 8.2 Production (Kubernetes)
```yaml
# Key Components
- Namespace: widya-production
- Deployment: backend (HPA: 3-50 replicas)
- Deployment: frontend (HPA: 2-20 replicas)
- StatefulSet: PostgreSQL (Primary + 1 Replica)
- StatefulSet: Redis Cluster (3 Master + 3 Replica)
- Ingress: Kong API Gateway + TLS
- ConfigMap/Secrets: Environment config
- ServiceMonitor: Prometheus scraping
- NetworkPolicy: Zero-trust networking
```

### 8.3 CI/CD Pipeline (GitHub Actions)
```yaml
stages:
  1. lint-and-test:     # ESLint, Prettier, Unit tests, TypeScript
  2. build:             # Docker multi-arch build (amd64, arm64)
  3. security-scan:     # Trivy, Snyk, OWASP dependency check
  4. deploy-staging:    # Auto-deploy to staging on merge to develop
  5. deploy-production: # Manual approval, blue-green deploy
```

---

## 9. Observability

### 9.1 Logging
```typescript
// Structured JSON logging (Pino)
{
  "level": 30,
  "time": 1702345678901,
  "pid": 1234,
  "hostname": "widya-api-1",
  "tenantId": "tenant_abc123",
  "userId": "user_xyz789",
  "traceId": "abc-def-ghi",
  "spanId": "123456",
  "msg": "Transaction created",
  "context": "TransactionsService",
  "data": { "transactionId": "TRX-001", "amount": 150000 }
}
```

### 9.2 Metrics (Prometheus)
| Metric | Type | Description |
|--------|------|-------------|
| `http_requests_total` | Counter | Total HTTP requests by method, path, status |
| `http_request_duration_seconds` | Histogram | Request latency |
| `active_tenants` | Gauge | Current active tenants |
| `transactions_total` | Counter | Transactions by type, outlet |
| `stock_level` | Gauge | Current stock per product/outlet |
| `db_connection_pool` | Gauge | PostgreSQL pool usage |
| `redis_memory_bytes` | Gauge | Redis memory usage |

### 9.3 Tracing (OpenTelemetry)
- **Instrumentation**: Auto-instrument NestJS, Prisma, Redis, HTTP
- **Exporter**: OTLP → Jaeger/Tempo
- **Sampling**: 10% random + 100% errors

### 9.4 Alerting Rules
| Alert | Condition | Severity |
|-------|-----------|----------|
| HighErrorRate | `rate(http_requests_total{status=~"5.."}[5m]) > 0.05` | Critical |
| HighLatency | `histogram_quantile(0.95, http_request_duration_seconds) > 2s` | Warning |
| DiskSpace | `disk_free_bytes / disk_total_bytes < 0.1` | Critical |
| DBConnections | `db_connection_pool / max_connections > 0.8` | Warning |
| TenantProvisioningFailed | `increase(tenant_provisioning_failed_total[1h]) > 0` | Critical |

---

## 10. Architecture Decision Records (ADRs)

| ADR | Title | Status | Date |
|-----|-------|--------|------|
| ADR-001 | Multi-tenant: Shared Schema vs Schema-per-tenant | Accepted | 2024-10-01 |
| ADR-002 | Auth: JWT + Refresh Token vs Session/Cookie | Accepted | 2024-10-01 |
| ADR-003 | Database: PostgreSQL + Prisma vs MongoDB/MikroORM | Accepted | 2024-10-01 |
| ADR-004 | Frontend: Next.js 14 App Router vs Pages Router | Accepted | 2024-11-15 |
| ADR-005 | State: TanStack Query + Zustand vs Redux/SWR | Accepted | 2024-11-15 |
| ADR-006 | Offline: Service Worker + Background Sync vs PWA only | Accepted | 2024-11-20 |
| ADR-007 | Tax: Configurable per-outlet vs Global | Accepted | 2024-11-01 |
| ADR-008 | Deployment: Kubernetes vs VM/EC2 | Accepted | 2024-10-15 |

---

## 11. Scalability Targets

| Dimension | Current Design Limit | Scaling Strategy |
|-----------|---------------------|------------------|
| Tenants per instance | 10,000 | Horizontal (sharding by tenantId) |
| Outlets per tenant | 1,000 | Partition by outletId |
| Concurrent users/tenant | 100 | Stateless API + Redis session |
| Transactions/day/tenant | 10,000 | Read replicas for reports |
| API requests/second | 5,000 | Kong rate limit + HPA |
| Database size | 500GB | Partitioning + Archiving |

---

*Architecture reviewed quarterly. Next review: 2025-03-12.*