# Testing Strategy - Widya v1.2

**Version:** 1.2.0  
**Status:** Production Ready  
**Last Updated:** 2024-12-12

---

## 1. Testing Pyramid

```
                    ┌─────────────┐
                    │   E2E       │  ← Few, High confidence, Slow
                    │  (Playwright)│
                    └──────┬──────┘
                           │
              ┌────────────┼────────────┐
              │            │            │
        ┌─────▼─────┐ ┌────▼────┐ ┌────▼────┐
        │ Integration│ │ Contract│ │  API    │  ← Medium count, Medium speed
        │  (Supertest)│ │ (Pact)  │ │  Tests  │
        └─────┬─────┘ └────┬────┘ └────┬────┘
              │            │            │
       ┌──────▼──────┐ ┌───▼────┐ ┌────▼────┐
       │   Unit      │ │  Unit  │ │  Unit   │  ← Many, Fast, Isolated
       │  (Backend)  │ │(Frontend)│ │(Shared) │
       │   (Jest)    │ │ (Vitest) │ │ (Jest)  │
       └─────────────┘ └────────┘ └─────────┘
```

### Target Distribution
| Test Type | Count Target | Coverage Target | Execution Time |
|-----------|-------------|-----------------|----------------|
| Unit (Backend) | 500+ | > 85% | < 30s |
| Unit (Frontend) | 300+ | > 80% | < 30s |
| Integration | 100+ | Critical paths | < 2min |
| E2E | 20+ | Critical user flows | < 10min |
| Contract | 10+ | API boundaries | < 1min |

---

## 2. Backend Testing (Jest + Supertest)

### 2.1 Configuration

```javascript
// jest.config.js
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: [
    '**/*.(t|j)s',
    '!**/*.spec.ts',
    '!**/*.interface.ts',
    '!**/*.dto.ts',
    '!**/main.ts',
  ],
  coverageDirectory: '../coverage',
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 85,
      lines: 85,
      statements: 85,
    },
  },
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/../test/setup.ts'],
  maxWorkers: '50%',
};
```

### 2.2 Test Setup

```typescript
// test/setup.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/core/prisma/prisma.service';

// Global test app instance
let app: INestApplication;
let prisma: PrismaService;

beforeAll(async () => {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  app = moduleFixture.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();

  prisma = app.get(PrismaService);
  
  // Clean database before tests
  await cleanDatabase();
});

afterAll(async () => {
  await app.close();
});

async function cleanDatabase() {
  const models = ['AuditLog', 'Payment', 'TransactionItem', 'Transaction', 
    'CustomerDebt', 'PointHistory', 'Customer', 'StockMovement', 
    'StockTransfer', 'Stock', 'ProductOutlet', 'Product', 'Category',
    'Outlet', 'CashSession', 'UserTenant', 'Session', 'User', 'TenantSettings', 'Tenant'];
  
  for (const model of models) {
    await (prisma as any)[model.toLowerCase()].deleteMany();
  }
}

export { app, prisma, cleanDatabase };
```

### 2.3 Unit Test Patterns

