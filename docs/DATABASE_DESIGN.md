# Database Design - Widya v1.2

**Version:** 1.2.0  
**Status:** Production Ready  
**Last Updated:** 2024-12-12

---

## 1. Design Principles

| Principle | Implementation |
|-----------|----------------|
| **Multi-Tenant First** | Every entity has `tenantId` + composite indexes |
| **Audit Trail** | All mutations logged via Prisma middleware + AuditLog table |
| **Soft Delete** | `deletedAt` timestamp, excluded by default via middleware |
| **Type Safety** | Prisma schema as single source of truth |
| **Performance** | Strategic indexes, read replicas for reporting |
| **Extensibility** | JSON fields for flexible attributes |

---

## 2. Complete Schema (Prisma)

```prisma
// ============================================
// ENUMS
// ============================================
enum TenantStatus {
  ACTIVE
  SUSPENDED
  TRIAL
  EXPIRED
}

enum UserRole {
  SUPERADMIN
  OWNER
  MANAGER
  CASHIER
  ACCOUNTANT
  VIEWER
}

enum TransactionType {
  SALE
  REFUND
  VOID
}

enum TransactionStatus {
  PENDING
  COMPLETED
  CANCELLED
  REFUNDED
  PARTIALLY_REFUNDED
}

enum PaymentMethod {
  CASH
  QRIS
  CARD
  TRANSFER
  EWALLET
  CREDIT
  OTHER
}

enum StockMovementType {
  IN
  OUT
  ADJUSTMENT
  TRANSFER_IN
  TRANSFER_OUT
  STOCK_TAKE
}

enum StockTransferStatus {
  PENDING
  APPROVED
  SHIPPED
  RECEIVED
  CANCELLED
}

enum CustomerTier {
  REGULAR
  SILVER
  GOLD
  PLATINUM
  VIP
}

enum DebtStatus {
  OPEN
  PARTIAL
  PAID
  OVERDUE
  WRITE_OFF
}

enum BillingPlan {
  FREE
  STARTER
  PROFESSIONAL
  ENTERPRISE
}

enum BillingStatus {
  ACTIVE
  PAST_DUE
  CANCELLED
  TRIALING
}

enum AuditAction {
  CREATE
  UPDATE
  DELETE
  LOGIN
  LOGOUT
  EXPORT
  IMPORT
}

// ============================================
// PLATFORM CORE MODELS
// ============================================

model Tenant {
  id          String       @id @default(cuid())
  name        String
  slug        String       @unique
  domain      String?      @unique // Custom domain
  status      TenantStatus @default(ACTIVE)
  plan        BillingPlan  @default(FREE)
  planExpires DateTime?
  settings    Json?        // Tenant-level config
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt
  deletedAt   DateTime?

  // Relations
  outlets     Outlet[]
  users       UserTenant[]
  products    Product[]
  categories  Category[]
  customers   Customer[]
  transactions Transaction[]
  stockMovements StockMovement[]
  stockTransfers StockTransfer[] @relation("StockTransferSource")
  stockTransfersReceived StockTransfer[] @relation("StockTransferDestination")
  reports     Report[]
  settings    TenantSettings?
  auditLogs   AuditLog[]
  billing     BillingSubscription?

  @@index([slug])
  @@index([domain])
  @@index([status])
}

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  passwordHash String
  fullName     String
  phone        String?
  avatar       String?
  isActive     Boolean  @default(true)
  lastLoginAt  DateTime?
  mfaEnabled   Boolean  @default(false)
  mfaSecret    String?
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  deletedAt    DateTime?

  // Relations
  tenants      UserTenant[]
  auditLogs    AuditLog[]
  sessions     Session[]

  @@index([email])
  @@index([isActive])
}

model UserTenant {
  userId     String
  tenantId   String
  roleId     String
  outletId   String?       // Outlet scoping for cashiers
  isDefault  Boolean       @default(false)
  createdAt  DateTime      @default(now())

  user       User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  tenant     Tenant        @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  role       Role          @relation(fields: [roleId], references: [id])
  outlet     Outlet?       @relation(fields: [outletId], references: [id])

  @@id([userId, tenantId])
  @@index([tenantId, roleId])
  @@index([tenantId, outletId])
}

model Role {
  id          String   @id @default(cuid())
  name        UserRole @unique
  description String?
  permissions Json     // Permission matrix
  isSystem    Boolean  @default(false)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  users       UserTenant[]

  @@index([name])
}

model Session {
  id           String   @id @default(cuid())
  userId       String
  token        String   @unique
  refreshToken String   @unique
  ipAddress    String?
  userAgent    String?
  expiresAt    DateTime
  createdAt    DateTime @default(now())

  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([token])
  @@index([refreshToken])
  @@index([expiresAt])
}

// ============================================
// OUTLET & SETTINGS
// ============================================

model Outlet {
  id          String   @id @default(cuid())
  tenantId    String
  name        String
  code        String   // Short code for receipts
  address     String?
  phone       String?
  email       String?
  isActive    Boolean  @default(true)
  isMain      Boolean  @default(false)
  settings    Json?    // Outlet-specific overrides
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  deletedAt   DateTime?

  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  users       UserTenant[]
  products    ProductOutlet[]
  stock       Stock[]
  transactions Transaction[]
  stockMovements StockMovement[]
  stockTransfersOut StockTransfer[] @relation("StockTransferSource")
  stockTransfersIn StockTransfer[] @relation("StockTransferDestination")
  cashSessions CashSession[]
  reports     Report[]

  @@unique([tenantId, code])
  @@index([tenantId, isActive])
}

model TenantSettings {
  tenantId           String   @id
  tenant             Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  
  // Tax
  taxEnabled         Boolean  @default(false)
  taxRate            Float    @default(11) // Percentage
  taxInclusive       Boolean  @default(false)
  taxNumber          String?  // NPWP
  
  // Receipt
  receiptHeader      String?  @default("TOKO WIDYA")
  receiptFooter      String?  @default("Terima kasih telah berbelanja")
  receiptLogo        String?  // URL
  receiptShowQR      Boolean  @default(true)
  
  // Printer
  printerType        String   @default("THERMAL_80") // THERMAL_58, THERMAL_80, A4, NONE
  printerIp          String?
  printerPort        Int?
  autoPrint          Boolean  @default(true)
  
  // Numbering
  transactionPrefix  String   @default("TRX")
  invoicePrefix      String   @default("INV")
  creditNotePrefix   String   @default("CN")
  numberingFormat    String   @default("YYYYMMDD-####") // Date + Sequence
  
  // Currency
  currency           String   @default("IDR")
  locale             String   @default("id-ID")
  
  // Features
  enableLoyalty      Boolean  @default(true)
  enableCredit       Boolean  @default(true)
  enableStockTransfer Boolean @default(true)
  
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
}

// ============================================
// PRODUCTS & CATALOG
// ============================================

model Category {
  id        String   @id @default(cuid())
  tenantId  String
  parentId  String?
  name      String
  slug      String
  image     String?
  sortOrder Int      @default(0)
  isActive  Boolean  @default(true)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  deletedAt DateTime?

  tenant    Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  parent    Category? @relation("CategoryHierarchy", fields: [parentId], references: [id])
  children  Category[] @relation("CategoryHierarchy")
  products  Product[]

  @@unique([tenantId, slug])
  @@index([tenantId, parentId])
  @@index([tenantId, isActive])
}

model Product {
  id          String   @id @default(cuid())
  tenantId    String
  categoryId  String?
  sku         String
  barcode     String?
  name        String
  description String?
  basePrice   Decimal  @db.Decimal(15,2)
  costPrice   Decimal? @db.Decimal(15,2) // HPP
  weight      Decimal? @db.Decimal(10,3) // kg
  unit        String   @default("PCS") // PCS, KG, L, M, BOX
  isActive    Boolean  @default(true)
  isVariant   Boolean  @default(false)
  parentId    String?  // For variants
  attributes  Json?    // Flexible attributes (color, size, etc)
  images      String[] // Array of URLs
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  deletedAt   DateTime?

  tenant      Tenant     @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  category    Category?  @relation(fields: [categoryId], references: [id])
  parent      Product?   @relation("ProductVariants", fields: [parentId], references: [id])
  variants    Product[]  @relation("ProductVariants")
  outlets     ProductOutlet[]
  stock       Stock[]
  transactionItems TransactionItem[]

  @@unique([tenantId, sku])
  @@unique([tenantId, barcode])
  @@index([tenantId, categoryId])
  @@index([tenantId, isActive])
  @@index([tenantId, name])
  @@index([tenantId, barcode])
}

model ProductOutlet {
  id            String   @id @default(cuid())
  productId     String
  outletId      String
  price         Decimal  @db.Decimal(15,2) // Override price per outlet
  costPrice     Decimal? @db.Decimal(15,2) // Override cost per outlet
  isActive      Boolean  @default(true)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  product       Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  outlet        Outlet   @relation(fields: [outletId], references: [id], onDelete: Cascade)

  @@unique([productId, outletId])
  @@index([outletId, isActive])
}

model Stock {
  id        String   @id @default(cuid())
  productId String
  outletId  String
  quantity  Int      @default(0)
  reserved  Int      @default(0) // Reserved for orders
  minStock  Int      @default(10)
  maxStock  Int?     // Optional max for reorder
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  outlet    Outlet   @relation(fields: [outletId], references: [id], onDelete: Cascade)

  @@unique([productId, outletId])
  @@index([outletId, quantity])
  @@index([outletId, minStock])
}

// ============================================
// STOCK MOVEMENTS
// ============================================

model StockMovement {
  id          String            @id @default(cuid())
  tenantId    String
  outletId    String
  productId   String
  variantId   String?
  type        StockMovementType
  quantity    Int               // Positive for IN, Negative for OUT
  reference   String?           // Transaction ID, Transfer ID, Adjustment ID
  notes       String?
  unitCost    Decimal?          @db.Decimal(15,2) // For valuation
  createdBy   String
  createdAt   DateTime          @default(now())

  tenant      Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  outlet      Outlet      @relation(fields: [outletId], references: [id], onDelete: Cascade)
  product     Product     @relation(fields: [productId], references: [id], onDelete: Cascade)
  variant     Product?    @relation(fields: [variantId], references: [id])

  @@index([tenantId, createdAt])
  @@index([tenantId, outletId, type])
  @@index([tenantId, productId, createdAt])
  @@index([tenantId, reference])
}

model StockTransfer {
  id            String              @id @default(cuid())
  tenantId      String
  sourceOutletId String
  destOutletId  String
  status        StockTransferStatus @default(PENDING)
  requestedBy   String
  approvedBy    String?
  approvedAt    DateTime?
  shippedAt     DateTime?
  receivedBy    String?
  receivedAt    DateTime?
  notes         String?
  items         Json                // Array of {productId, variantId, quantity}
  createdAt     DateTime            @default(now())
  updatedAt     DateTime            @updatedAt

  tenant        Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  sourceOutlet  Outlet      @relation("StockTransferSource", fields: [sourceOutletId], references: [id])
  destOutlet    Outlet      @relation("StockTransferDestination", fields: [destOutletId], references: [id])

  @@index([tenantId, status])
  @@index([tenantId, sourceOutletId, createdAt])
  @@index([tenantId, destOutletId, createdAt])
}

// ============================================
// TRANSACTIONS (POS)
// ============================================

model Transaction {
  id              String            @id @default(cuid())
  tenantId        String
  outletId        String
  userId          String
  customerId      String?
  type            TransactionType   @default(SALE)
  status          TransactionStatus @default(COMPLETED)
  subtotal        Decimal           @db.Decimal(15,2)
  taxAmount       Decimal           @db.Decimal(15,2)
  discountAmount  Decimal           @db.Decimal(15,2)
  discountType    String?           // PERCENT, AMOUNT
  discountReason  String?
  total           Decimal           @db.Decimal(15,2)
  paidAmount      Decimal           @db.Decimal(15,2)
  changeAmount    Decimal           @db.Decimal(15,2)
  roundingAmount  Decimal           @db.Decimal(15,2) @default(0)
  notes           String?
  referenceId     String?           // For refund/void reference
  heldAt          DateTime?         // For suspended transactions
  completedAt     DateTime?
  createdAt       DateTime          @default(now())
  updatedAt       DateTime          @updatedAt
  deletedAt       DateTime?

  tenant          Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  outlet          Outlet      @relation(fields: [outletId], references: [id], onDelete: Cascade)
  user            User        @relation(fields: [userId], references: [id])
  customer        Customer?   @relation(fields: [customerId], references: [id])
  items           TransactionItem[]
  payments        Payment[]

  @@index([tenantId, outletId, createdAt])
  @@index([tenantId, userId, createdAt])
  @@index([tenantId, customerId, createdAt])
  @@index([tenantId, type, status])
  @@index([tenantId, referenceId])
}

model TransactionItem {
  id            String   @id @default(cuid())
  transactionId String
  productId     String
  variantId     String?
  productName   String   // Snapshot at transaction time
  variantName   String?
  sku           String
  barcode       String?
  quantity      Int
  unitPrice     Decimal  @db.Decimal(15,2)
  costPrice     Decimal? @db.Decimal(15,2)
  discount      Decimal  @db.Decimal(15,2) @default(0)
  discountType  String?  // PERCENT, AMOUNT
  taxRate       Decimal  @db.Decimal(5,2) @default(0)
  taxAmount     Decimal  @db.Decimal(15,2) @default(0)
  subtotal      Decimal  @db.Decimal(15,2)
  total         Decimal  @db.Decimal(15,2)
  notes         String?

  transaction   Transaction @relation(fields: [transactionId], references: [id], onDelete: Cascade)
  product       Product     @relation(fields: [productId], references: [id])
  variant       Product?    @relation(fields: [variantId], references: [id])

  @@index([transactionId])
  @@index([productId])
}

model Payment {
  id            String       @id @default(cuid())
  transactionId String
  method        PaymentMethod
  amount        Decimal      @db.Decimal(15,2)
  reference     String?      // QRIS ID, Card last 4, Transfer ref
  metadata      Json?        // Gateway response, etc
  createdAt     DateTime     @default(now())

  transaction   Transaction  @relation(fields: [transactionId], references: [id], onDelete: Cascade)

  @@index([transactionId])
  @@index([method])
}

// ============================================
// CUSTOMERS & LOYALTY
// ============================================

model Customer {
  id              String       @id @default(cuid())
  tenantId        String
  outletId        String?      // Primary outlet
  code            String       // Auto-generated: CUST-0001
  name            String
  phone           String?
  email           String?
  address         String?
  npwp            String?      // For tax invoice
  dateOfBirth     DateTime?
  gender          String?      // M, F, O
  tier            CustomerTier @default(REGULAR)
  points          Int          @default(0)
  totalSpent      Decimal      @db.Decimal(15,2) @default(0)
  visitCount      Int          @default(0)
  lastVisitAt     DateTime?
  creditLimit     Decimal      @db.Decimal(15,2) @default(0)
  isActive        Boolean      @default(true)
  notes           String?
  metadata        Json?        // Custom fields
  createdAt       DateTime     @default(now())
  updatedAt       DateTime     @updatedAt
  deletedAt       DateTime?

  tenant          Tenant       @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  outlet          Outlet?      @relation(fields: [outletId], references: [id])
  transactions    Transaction[]
  debts           CustomerDebt[]
  pointHistory    PointHistory[]

  @@unique([tenantId, code])
  @@unique([tenantId, phone])
  @@unique([tenantId, email])
  @@index([tenantId, tier])
  @@index([tenantId, isActive])
  @@index([tenantId, name])
}

model CustomerDebt {
  id            String      @id @default(cuid())
  tenantId      String
  customerId    String
  transactionId String?    // Original transaction
  type          String     // SALE, ADJUSTMENT, PAYMENT
  amount        Decimal    @db.Decimal(15,2)
  paidAmount    Decimal    @db.Decimal(15,2) @default(0)
  status        DebtStatus @default(OPEN)
  dueDate       DateTime?
  notes         String?
  createdAt     DateTime   @default(now())
  updatedAt     DateTime   @updatedAt

  tenant        Tenant     @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  customer      Customer   @relation(fields: [customerId], references: [id], onDelete: Cascade)
  transaction   Transaction? @relation(fields: [transactionId], references: [id])

  @@index([tenantId, customerId, status])
  @@index([tenantId, dueDate])
  @@index([tenantId, status])
}

model PointHistory {
  id          String   @id @default(cuid())
  tenantId    String
  customerId  String
  type        String   // EARN, REDEEM, EXPIRE, ADJUST
  points      Int
  balance     Int      // Running balance
  reference   String?  // Transaction ID
  notes       String?
  createdAt   DateTime @default(now())

  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  customer    Customer @relation(fields: [customerId], references: [id], onDelete: Cascade)

  @@index([tenantId, customerId, createdAt])
}

// ============================================
// CASH MANAGEMENT
// ============================================

model CashSession {
  id              String   @id @default(cuid())
  tenantId        String
  outletId        String
  userId          String
  openedAt        DateTime @default(now())
  closedAt        DateTime?
  openingFloat    Decimal  @db.Decimal(15,2) @default(0)
  expectedCash    Decimal  @db.Decimal(15,2) @default(0)
  actualCash      Decimal? @db.Decimal(15,2)
  discrepancy     Decimal  @db.Decimal(15,2) @default(0)
  notes           String?
  status          String   @default(OPEN) // OPEN, CLOSED, DISCREPANCY
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  tenant          Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  outlet          Outlet   @relation(fields: [outletId], references: [id], onDelete: Cascade)
  user            User     @relation(fields: [userId], references: [id])

  @@index([tenantId, outletId, openedAt])
  @@index([tenantId, status])
}

// ============================================
// REPORTS & ANALYTICS
// ============================================

model Report {
  id          String   @id @default(cuid())
  tenantId    String
  outletId    String?
  type        String   // DAILY_SALES, STOCK, TAX, CASH_SESSION, CUSTOMER
  name        String
  parameters  Json     // Filters used
  data        Json     // Cached result
  generatedAt DateTime @default(now())
  generatedBy String
  expiresAt   DateTime?

  tenant      Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  outlet      Outlet?  @relation(fields: [outletId], references: [id])

  @@index([tenantId, type, generatedAt])
  @@index([tenantId, outletId, type])
}

// ============================================
// BILLING & SUBSCRIPTIONS
// ============================================

model BillingSubscription {
  id              String        @id @default(cuid())
  tenantId        String        @unique
  plan            BillingPlan
  status          BillingStatus @default(ACTIVE)
  currentPeriodStart DateTime
  currentPeriodEnd   DateTime
  cancelAtPeriodEnd  Boolean     @default(false)
  trialEnd           DateTime?
  midtransId         String?     // Payment gateway subscription ID
  xenditId           String?
  createdAt          DateTime    @default(now())
  updatedAt          DateTime    @updatedAt

  tenant             Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  @@index([status])
  @@index([currentPeriodEnd])
}

model BillingInvoice {
  id              String   @id @default(cuid())
  tenantId        String
  subscriptionId  String
  amount          Decimal  @db.Decimal(15,2)
  taxAmount       Decimal  @db.Decimal(15,2)
  total           Decimal  @db.Decimal(15,2)
  status          String   @default(PENDING) // PENDING, PAID, FAILED, REFUNDED
  periodStart     DateTime
  periodEnd       DateTime
  paidAt          DateTime?
  midtransId      String?
  xenditId        String?
  pdfUrl          String?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  @@index([tenantId, createdAt])
  @@index([status])
}

// ============================================
// AUDIT & COMPLIANCE
// ============================================

model AuditLog {
  id          String      @id @default(cuid())
  tenantId    String
  userId      String?
  action      AuditAction
  entityType  String      // Model name
  entityId    String?
  oldData     Json?
  newData     Json?
  ipAddress   String?
  userAgent   String?
  metadata    Json?
  createdAt   DateTime    @default(now())

  tenant      Tenant      @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  user        User?       @relation(fields: [userId], references: [id])

  @@index([tenantId, createdAt])
  @@index([tenantId, entityType, entityId])
  @@index([tenantId, userId, createdAt])
  @@index([tenantId, action])
}

// ============================================
// SYSTEM
// ============================================

model SystemSetting {
  key         String   @id
  value       Json
  description String?
  isPublic    Boolean  @default(false) // Can be read by frontend
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model WebhookEvent {
  id          String   @id @default(cuid())
  tenantId    String?
  eventType   String   // payment.paid, subscription.cancelled, etc
  payload     Json
  status      String   @default(PENDING) // PENDING, PROCESSED, FAILED
  attempts    Int      @default(0)
  lastError   String?
  processedAt DateTime?
  createdAt   DateTime @default(now())

  @@index([tenantId, eventType, status])
  @@index([status, attempts])
}
```

