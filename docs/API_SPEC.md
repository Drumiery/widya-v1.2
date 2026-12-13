# API Specification - Widya v1.2

**Version:** 1.2.0  
**Status:** Production Ready  
**Last Updated:** 2024-12-12  
**Base URL:** `https://api.widya.app/api/v1`  
**Specification:** OpenAPI 3.1.0

---

## 1. Overview

This document describes the RESTful API for Widya v1.2 Multi-Tenant Retail POS Platform.

### 1.1 Authentication

All API endpoints (except auth) require:

```
Authorization: Bearer <access_token>
x-tenant-id: <tenant_id>          # Required for all tenant-scoped endpoints
```

### 1.2 Rate Limiting

| Tier | Limit | Window |
|------|-------|--------|
| **Global** | 100 req | 1 minute |
| **Auth** | 5 req | 5 minutes |
| **Register** | 3 req | 1 hour |
| **Transactions** | 30 req | 1 minute |
| **Reports/Export** | 10 req | 1 hour |

### 1.3 Response Format

```json
// Success
{
  "success": true,
  "data": { ... },
  "meta": { "page": 1, "limit": 20, "total": 100 }
}

// Error
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid input",
    "details": [{ "field": "email", "message": "Invalid email format" }]
  }
}
```

### 1.4 HTTP Status Codes

| Code | Description |
|------|-------------|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 422 | Unprocessable Entity |
| 429 | Too Many Requests |
| 500 | Internal Server Error |

---

## 2. Authentication Endpoints

### 2.1 Login

```http
POST /auth/login
Content-Type: application/json

{
  "email": "owner@demo.widya.app",
  "password": "Owner123!",
  "rememberMe": false
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJSUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJSUzI1NiIs...", // Also set as httpOnly cookie
    "user": {
      "id": "usr_abc123",
      "email": "owner@demo.widya.app",
      "fullName": "Budi Santoso",
      "role": "OWNER",
      "permissions": ["transactions:create", "products:read", ...]
    },
    "tenant": {
      "id": "tn_abc123",
      "name": "Toko Makmur Jaya",
      "slug": "toko-makmur",
      "plan": "PROFESSIONAL"
    }
  }
}
```

### 2.2 Refresh Token

```http
POST /auth/refresh
Cookie: refreshToken=eyJhbGciOiJSUzI1NiIs...
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJSUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJSUzI1NiIs..."
  }
}
```

### 2.3 Register (Tenant Provisioning)

```http
POST /auth/register
Content-Type: application/json

{
  "email": "owner@newstore.com",
  "password": "SecurePass123!",
  "fullName": "Ahmad Owner",
  "phone": "081234567890",
  "tenantSlug": "toko-ahmad",
  "outletName": "Cabang Utama"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "accessToken": "...",
    "refreshToken": "...",
    "user": { "id": "usr_new123", "email": "...", "fullName": "...", "role": "OWNER" },
    "tenant": { "id": "tn_new123", "name": "Ahmad's Store", "slug": "toko-ahmad", "plan": "FREE" },
    "outlet": { "id": "out_new123", "name": "Cabang Utama", "code": "MAIN" }
  }
}
```

### 2.4 Get Current User

```http
GET /auth/me
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 2.5 Logout

```http
POST /auth/logout
Authorization: Bearer <token>
Cookie: refreshToken=...
```

---

## 3. Tenant Management

### 3.1 List Tenants (Superadmin)

```http
GET /tenants?page=1&limit=20&status=ACTIVE
Authorization: Bearer <superadmin_token>
```

### 3.2 Get Tenant

```http
GET /tenants/{id}
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 3.3 Update Tenant

```http
PATCH /tenants/{id}
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "name": "Toko Makmur Jaya Baru",
  "domain": "toko-makmur.com"
}
```

### 3.4 Get Tenant Usage (Billing)