```typescript
// stock.service.spec.ts
describe('StockService', () => {
  let service: StockService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StockService,
        {
          provide: PrismaService,
          useValue: {
            stock: { findUnique: jest.fn(), update: jest.fn() },
            stockMovement: { create: jest.fn() },
            product: { findUnique: jest.fn() },
            outlet: { findUnique: jest.fn() },
            $transaction: jest.fn((cb) => cb(prisma)),
          },
        },
      ],
    }).compile();

    service = module.get<StockService>(StockService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  describe('adjustStock', () => {
    const tenantId = 'tenant-1';
    const dto = {
      productId: 'prod-1',
      outletId: 'outlet-1',
      quantity: 10,
      type: StockMovementType.IN,
      notes: 'Pembelian baru',
    };

    it('should create stock movement and update stock', async () => {
      // Arrange
      (prisma.product.findUnique as jest.Mock).mockResolvedValue({ id: 'prod-1', tenantId });
      (prisma.outlet.findUnique as jest.Mock).mockResolvedValue({ id: 'outlet-1', tenantId });
      (prisma.stock.findUnique as jest.Mock).mockResolvedValue({ id: 'stock-1', quantity: 5 });
      (prisma.stock.update as jest.Mock).mockResolvedValue({ quantity: 15 });
      (prisma.stockMovement.create as jest.Mock).mockResolvedValue({ id: 'mov-1' });

      // Act
      const result = await service.adjustStock(tenantId, dto);

      // Assert
      expect(result.quantity).toBe(15);
      expect(prisma.stockMovement.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenantId,
          productId: 'prod-1',
          outletId: 'outlet-1',
          type: StockMovementType.IN,
          quantity: 10,
        }),
      });
    });

    it('should throw if product not found', async () => {
      (prisma.product.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.adjustStock(tenantId, dto))
        .rejects.toThrow(NotFoundException);
    });

    it('should throw if product belongs to different tenant', async () => {
      (prisma.product.findUnique as jest.Mock).mockResolvedValue({ 
        id: 'prod-1', 
        tenantId: 'tenant-2' 
      });

      await expect(service.adjustStock(tenantId, dto))
        .rejects.toThrow(ForbiddenException);
    });
  });
});
```

### 2.4 Integration Tests

```typescript
// transactions.integration.spec.ts
describe('TransactionsController (Integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authToken: string;
  let tenantId: string;
  let outletId: string;
  let productId: string;
  let customerId: string;

  beforeAll(async () => {
    // Setup test app (from test/setup.ts)
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);
    
    // Create test data
    const tenant = await prisma.tenant.create({ data: { name: 'Test Tenant', slug: 'test-tenant' } });
    tenantId = tenant.id;
    
    const outlet = await prisma.outlet.create({ data: { tenantId, name: 'Outlet 1', code: 'OUT1' } });
    outletId = outlet.id;
    
    const product = await prisma.product.create({ 
      data: { tenantId, sku: 'TEST-001', name: 'Test Product', basePrice: 10000 } 
    });
    productId = product.id;
    
    await prisma.stock.create({ data: { productId, outletId, quantity: 100 } });
    
    // Login to get token
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'owner@test.com', password: 'password123' });
    authToken = loginRes.body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /transactions', () => {
    it('should create a sale transaction', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('x-tenant-id', tenantId)
        .send({
          outletId,
          items: [{ productId, quantity: 2, unitPrice: 10000 }],
          payments: [{ method: 'CASH', amount: 20000 }],
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.type).toBe('SALE');
      expect(response.body.data.total).toBe(20000);
      
      // Verify stock decreased
      const stock = await prisma.stock.findUnique({ where: { productId_outletId: { productId, outletId } } });
      expect(stock.quantity).toBe(98);
    });

    it('should reject when insufficient stock', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('x-tenant-id', tenantId)
        .send({
          outletId,
          items: [{ productId, quantity: 200, unitPrice: 10000 }], // More than stock
          payments: [{ method: 'CASH', amount: 2000000 }],
        })
        .expect(400);
    });

    it('should calculate tax correctly when enabled', async () => {
      // Enable tax for outlet
      await prisma.tenantSettings.update({
        where: { tenantId },
        data: { taxEnabled: true, taxRate: 11, taxInclusive: false }
      });

      const response = await request(app.getHttpServer())
        .post('/api/v1/transactions')
        .set('Authorization', `Bearer ${authToken}`)
        .set('x-tenant-id', tenantId)
        .send({
          outletId,
          items: [{ productId, quantity: 1, unitPrice: 10000 }],
          payments: [{ method: 'CASH', amount: 11100 }],
        })
        .expect(201);

      expect(response.body.data.taxAmount).toBe(1100); // 11% of 10000
      expect(response.body.data.total).toBe(11100);
    });
  });
});
```

### 2.5 Testing Multi-Tenancy

