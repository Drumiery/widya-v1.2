# Development Guide - Widya v1.2

**Version:** 1.2.0  
**Status:** Production Ready  
**Last Updated:** 2024-12-12

---

## 1. Getting Started

### 1.1 Prerequisites

```bash
# Required tools
node --version      # >= 20.0.0
npm --version       # >= 9.0.0
docker --version    # >= 24.0.0
docker-compose --version  # >= 2.0.0
git --version       # >= 2.40.0

# Recommended
pnpm --version      # >= 8.0.0 (faster installs)
```

### 1.2 Initial Setup

```bash
# 1. Clone repository
git clone https://github.com/Drumiery/widya-v1.2.git
cd widya-v1.2

# 2. Install dependencies (uses npm workspaces)
npm install

# 3. Setup environment files
cp .env.example .env
cp apps/backend/.env.example apps/backend/.env
cp apps/frontend/.env.example apps/frontend/.env.local

# 4. Start infrastructure
docker-compose up -d postgres redis

# 5. Run database migrations
cd apps/backend
npm run db:migrate

# 6. Seed development data
npm run db:seed

# 7. Start development servers (in separate terminals)
# Terminal 1 - Backend
cd apps/backend && npm run start:dev

# Terminal 2 - Frontend
cd apps/frontend && npm run dev
```

### 1.3 Verify Installation

| Service | URL | Expected |
|---------|-----|----------|
| Backend API | http://localhost:3001/health | `{"status":"ok"}` |
| Swagger Docs | http://localhost:3001/api/docs | Swagger UI |
| Frontend | http://localhost:3000 | Login page |
| pgAdmin | http://localhost:5050 | Admin UI |
| Redis Commander | http://localhost:8081 | Redis UI |

---

## 2. Project Structure

```
widya-v1.2/
├── .github/
│   └── workflows/          # CI/CD pipelines
├── apps/
│   ├── backend/            # NestJS API
│   │   ├── src/
│   │   │   ├── core/       # Platform core (auth, tenant, rbac, billing, audit)
│   │   │   ├── modules/    # Domain modules (products, stock, transactions, etc)
│   │   │   ├── config/     # Configuration
│   │   │   └── prisma/     # Database client & seed
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   ├── test/           # E2E tests
│   │   └── Dockerfile*
│   └── frontend/           # Next.js 14
│       ├── src/
│       │   ├── app/        # App Router pages
│       │   ├── components/ # React components
│       │   ├── hooks/      # Custom hooks
│       │   ├── stores/     # Zustand stores
│       │   └── lib/        # Utilities, API client
│       ├── public/         # Static assets
│       └── Dockerfile*
├── packages/               # Shared packages (monorepo)
│   ├── shared-types/
│   ├── shared-utils/
│   └── api-contracts/
├── prisma/                 # Root schema (if needed)
├── docker-compose.yml      # Development
├── docker-compose.prod.yml # Production
├── turbo.json              # Turborepo config
├── .env.example
├── README.md
└── docs/                   # Documentation
```

---

## 3. Development Workflow

### 3.1 Git Workflow (GitHub Flow)

```bash
# 1. Create feature branch from main
git checkout main
git pull origin main
git checkout -b feature/your-feature-name

# 2. Make changes with conventional commits
git add .
git commit -m "feat: add multi-payment support for POS"

# 3. Push and create PR
git push origin feature/your-feature-name
# Open PR on GitHub

# 4. After review & CI pass, squash merge to main
```

### 3.2 Commit Convention (Conventional Commits)

| Type | Description | Example |
|------|-------------|---------|
| `feat:` | New feature | `feat: add stock transfer between outlets` |
| `fix:` | Bug fix | `fix: correct tax calculation for inclusive pricing` |
| `docs:` | Documentation | `docs: update API spec for customer endpoints` |
| `style:` | Formatting | `style: format code with prettier` |
| `refactor:` | Code restructuring | `refactor: extract payment service from transaction module` |
| `test:` | Tests | `test: add unit tests for stock adjustment` |
| `chore:` | Maintenance | `chore: upgrade dependencies` |
| `perf:` | Performance | `perf: optimize product search query` |
| `ci:` | CI/CD | `ci: add docker build to workflow` |