```http
GET /tenants/{id}/usage
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

---

## 4. Outlets

### 4.1 List Outlets

```http
GET /outlets?page=1&limit=20&isActive=true
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 4.2 Create Outlet

```http
POST /outlets
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "name": "Cabang Sudirman",
  "code": "SUD",
  "address": "Jl. Sudirman No. 456, Jakarta",
  "phone": "021-5556667",
  "isMain": false
}
```

### 4.3 Get Outlet

```http
GET /outlets/{id}
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 4.4 Update Outlet

```http
PATCH /outlets/{id}
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "name": "Cabang Sudirman Baru",
  "settings": {
    "taxEnabled": true,
    "taxRate": 11,
    "printerIp": "192.168.1.100"
  }
}
```

---

## 5. Products

### 5.1 List Products

```http
GET /products?page=1&limit=20&categoryId=cat_123&search=beras&isActive=true
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "prod_abc123",
      "sku": "BRG-PRM-5KG",
      "barcode": "8999999123456",
      "name": "Beras Premium 5kg",
      "description": "Beras kualitas premium",
      "basePrice": "75000.00",
      "costPrice": "65000.00",
      "unit": "PCS",
      "category": { "id": "cat_123", "name": "Beras" },
      "variants": [],
      "totalStock": 150,
      "isActive": true,
      "createdAt": "2024-12-01T10:00:00Z"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 50 }
}
```

### 5.2 Create Product

```http
POST /products
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "categoryId": "cat_123",
  "sku": "BRG-PRM-5KG",
  "barcode": "8999999123456",
  "name": "Beras Premium 5kg",
  "description": "Beras kualitas premium grade A",
  "basePrice": 75000,
  "costPrice": 65000,
  "unit": "PCS",
  "variants": [
    { "name": "5kg", "sku": "BRG-PRM-5KG", "price": 75000, "attributes": { "weight": "5kg" } }
  ],
  "outletPrices": [
    { "outletId": "out_123", "price": 75000 },
    { "outletId": "out_456", "price": 77000 }
  ]
}
```

### 5.3 Product Search (POS Optimized)

```http
GET /products/search?q=beras&limit=10
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

---

## 6. Stock Management

### 6.1 Current Stock

```http
GET /stock?outletId=out_123&page=1&limit=50
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "productId": "prod_abc123",
      "productName": "Beras Premium 5kg",
      "sku": "BRG-PRM-5KG",
      "quantity": 150,
      "reserved": 10,
      "available": 140,
      "minStock": 20,
      "maxStock": 500,
      "outletId": "out_123",
      "outletName": "Cabang Utama",
      "lastMovement": "2024-12-12T10:30:00Z"
    }
  ]
}
```

### 6.2 Low Stock Alerts

```http
GET /stock/low?outletId=out_123
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 6.3 Stock Adjustment

```http
POST /stock/adjust
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "productId": "prod_abc123",
  "outletId": "out_123",
  "quantity": 10,
  "type": "IN",              // IN, OUT, ADJUSTMENT
  "notes": "Pembelian baru dari supplier",
  "reference": "PO-20241212-001"
}
```

### 6.4 Stock Transfer

```http
POST /stock/transfer
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "sourceOutletId": "out_123",
  "destOutletId": "out_456",
  "items": [
    { "productId": "prod_abc123", "quantity": 20 },
    { "productId": "prod_def456", "quantity": 10 }
  ],
  "notes": "Transfer stok ke cabang Sudirman"
}
```

---

## 7. Transactions (POS)

### 7.1 Create Sale Transaction

```http
POST /transactions
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "outletId": "out_123",
  "customerId": "cust_abc123",
  "items": [
    {
      "productId": "prod_abc123",
      "variantId": "var_123",
      "quantity": 2,
      "unitPrice": 75000,
      "discount": 0,
      "discountType": "NONE"
    }
  ],
  "payments": [
    { "method": "CASH", "amount": 150000 },
    { "method": "QRIS", "amount": 50000 }
  ],
  "discountAmount": 0,
  "discountType": "NONE",
  "notes": "Pembelian rutin"
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "id": "TRX-20241212-0001",
    "type": "SALE",
    "status": "COMPLETED",
    "subtotal": "150000.00",
    "taxAmount": "16500.00",
    "discountAmount": "0.00",
    "total": "166500.00",
    "paidAmount": "200000.00",
    "changeAmount": "33500.00",
    "items": [...],
    "payments": [...],
    "createdAt": "2024-12-12T14:30:00Z",
    "receiptNumber": "TRX-20241212-0001"
  }
}
```

### 7.2 List Transactions

```http
GET /transactions?page=1&limit=20&outletId=out_123&startDate=2024-12-01&endDate=2024-12-12&type=SALE
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 7.3 Get Transaction Detail