```typescript
// tenant-isolation.spec.ts
describe('Multi-Tenancy Isolation', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let tokenTenantA: string;
  let tokenTenantB: string;
  let tenantAId: string;
  let tenantBId: string;
  let productAId: string;

  beforeAll(async () => {
    // Setup two tenants with data
    // ... create tenants, outlets, products, auth tokens
  });

  it('should not allow Tenant A to access Tenant B products', async () => {
    // Tenant A tries to access Tenant B's product
    const response = await request(app.getHttpServer())
      .get(`/api/v1/products/${productAId}`)
      .set('Authorization', `Bearer ${tokenTenantB}`)
      .set('x-tenant-id', tenantBId)
      .expect(404); // Not found (not forbidden - security by obscurity)
  });

  it('should not leak Tenant A data in Tenant B list', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${tokenTenantB}`)
      .set('x-tenant-id', tenantBId)
      .expect(200);

    expect(response.body.data).not.toContainEqual(
      expect.objectContaining({ id: productAId })
    );
  });

  it('should enforce tenant isolation in stock movements', async () => {
    // Tenant B tries to create stock movement for Tenant A's product
    const response = await request(app.getHttpServer())
      .post('/api/v1/stock/adjust')
      .set('Authorization', `Bearer ${tokenTenantB}`)
      .set('x-tenant-id', tenantBId)
      .send({
        productId: productAId, // Belongs to Tenant A
        outletId: outletBId,
        quantity: 10,
        type: 'IN',
      })
      .expect(404); // Product not found in Tenant B
  });
});
```

---

## 3. Frontend Testing (Vitest + React Testing Library)

### 3.1 Configuration

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
    },
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

### 3.2 Test Setup

```typescript
// test/setup.ts
import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock Next.js router
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

// Mock Zustand stores
vi.mock('@/stores/authStore', () => ({
  useAuthStore: vi.fn(() => ({
    user: { id: '1', fullName: 'Test User', email: 'test@test.com' },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
  })),
}));

// Mock TanStack Query
vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(({ queryFn }) => ({ data: undefined, isLoading: false, error: null })),
  useMutation: vi.fn(({ mutationFn }) => ({ mutate: vi.fn(), isLoading: false })),
  QueryClientProvider: ({ children }) => children,
}));

// Mock next-themes
vi.mock('next-themes', () => ({
  ThemeProvider: ({ children }) => children,
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}));
```

### 3.3 Component Tests

```typescript
// ProductSearch.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProductSearch } from '@/components/pos/ProductSearch';

describe('ProductSearch', () => {
  const mockOnSelect = vi.fn();
  const mockProducts = [
    { id: '1', name: 'Beras Premium 5kg', sku: 'BRG-001', basePrice: 75000, totalStock: 50 },
    { id: '2', name: 'Minyak Goreng 1L', sku: 'MGK-001', basePrice: 18500, totalStock: 100 },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true, data: mockProducts }),
    });
  });

  it('renders search input', () => {
    render(<ProductSearch onSelect={mockOnSelect} />);
    
    const input = screen.getByPlaceholderText(/cari produk/i);
    expect(input).toBeInTheDocument();
  });

  it('shows results when typing', async () => {
    render(<ProductSearch onSelect={mockOnSelect} />);
    
    const input = screen.getByPlaceholderText(/cari produk/i);
    fireEvent.change(input, { target: { value: 'beras' } });
    
    await waitFor(() => {
      expect(screen.getByText('Beras Premium 5kg')).toBeInTheDocument();
    });
  });

  it('calls onSelect when product clicked', async () => {
    render(<ProductSearch onSelect={mockOnSelect} />);
    
    const input = screen.getByPlaceholderText(/cari produk/i);
    fireEvent.change(input, { target: { value: 'beras' } });
    
    await waitFor(() => {
      const productButton = screen.getByText('Beras Premium 5kg').closest('button');
      fireEvent.click(productButton!);
      expect(mockOnSelect).toHaveBeenCalledWith(mockProducts[0]);
    });
  });

  it('shows loading state', async () => {
    let resolveFetch: Function;
    global.fetch = vi.fn(() => new Promise(resolve => { resolveFetch = resolve; }));
    
    render(<ProductSearch onSelect={mockOnSelect} />);
    
    const input = screen.getByPlaceholderText(/cari produk/i);
    fireEvent.change(input, { target: { value: 'beras' } });
    
    expect(screen.getByRole('status')).toBeInTheDocument(); // Spinner
    
    resolveFetch({
      ok: true,
      json: () => Promise.resolve({ success: true, data: mockProducts }),
    });
    
    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
  });
});
```

```typescript
// CartItem.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { CartItem } from '@/components/pos/CartItem';
import { usePOSCartStore } from '@/stores/posCartStore';