### 3.3 Branch Naming

| Pattern | Example |
|---------|---------|
| `feature/<short-description>` | `feature/stock-transfer-approval` |
| `fix/<issue-number>-<short-description>` | `fix/123-tax-calculation-error` |
| `refactor/<component>-<short-description>` | `refactor/auth-refresh-token-logic` |
| `chore/<task>` | `chore/update-dependencies` |
| `release/v<version>` | `release/v1.2.0` |

---

## 4. Backend Development (NestJS)

### 4.1 Running the Backend

```bash
cd apps/backend

# Development with hot reload
npm run start:dev

# Debug mode (port 9229)
npm run start:debug

# Production build
npm run build
npm run start:prod
```

### 4.2 Code Generation (CLI)

```bash
# Generate new module
nest g module modules/new-module

# Generate controller
nest g controller modules/new-module

# Generate service
nest g service modules/new-module

# Generate DTO
nest g class modules/new-module/dto/create-new-module.dto

# Generate guard
nest g guard core/auth/guards/new-guard

# Generate interceptor
nest g interceptor core/common/interceptors/new-interceptor

# Generate pipe
nest g pipe core/common/pipes/new-pipe
```

### 4.3 Database Operations

```bash
# Generate migration from schema changes
npm run db:migrate:dev -- --name "add_field_to_product"

# Apply pending migrations
npm run db:migrate

# Reset database (DANGEROUS - dev only)
npm run db:reset

# Seed database
npm run db:seed

# Open Prisma Studio
npm run db:studio

# Generate Prisma Client (after schema changes)
npm run db:generate
```

### 4.4 Creating a New Domain Module

```typescript
// 1. Create module structure
apps/backend/src/modules/inventory/
├── inventory.module.ts
├── inventory.controller.ts
├── inventory.service.ts
├── dto/
│   ├── create-inventory.dto.ts
│   ├── update-inventory.dto.ts
│   └── inventory-query.dto.ts
├── entities/
│   └── inventory.entity.ts
└── inventory.module.ts

// 2. Register in app.module.ts
@Module({
  imports: [
    // ... other modules
    InventoryModule,
  ],
})
export class AppModule {}

// 3. Add to tenant-scoped Prisma middleware (auto-handled via tenantId)
```

### 4.5 Adding a New API Endpoint

```typescript
// Controller
@Controller('inventory')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
@Roles(UserRole.OWNER, UserRole.MANAGER)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  @ApiOperation({ summary: 'Get inventory list' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  async findAll(
    @CurrentTenant() tenantId: string,
    @Query() query: InventoryQueryDto,
  ) {
    return this.inventoryService.findAll(tenantId, query);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentTenant() tenantId: string,
    @CurrentUser() user: UserPayload,
    @Body() dto: CreateInventoryDto,
  ) {
    return this.inventoryService.create(tenantId, user.id, dto);
  }
}
```

---

## 5. Frontend Development (Next.js 14)

### 5.1 Running the Frontend

```bash
cd apps/frontend

# Development with hot reload
npm run dev

# Production build
npm run build
npm run start

# Type checking
npm run type-check

# Linting
npm run lint
npm run lint:fix
```

### 5.2 Project Structure Details

```
src/
├── app/
│   ├── (auth)/           # Auth layout group (no sidebar)
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   └── layout.tsx
│   ├── (pos)/            # POS layout group
│   │   ├── pos/page.tsx  # Main POS interface
│   │   └── layout.tsx    # POS providers
│   ├── (admin)/          # Admin layout group
│   │   ├── admin/page.tsx # Admin Dashboard
│   │   └── layout.tsx    # Sidebar + providers
│   ├── api/              # API routes (proxy)
│   ├── layout.tsx        # Root layout
│   ├── page.tsx          # Landing redirect
│   └── globals.css       # Tailwind + CSS vars
├── components/
│   ├── ui/               # Radix UI primitives (Button, Card, etc)
│   ├── pos/              # POS-specific components
│   └── admin/            # Admin-specific components
├── hooks/
│   ├── useAuth.ts        # Auth state + API
│   ├── useKeyboardShortcuts.ts # F1-F12
│   └── useToast.ts       # Notifications
├── stores/               # Zustand (persisted)
│   ├── authStore.ts
│   ├── posCartStore.ts
│   └── uiStore.ts
└── lib/
    ├── api.ts            # TanStack Query hooks
    └── utils.ts          # Helpers
```