---

## 3. Indexing Strategy

### 3.1 Multi-Tenant Query Patterns
```sql
-- Critical: All tenant queries filter by tenantId FIRST
-- Composite indexes support common query patterns:

-- Product search by tenant + name/sku/barcode
CREATE INDEX idx_product_tenant_search ON "Product" ("tenantId", "name");
CREATE INDEX idx_product_tenant_sku ON "Product" ("tenantId", "sku");
CREATE INDEX idx_product_tenant_barcode ON "Product" ("tenantId", "barcode");
CREATE INDEX idx_product_tenant_category ON "Product" ("tenantId", "categoryId");

-- Transaction queries by tenant + date range
CREATE INDEX idx_transaction_tenant_date ON "Transaction" ("tenantId", "outletId", "createdAt" DESC);
CREATE INDEX idx_transaction_tenant_user ON "Transaction" ("tenantId", "userId", "createdAt" DESC);
CREATE INDEX idx_transaction_tenant_customer ON "Transaction" ("tenantId", "customerId", "createdAt" DESC);

-- Stock queries by tenant + outlet
CREATE INDEX idx_stock_tenant_outlet_qty ON "Stock" ("tenantId", "outletId", "quantity");
CREATE INDEX idx_stock_tenant_outlet_min ON "Stock" ("tenantId", "outletId", "minStock");

-- Stock movements for audit trail
CREATE INDEX idx_stock_movement_tenant_date ON "StockMovement" ("tenantId", "createdAt" DESC);
CREATE INDEX idx_stock_movement_tenant_outlet_type ON "StockMovement" ("tenantId", "outletId", "type");
CREATE INDEX idx_stock_movement_tenant_product ON "StockMovement" ("tenantId", "productId", "createdAt" DESC);
CREATE INDEX idx_stock_movement_tenant_reference ON "StockMovement" ("tenantId", "reference");
```