vi.mock('@/stores/posCartStore');

describe('CartItem', () => {
  const mockItem = {
    id: 'item-1',
    productId: 'prod-1',
    productName: 'Beras Premium 5kg',
    variantName: '5kg',
    price: 75000,
    quantity: 2,
    discount: 0,
    discountType: 'NONE',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (usePOSCartStore as any).mockReturnValue({
      updateQuantity: vi.fn(),
      removeItem: vi.fn(),
      setDiscount: vi.fn(),
    });
  });

  it('renders product name and price', () => {
    render(<CartItem item={mockItem} onUpdateQty={vi.fn()} onRemove={vi.fn()} onDiscount={vi.fn()} />);
    
    expect(screen.getByText('Beras Premium 5kg')).toBeInTheDocument();
    expect(screen.getByText('(5kg)')).toBeInTheDocument();
    expect(screen.getByText('Rp 75.000')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument(); // Quantity
  });

  it('updates quantity on button click', () => {
    const updateQuantity = vi.fn();
    render(<CartItem item={mockItem} onUpdateQty={updateQuantity} onRemove={vi.fn()} onDiscount={vi.fn()} />);
    
    const incrementBtn = screen.getByRole('button', { name: /tambah/i });
    fireEvent.click(incrementBtn);
    
    expect(updateQuantity).toHaveBeenCalledWith('item-1', 3);
  });

  it('shows discount badge when applied', () => {
    const itemWithDiscount = { ...mockItem, discount: 10, discountType: 'PERCENT' };
    render(<CartItem item={itemWithDiscount} onUpdateQty={vi.fn()} onRemove={vi.fn()} onDiscount={vi.fn()} />);
    
    expect(screen.getByText('-10%')).toBeInTheDocument();
  });

  it('removes item on delete button', () => {
    const removeItem = vi.fn();
    render(<CartItem item={mockItem} onUpdateQty={vi.fn()} onRemove={removeItem} onDiscount={vi.fn()} />);
    
    const deleteBtn = screen.getByRole('button', { name: /hapus/i });
    fireEvent.click(deleteBtn);
    
    expect(removeItem).toHaveBeenCalledWith('item-1');
  });
});
```

### 3.4 Hook Tests

```typescript
// useKeyboardShortcuts.test.ts
import { renderHook, act } from '@testing-library/react';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';

describe('useKeyboardShortcuts', () => {
  it('registers and executes shortcuts', () => {
    const handleF1 = vi.fn();
    const handleF2 = vi.fn();

    renderHook(() => useKeyboardShortcuts([
      { key: 'f1', action: handleF1, description: 'Bayar' },
      { key: 'f2', action: handleF2, description: 'Pelanggan' },
    ]));

    // Simulate F1 key press
    act(() => {
      const event = new KeyboardEvent('keydown', { key: 'F1' });
      document.dispatchEvent(event);
    });

    expect(handleF1).toHaveBeenCalledTimes(1);
    expect(handleF2).not.toHaveBeenCalled();
  });

  it('prevents default for registered shortcuts', () => {
    const handleF1 = vi.fn();
    renderHook(() => useKeyboardShortcuts([{ key: 'f1', action: handleF1 }]));

    const preventDefault = vi.fn();
    act(() => {
      const event = new KeyboardEvent('keydown', { key: 'F1' });
      event.preventDefault = preventDefault;
      document.dispatchEvent(event);
    });

    expect(preventDefault).toHaveBeenCalled();
  });

  it('cleans up on unmount', () => {
    const handleF1 = vi.fn();
    const { unmount } = renderHook(() => useKeyboardShortcuts([{ key: 'f1', action: handleF1 }]));
    
    unmount();
    
    act(() => {
      const event = new KeyboardEvent('keydown', { key: 'F1' });
      document.dispatchEvent(event);
    });

    expect(handleF1).not.toHaveBeenCalled();
  });
});
```

---

## 4. E2E Testing (Playwright)

### 4.1 Configuration

```typescript
// playwright.config.ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
```

### 4.2 Test Helpers

```typescript
// tests/e2e/helpers/auth.ts
import { Page } from '@playwright/test';