### 5.3 Adding a New Page

```typescript
// 1. Create page file
// src/app/(admin)/admin/reports/page.tsx

'use client';

import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function ReportsPage() {
  const { user } = useAuth();
  
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Laporan</h1>
        <p className="text-muted-foreground">Kelola laporan toko</p>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader><CardTitle>Penjualan Harian</CardTitle></CardHeader>
          <CardContent>
            <Button className="w-full" onClick={() => router.push('/reports/daily')}>
              Lihat Laporan
            </Button>
          </CardContent>
        </Card>
        {/* More cards */}
      </div>
    </div>
  );
}
```

### 5.4 Adding a New API Hook

```typescript
// src/lib/api.ts

// 1. Add to API client
export const api = {
  // ... existing
  reports: {
    daily: (params: DailyReportParams) => 
      get<DailyReportResponse>('/reports/daily', { params }),
    sales: (params: SalesReportParams) => 
      get<SalesReportResponse>('/reports/sales', { params }),
  },
};

// 2. Add TanStack Query hook
export function useDailyReport(params: DailyReportParams) {
  return useQuery({
    queryKey: ['reports', 'daily', params],
    queryFn: () => api.reports.daily(params),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// 3. Use in component
const { data, isLoading } = useDailyReport({ date: '2024-12-12' });
```

### 5.5 State Management Patterns

```typescript
// Zustand store (stores/newStore.ts)
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface NewState {
  items: Item[];
  addItem: (item: Item) => void;
  removeItem: (id: string) => void;
}

export const useNewStore = create<NewState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (item) => set((state) => ({ items: [...state.items, item] })),
      removeItem: (id) => set((state) => ({ 
        items: state.items.filter(i => i.id !== id) 
      })),
    }),
    {
      name: 'widya-new-store',
      partialize: (state) => ({ items: state.items }), // Only persist items
    }
  )
);
```

---

## 6. Testing

### 6.1 Backend Tests

```bash
cd apps/backend

# Unit tests
npm run test

# Watch mode
npm run test:watch

# Coverage report
npm run test:cov

# E2E tests
npm run test:e2e

# Debug E2E
npm run test:e2e:debug
```

### 6.2 Frontend Tests

```bash
cd apps/frontend

# Unit tests (Vitest)
npm run test

# Watch mode
npm run test:watch

# Coverage
npm run test:cov

# E2E tests (Playwright)
npm run test:e2e

# E2E with UI
npm run test:e2e:ui
```

### 6.3 Writing Tests

```typescript
// Backend Unit Test (Jest)
describe('StockService', () => {
  let service: StockService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [StockService, PrismaService],
    }).compile();

    service = module.get(StockService);
    prisma = module.get(PrismaService);
  });

  it('should adjust stock and create movement', async () => {
    // Arrange
    const tenantId = 'tenant-1';
    const dto = { productId: 'prod-1', outletId: 'outlet-1', quantity: 10, type: 'IN' };

    // Act
    const result = await service.adjustStock(tenantId, dto);

    // Assert
    expect(result.quantity).toBe(10);
    expect(prisma.stockMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ type: 'IN' }) })
    );
  });
});

// Frontend Unit Test (Vitest + RTL)
describe('ProductSearch', () => {
  it('renders search results', async () => {
    render(<ProductSearch onSelect={vi.fn()} />);
    
    const input = screen.getByPlaceholderText(/cari produk/i);
    fireEvent.change(input, { target: { value: 'beras' } });
    
    await waitFor(() => {
      expect(screen.getByText('Beras Premium 5kg')).toBeInTheDocument();
    });
  });
});
```

---

## 7. Code Quality

### 7.1 Linting & Formatting