```http
GET /transactions/{id}
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 7.4 Refund Transaction

```http
POST /transactions/{id}/refund
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "amount": 50000,
  "reason": "Barang rusak",
  "items": [
    { "transactionItemId": "item_123", "quantity": 1 }
  ]
}
```

### 7.5 Void Transaction

```http
POST /transactions/{id}/void
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "reason": "Kesalahan input"
}
```

### 7.6 Get Receipt

```http
GET /transactions/{id}/receipt
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

---

## 8. Customers

### 8.1 List Customers

```http
GET /customers?page=1&limit=20&search=ahmad&tier=GOLD
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 8.2 Create Customer

```http
POST /customers
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "name": "Ibu Siti",
  "phone": "081234567801",
  "email": "siti@email.com",
  "address": "Jl. Mawar No. 10",
  "npwp": "12.345.678.9-012.345",
  "dateOfBirth": "1980-05-15",
  "creditLimit": 5000000
}
```

### 8.3 Get Customer

```http
GET /customers/{id}
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 8.4 Customer Debt Payment

```http
POST /customers/{id}/payment
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "amount": 100000,
  "method": "CASH",
  "notes": "Cicilan hutang bulan ini"
}
```

---

## 9. Reports

### 9.1 Daily Sales Report

```http
GET /reports/daily?date=2024-12-12&outletId=out_123
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

**Response:**
```json
{
  "success": true,
  "data": {
    "date": "2024-12-12",
    "outletId": "out_123",
    "totalSales": "24500000.00",
    "totalTransactions": 150,
    "avgTransaction": "163333.00",
    "totalDiscount": "1250000.00",
    "totalTax": "2450000.00",
    "paymentBreakdown": {
      "CASH": "14700000.00",
      "QRIS": "7350000.00",
      "CARD": "2450000.00",
      "TRANSFER": "0.00"
    },
    "topProducts": [
      { "productId": "prod_1", "name": "Beras Premium 5kg", "quantity": 50, "revenue": "3750000.00" }
    ]
  }
}
```

### 9.2 Sales Report (Period)

```http
GET /reports/sales?startDate=2024-12-01&endDate=2024-12-12&outletId=out_123
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 9.3 Stock Report

```http
GET /reports/stock?outletId=out_123&lowStockOnly=false
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 9.4 Tax Report (PPN)

```http
GET /reports/tax?period=2024-12&outletId=out_123
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

**Response:**
```json
{
  "success": true,
  "data": {
    "period": "2024-12",
    "ppnKeluaran": "24500000.00",
    "ppnMasukan": "12000000.00",
    "ppnTerutang": "12500000.00",
    "jumlahFakturKeluaran": 450,
    "jumlahFakturMasukan": 120,
    "efakturExportUrl": "https://s3.widya.app/efaktur/tn_abc123/2024-12.csv"
  }
}
```

### 9.5 Cash Session Report

```http
GET /reports/cash-session?outletId=out_123&date=2024-12-12
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 9.6 Export Reports

```http
GET /reports/export?type=sales&format=csv&startDate=2024-12-01&endDate=2024-12-12
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

---