export async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.fill('[name="email"]', email);
  await page.fill('[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForURL('/pos');
}

export async function logout(page: Page) {
  await page.click('[data-testid="user-menu"]');
  await page.click('[data-testid="logout"]');
  await page.waitForURL('/login');
}
```

```typescript
// tests/e2e/helpers/pos.ts
import { Page } from '@playwright/test';

export async function addProductToCart(page: Page, productName: string) {
  // Search for product
  await page.fill('[placeholder*="Cari produk"]', productName);
  await page.waitForSelector(`text=${productName}`);
  await page.click(`text=${productName}`);
}

export async function completePayment(page: Page, method: 'CASH' | 'QRIS' | 'CARD') {
  // Press F1 to open payment
  await page.keyboard.press('F1');
  
  if (method === 'CASH') {
    await page.fill('[placeholder="Jumlah bayar"]', '50000');
    await page.click('text=Bayar');
  } else if (method === 'QRIS') {
    await page.click('text=QRIS');
    await page.click('text=Bayar');
  }
  
  await page.waitForSelector('text=Transaksi Berhasil');
}
```

### 4.3 Critical Flow Tests

```typescript
// tests/e2e/pos-flow.spec.ts
import { test, expect } from '@playwright/test';
import { login, addProductToCart, completePayment } from './helpers';

test.describe('POS Critical Flows', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'kasir@demo.widya.app', 'Cashier123!');
  });

  test('Complete cash transaction', async ({ page }) => {
    // Add products
    await addProductToCart(page, 'Beras Premium 5kg');
    await addProductToCart(page, 'Minyak Goreng 1L');
    
    // Verify cart
    await expect(page.locator('text=Beras Premium 5kg')).toBeVisible();
    await expect(page.locator('text=Minyak Goreng 1L')).toBeVisible();
    await expect(page.locator('text=Rp 93.500')).toBeVisible(); // Total
    
    // Complete payment
    await completePayment(page, 'CASH');
    
    // Verify success
    await expect(page.locator('text=Transaksi Berhasil')).toBeVisible();
    await expect(page.locator('text=TRX-')).toBeVisible(); // Receipt number
  });

  test('Split payment (Cash + QRIS)', async ({ page }) => {
    await addProductToCart(page, 'Beras Premium 5kg'); // 75.000
    
    // Open payment
    await page.keyboard.press('F1');
    
    // Select split payment
    await page.click('text=Split Payment');
    await page.fill('[placeholder="Tunai"]', '50000');
    await page.click('text=QRIS');
    await page.fill('[placeholder="QRIS"]', '25000');
    await page.click('text=Bayar');
    
    await expect(page.locator('text=Transaksi Berhasil')).toBeVisible();
  });

  test('Customer with credit/debt', async ({ page }) => {
    // Add product
    await addProductToCart(page, 'Minyak Goreng 1L'); // 18.500
    
    // Select customer (F2)
    await page.keyboard.press('F2');
    await page.fill('[placeholder*="Cari"]', 'Ibu Siti');
    await page.click('text=Ibu Siti');
    
    // Pay with credit (F1)
    await page.keyboard.press('F1');
    await page.click('text=Credit/Hutang');
    await page.click('text=Bayar');
    
    await expect(page.locator('text=Transaksi Berhasil')).toBeVisible();
    // Verify debt increased
    await page.keyboard.press('F2');
    await expect(page.locator('text=Rp 18.500')).toBeVisible(); // Debt amount
  });

  test('Refund transaction', async ({ page }) => {
    // First create a transaction
    await addProductToCart(page, 'Telur Ayam 1kg');
    await completePayment(page, 'CASH');
    
    // Get receipt number
    const receiptText = await page.locator('text=TRX-').textContent();
    const receiptNumber = receiptText?.match(/TRX-\d+/)?.[0];
    
    // Go to admin to refund (would need admin login)
    // For now verify receipt exists
    expect(receiptNumber).toBeTruthy();
  });
});
```

```typescript
// tests/e2e/admin-flow.spec.ts
import { test, expect } from '@playwright/test';
import { login } from './helpers/auth';