### 3.2 Partitioning (Future Scale)
```sql
-- For high-volume tenants, partition by month
CREATE TABLE "Transaction_2024_12" PARTITION OF "Transaction"
  FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');

-- Archive old partitions to cold storage
```

---

## 4. Migration Strategy

### 4.1 Naming Convention
```
{migration_number}_{description}_{timestamp}
Example: 20241212000001_add_tax_fields_to_outlet
```

### 4.2 Safe Migration Practices
```bash
# 1. Always backup before migration
pg_dump -h localhost -U postgres widya > backup_$(date +%Y%m%d).sql

# 2. Run migration in transaction (Prisma default)
npx prisma migrate deploy

# 3. Verify data integrity
npx prisma db seed  # If seed needed

# 4. Rollback plan
npx prisma migrate resolve --rolled-back "migration_name"
```

### 4.3 Seed Data for Demo
```typescript
// prisma/seed.ts
async function main() {
  // 1. Create Super Admin
  // 2. Create Demo Tenant
  // 3. Create Default Roles
  // 4. Create Demo Outlet
  // 5. Create Sample Products (Beras, Minyak, Telur, Mie)
  // 6. Create Sample Customers
  // 7. Create Default Settings (Tax 11%, Thermal 80mm)
}
```

---

## 5. Data Retention & Archiving