## 10. Settings

### 10.1 Get Tenant Settings

```http
GET /settings
Authorization: Bearer <token>
x-tenant-id: tn_abc123
```

### 10.2 Update Tax Settings

```http
PATCH /settings/tax
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "taxEnabled": true,
  "taxRate": 11,
  "taxInclusive": false,
  "taxNumber": "12.345.678.9-012.345"
}
```

### 10.3 Update Receipt Settings

```http
PATCH /settings/receipt
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "header": "TOKO MAKMUR JAYA",
  "footer": "Terima kasih telah berbelanja",
  "showQR": true,
  "logoUrl": "https://cdn.widya.app/logos/tn_abc123.png"
}
```

### 10.4 Update Printer Settings

```http
PATCH /settings/printer
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "printerType": "THERMAL_80",
  "printerIp": "192.168.1.100",
  "printerPort": 9100,
  "autoPrint": true
}
```

---

## 11. Webhooks

### 11.1 Register Webhook

```http
POST /webhooks
Authorization: Bearer <token>
x-tenant-id: tn_abc123
Content-Type: application/json

{
  "url": "https://your-app.com/webhooks/widya",
  "events": ["transaction.created", "stock.low", "customer.created"],
  "secret": "your-webhook-secret"
}
```

### 11.2 Webhook Events

| Event | Description | Payload |
|-------|-------------|---------|
| `transaction.created` | New sale/refund | Transaction object |
| `transaction.refunded` | Refund processed | Transaction object |
| `stock.low` | Product below min stock | `{ productId, outletId, current, minimum }` |
| `stock.out` | Product out of stock | `{ productId, outletId }` |
| `customer.created` | New customer | Customer object |
| `payment.received` | Debt payment received | `{ customerId, amount, debtId }` |
| `tenant.plan.changed` | Plan upgraded/downgraded | `{ tenantId, oldPlan, newPlan }` |

---

## 12. Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `VALIDATION_ERROR` | 400 | Input validation failed |
| `UNAUTHORIZED` | 401 | Invalid/expired token |
| `FORBIDDEN` | 403 | Insufficient permissions |
| `NOT_FOUND` | 404 | Resource not found |
| `CONFLICT` | 409 | Duplicate resource |
| `TENANT_INACTIVE` | 403 | Tenant suspended/expired |
| `PLAN_LIMIT_EXCEEDED` | 403 | Plan limit reached |
| `INSUFFICIENT_STOCK` | 409 | Not enough stock |
| `INVALID_TAX_CONFIG` | 400 | Tax settings invalid |

---

## 13. SDK Examples

### 13.1 JavaScript/TypeScript

```typescript
import { WidyaClient } from '@widya/sdk';

const client = new WidyaClient({
  baseUrl: 'https://api.widya.app',
  accessToken: 'your-access-token',
  tenantId: 'tn_abc123',
});

// Create transaction
const transaction = await client.transactions.create({
  outletId: 'out_123',
  items: [{ productId: 'prod_1', quantity: 2, unitPrice: 75000 }],
  payments: [{ method: 'CASH', amount: 150000 }],
});

// Get daily report
const report = await client.reports.getDaily({
  date: '2024-12-12',
  outletId: 'out_123',
});
```

### 13.2 cURL

```bash
# Login
curl -X POST https://api.widya.app/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"owner@demo.widya.app","password":"Owner123!"}'

# Create transaction (with token)
curl -X POST https://api.widya.app/api/v1/transactions \
  -H "Authorization: Bearer <token>" \
  -H "x-tenant-id: tn_abc123" \
  -H "Content-Type: application/json" \
  -d '{
    "outletId": "out_123",
    "items": [{"productId": "prod_1", "quantity": 2, "unitPrice": 75000}],
    "payments": [{"method": "CASH", "amount": 150000}]
  }'
```

---

*API Specification version 1.2.0. Interactive Swagger UI available at https://api.widya.app/api/docs*