test.describe('Admin Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'owner@demo.widya.app', 'Owner123!');
    await page.goto('/admin');
  });

  test('Dashboard shows stats', async ({ page }) => {
    await expect(page.locator('text=Total Pelanggan')).toBeVisible();
    await expect(page.locator('text=Produk Aktif')).toBeVisible();
    await expect(page.locator('text=Penjualan Bulan Ini')).toBeVisible();
    await expect(page.locator('text=Transaksi Hari Ini')).toBeVisible();
  });

  test('Navigate to Products tab', async ({ page }) => {
    await page.click('text=Produk');
    await expect(page.locator('text=Kelola Produk')).toBeVisible();
    await expect(page.locator('text=Tambah Produk')).toBeVisible();
  });

  test('Create new product', async ({ page }) => {
    await page.click('text=Produk');
    await page.click('text=Tambah Produk');
    
    await page.fill('[name="name"]', 'Test Product E2E');
    await page.fill('[name="sku"]', 'E2E-001');
    await page.fill('[name="basePrice"]', '25000');
    await page.fill('[name="category"]', 'Test Category');
    
    await page.click('text=Simpan');
    
    await expect(page.locator('text=Test Product E2E')).toBeVisible();
  });

  test('Tax settings toggle', async ({ page }) => {
    await page.click('text=Pengaturan');
    
    // Verify tax section exists
    await expect(page.locator('text=Pengaturan Pajak (PPN)')).toBeVisible();
    
    // Toggle tax
    const taxCheckbox = page.locator('#taxEnabled');
    const isChecked = await taxCheckbox.isChecked();
    
    await taxCheckbox.click();
    await expect(taxCheckbox).toBeChecked({ checked: !isChecked });
  });
});
```

---

## 5. Contract Testing (Pact)

### 5.1 Provider (Backend) Test

```typescript
// tests/contract/transactions.provider.spec.ts
import { Verifier } from '@pact-foundation/pact';
import { app } from '../../test/setup';

describe('Transactions API Contract', () => {
  it('validates against consumer contracts', async () => {
    const verifier = new Verifier({
      provider: 'WidyaBackend',
      providerBaseUrl: 'http://localhost:3001',
      pactUrls: ['../pacts/frontend-transactions.json'],
      stateHandlers: {
        'a transaction exists': async () => {
          // Setup test data
        },
      },
    });

    await verifier.verifyProvider();
  });
});
```

### 5.2 Consumer (Frontend) Test

```typescript
// tests/contract/transactions.consumer.spec.ts
import { Pact } from '@pact-foundation/pact';
import { TransactionsApi } from '@/lib/api';

const provider = new Pact({
  consumer: 'WidyaFrontend',
  provider: 'WidyaBackend',
  port: 1234,
  logLevel: 'warn',
});