```bash
# Backend
cd apps/backend
npm run lint          # ESLint
npm run lint:fix      # Auto-fix
npm run format        # Prettier

# Frontend
cd apps/frontend
npm run lint
npm run lint:fix
npm run format
```

### 7.2 Pre-commit Hooks (Husky)

```bash
# Installed automatically on npm install
# Runs on every commit:
# 1. lint-staged (ESLint + Prettier on staged files)
# 2. TypeScript compilation check
# 3. Unit tests (if configured)

# Skip hooks (emergency only)
git commit --no-verify -m "chore: emergency fix"
```

### 7.3 TypeScript Configuration

```json
// tsconfig.json (root)
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "baseUrl": ".",
    "paths": {
      "@/*": ["apps/*/src/*"],
      "@widya/shared-types/*": ["packages/shared-types/src/*"]
    }
  }
}
```

---

## 8. Debugging

### 8.1 Backend Debugging

```bash
# VS Code launch.json
{
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Debug NestJS",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "start:debug"],
      "port": 9229,
      "autoAttachChildProcesses": true,
      "cwd": "${workspaceFolder}/apps/backend"
    }
  ]
}
```

### 8.2 Frontend Debugging

```bash
# VS Code launch.json
{
  "configurations": [
    {
      "type": "chrome",
      "request": "launch",
      "name": "Debug Next.js",
      "url": "http://localhost:3000",
      "webRoot": "${workspaceFolder}/apps/frontend"
    }
  ]
}
```

### 8.3 Database Debugging

```bash
# Prisma Studio (visual DB browser)
cd apps/backend && npm run db:studio

# Direct SQL queries
docker-compose exec postgres psql -U postgres -d widya

# Query analysis
EXPLAIN ANALYZE SELECT * FROM "Transaction" WHERE "tenantId" = 'xxx';
```

---

## 9. Common Tasks

### 9.1 Add New Enum Value

```prisma
// 1. Update schema.prisma
enum TransactionType {
  SALE
  REFUND
  VOID
  EXCHANGE  // New value
}

// 2. Generate migration
npm run db:migrate:dev -- --name "add_exchange_transaction_type"

// 3. Update TypeScript enums (if separate)
// 4. Update validation DTOs
// 5. Update frontend types
```

### 9.2 Add New Configuration Setting

```typescript
// 1. Update TenantSettings model in schema.prisma
model TenantSettings {
  // ...
  enableNewFeature Boolean @default(false)
}

// 2. Generate migration
// 3. Update settings page in frontend
// 4. Add to settings API endpoint
```

### 9.3 Add New Report

```typescript
// 1. Backend: Create report service method
async generateCustomReport(tenantId: string, params: CustomReportParams) {
  // Query logic
  return { data: ..., meta: ... };
}

// 2. Backend: Add endpoint
@Get('reports/custom')
async getCustomReport(@CurrentTenant() tenantId: string, @Query() params) {}

// 3. Frontend: Add API hook
// 4. Frontend: Add report card to admin dashboard
```

---

## 10. Performance Profiling

```bash
# Backend profiling
cd apps/backend
npm run start:dev -- --inspect
# Open chrome://inspect

# Frontend profiling
cd apps/frontend
npm run dev
# Open React DevTools Profiler

# Database profiling
# Enable query logging in Prisma
export DEBUG="prisma:query"
npm run start:dev
```

---

## 11. Troubleshooting

| Issue | Solution |
|-------|----------|
| `Cannot find module '@prisma/client'` | Run `npm run db:generate` in backend |
| `Port 3000/3001 already in use` | Kill process: `lsof -ti:3000 | xargs kill -9` |
| `Database connection failed` | Check Docker: `docker-compose ps`, verify `.env` |
| `Prisma migration failed` | Check migration file, fix SQL, run `npx prisma migrate resolve` |
| `Frontend not updating` | Clear `.next` cache: `rm -rf apps/frontend/.next` |
| `TypeScript errors in IDE` | Restart TS Server: `Cmd+Shift+P` → "TypeScript: Restart TS Server" |
| `Husky pre-commit fails` | Run `npm run lint:fix` and `npm run format` manually |

---

*Development guide updated with each release. See CHANGELOG.md for version history.*