| Data Type | Retention | Archive Strategy |
|-----------|-----------|------------------|
| Transactions | 7 years (tax law) | Monthly partition → S3/Glacier |
| Stock Movements | 5 years | Yearly partition → S3 |
| Audit Logs | 7 years | Monthly partition → S3 |
| Reports | 3 years | Generated on-demand, cache 24h |
| Sessions | 30 days | Auto-cleanup job |
| Webhook Events | 90 days | Auto-cleanup job |

---

## 6. Performance Optimization

### 6.1 Connection Pooling
```yaml
# PgBouncer config
pool_mode = transaction
max_client_conn = 1000
default_pool_size = 25
min_pool_size = 5
reserve_pool_size = 5
```

### 6.2 Read Replicas for Reporting
```typescript
// Prisma read replica client
const prismaRead = new PrismaClient({
  datasources: {
    db: { url: process.env.DATABASE_READ_REPLICA_URL }
  }
});

// Use for reports, analytics
const reportData = await prismaRead.$queryRaw`SELECT ...`;
```

### 6.3 Caching Strategy
| Data | Cache TTL | Invalidation |
|------|-----------|--------------|
| Product catalog | 5 min | On product update |
| Stock levels | 30 sec | On stock movement |
| Tenant settings | 10 min | On settings update |
| Reports | 1 hour | On demand regeneration |
| User permissions | 5 min | On role change |

---

*Database schema version: 1.2.0. Managed via Prisma Migrate.*