describe('Transactions API Consumer', () => {
  beforeAll(() => provider.setup());
  afterAll(() => provider.finalize());

  it('creates a transaction', async () => {
    await provider.addInteraction({
      state: 'valid product and outlet exist',
      uponReceiving: 'a request to create a sale transaction',
      withRequest: {
        method: 'POST',
        path: '/api/v1/transactions',
        headers: {
          'Authorization': 'Bearer token',
          'x-tenant-id': 'tenant-1',
          'Content-Type': 'application/json',
        },
        body: {
          outletId: 'outlet-1',
          items: [{ productId: 'prod-1', quantity: 2, unitPrice: 10000 }],
          payments: [{ method: 'CASH', amount: 20000 }],
        },
      },
      willRespondWith: {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
        body: {
          success: true,
          data: {
            id: 'TRX-123',
            type: 'SALE',
            total: 20000,
            status: 'COMPLETED',
          },
        },
      },
    });

    const api = new TransactionsApi(provider.mockService.baseUrl);
    const result = await api.createTransaction({
      outletId: 'outlet-1',
      items: [{ productId: 'prod-1', quantity: 2, unitPrice: 10000 }],
      payments: [{ method: 'CASH', amount: 20000 }],
    });

    expect(result.success).toBe(true);
    expect(result.data.total).toBe(20000);
  });
});
```

---

## 6. Performance Testing

### 6.1 Load Testing (k6)

```javascript
// tests/load/pos-load.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 100 },  // Ramp up
    { duration: '5m', target: 100 },  // Stay at 100 users
    { duration: '2m', target: 200 },  // Ramp up
    { duration: '5m', target: 200 },  // Stay at 200 users
    { duration: '2m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests < 500ms
    http_req_failed: ['rate<0.01'],   // Error rate < 1%
  },
};

const BASE_URL = 'http://localhost:3001/api/v1';
const TENANT_ID = 'tenant-load-test';
const TOKEN = 'test-token';

export default function () {
  const headers = {
    'Authorization': `Bearer ${TOKEN}`,
    'x-tenant-id': TENANT_ID,
    'Content-Type': 'application/json',
  };

  // 1. Search products (read-heavy)
  const searchRes = http.get(`${BASE_URL}/products/search?q=beras`, { headers });
  check(searchRes, { 'search status 200': (r) => r.status === 200 });

  // 2. Create transaction (write-heavy)
  const transactionRes = http.post(`${BASE_URL}/transactions`, JSON.stringify({
    outletId: 'outlet-1',
    items: [{ productId: 'prod-1', quantity: 1, unitPrice: 10000 }],
    payments: [{ method: 'CASH', amount: 10000 }],
  }), { headers });
  check(transactionRes, { 'transaction status 201': (r) => r.status === 201 });

  sleep(1);
}
```

```bash
# Run load test
k6 run tests/load/pos-load.js

# With custom options
k6 run --vus 50 --duration 30s tests/load/pos-load.js
```

---

## 7. CI/CD Integration

### 7.1 GitHub Actions Workflow

```yaml
# .github/workflows/test.yml
name: Test Suite

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  backend-unit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: docker-compose up -d postgres redis
      - run: cd apps/backend && npm run db:migrate
      - run: cd apps/backend && npm run test:cov
      - uses: codecov/codecov-action@v3
        with:
          directory: ./apps/backend/coverage

  frontend-unit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: cd apps/frontend && npm run test:cov
      - uses: codecov/codecov-action@v3
        with:
          directory: ./apps/frontend/coverage

  backend-integration:
    runs-on: ubuntu-latest
    needs: backend-unit
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: docker-compose up -d
      - run: cd apps/backend && npm run test:e2e

  frontend-e2e:
    runs-on: ubuntu-latest
    needs: frontend-unit
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: cd apps/frontend && npm run build
      - run: cd apps/frontend && npm run test:e2e

  contract-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: docker-compose up -d
      - run: cd apps/backend && npm run test:contract
      - run: cd apps/frontend && npm run test:contract

  load-test:
    runs-on: ubuntu-latest
    if: github.event_name == 'schedule' || github.event_name == 'workflow_dispatch'
    steps:
      - uses: actions/checkout@v4
      - uses: grafana/k6-action@v0.2
        with:
          filename: tests/load/pos-load.js
```

---

## 8. Test Data Management

### 8.1 Factory Pattern (Backend)

```typescript
// test/factories/tenant.factory.ts
import { faker } from '@faker-js/faker';
import { PrismaService } from '../../src/core/prisma/prisma.service';

export class TenantFactory {
  constructor(private prisma: PrismaService) {}

  async create(overrides: Partial<TenantCreateInput> = {}) {
    return this.prisma.tenant.create({
      data: {
        name: faker.company.name(),
        slug: faker.internet.domainWord().toLowerCase(),
        status: 'ACTIVE',
        plan: 'PROFESSIONAL',
        ...overrides,
      },
    });
  }

  async createWithOutlet(overrides = {}) {
    const tenant = await this.create(overrides.tenant);
    const outlet = await this.prisma.outlet.create({
      data: {
        tenantId: tenant.id,
        name: 'Main Outlet',
        code: 'MAIN',
        isMain: true,
        ...overrides.outlet,
      },
    });
    return { tenant, outlet };
  }
}
```

### 8.2 Test Database Seeding

```typescript
// test/seeds/integration.seed.ts
export async function seedIntegrationTestData(prisma: PrismaService) {
  // Clean existing
  await cleanDatabase(prisma);

  // Create tenant
  const tenant = await prisma.tenant.create({
    data: {
      name: 'Integration Test Tenant',
      slug: 'integration-test',
      status: 'ACTIVE',
      plan: 'ENTERPRISE',
    },
  });

  // Create outlets
  const outlet1 = await prisma.outlet.create({
    data: { tenantId: tenant.id, name: 'Cabang Utama', code: 'CU01', isMain: true },
  });
  const outlet2 = await prisma.outlet.create({
    data: { tenantId: tenant.id, name: 'Cabang Sudirman', code: 'CS01' },
  });

  // Create categories
  const catBeras = await prisma.category.create({
    data: { tenantId: tenant.id, name: 'Beras', slug: 'beras' },
  });
  const catMinyak = await prisma.category.create({
    data: { tenantId: tenant.id, name: 'Minyak', slug: 'minyak' },
  });

  // Create products with stock
  const beras = await prisma.product.create({
    data: {
      tenantId: tenant.id,
      categoryId: catBeras.id,
      sku: 'BRG-PRM-5KG',
      name: 'Beras Premium 5kg',
      basePrice: 75000,
      costPrice: 65000,
    },
  });
  await prisma.stock.create({
    data: { productId: beras.id, outletId: outlet1.id, quantity: 100, minStock: 10 },
  });
  await prisma.stock.create({
    data: { productId: beras.id, outletId: outlet2.id, quantity: 50, minStock: 10 },
  });

  // Create users
  const owner = await prisma.user.create({
    data: {
      email: 'owner@integration.test',
      passwordHash: await hash('password123'),
      fullName: 'Test Owner',
    },
  });
  await prisma.userTenant.create({
    data: {
      userId: owner.id,
      tenantId: tenant.id,
      roleId: 'OWNER',
      outletId: outlet1.id,
      isDefault: true,
    },
  });

  return { tenant, outlet1, outlet2, beras };
}
```

---

## 9. Quality Gates

### 9.1 Pull Request Requirements

| Gate | Threshold | Enforcement |
|------|-----------|-------------|
| Unit Test Coverage (Backend) | ≥ 85% | Required |
| Unit Test Coverage (Frontend) | ≥ 80% | Required |
| Integration Tests | All pass | Required |
| E2E Tests | All pass | Required |
| TypeScript Compilation | No errors | Required |
| ESLint | No errors | Required |
| Prettier | Formatted | Required |
| Bundle Size (Frontend) | < 500KB gzipped | Warning |
| Dependency Vulnerabilities | 0 Critical/High | Required |

### 9.2 Release Checklist

- [ ] All tests passing in CI
- [ ] Coverage thresholds met
- [ ] No critical/high vulnerabilities
- [ ] Performance benchmarks within limits
- [ ] Documentation updated
- [ ] CHANGELOG.md updated
- [ ] Version bumped
- [ ] Database migrations tested on staging
- [ ] Rollback plan documented

---

*Testing strategy reviewed quarterly. Next review: 2025-03-12.*