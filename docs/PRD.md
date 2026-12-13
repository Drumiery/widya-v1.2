# Product Requirements Document (PRD) - Widya v1.2

**Version:** 1.2.0  
**Status:** Production Ready  
**Last Updated:** 2024-12-12  
**Owner:** Erik Prasetyo (Product) / Inas (Engineering)

---

## 1. Executive Summary

**Widya v1.2** adalah platform **Multi-Tenant Retail POS (Point of Sale)** yang dirancang khusus untuk pasar Indonesia. Platform ini mengadopsi arsitektur **BPCU Ecosystem** yang memungkinkan satu instance melayani ribuan tenant (toko/brand) dengan isolasi data penuh, custom domain per tenant, dan billing terintegrasi.

**Target Market:**
- Toko Kelontong / Sembako (Non-PPN)
- Mini Market / Convenience Store (PPN)
- Franchise Retail (Multi-outlet, PPN)
- Distributor Wholesale (Multi-outlet, PPN)

---

## 2. Problem Statement

### Pain Points Toko Indonesia Saat Ini:
| Masalah | Solusi Widya |
|---------|-------------|
| POS terpisah per cabang, stok tidak sinkron | **Multi-outlet real-time stock** |
| PPN forced enabled (tidak cocok toko klontong) | **PPN On/Off per outlet** |
| Data customer hilang saat ganti kasir | **Customer CRM + Credit/Debt** |
| Laporan manual Excel, rawan kesalahan | **Auto-generated reports (Sales, Stock, Tax, Cash)** |
| Vendor lock-in, mahal upgrade | **Open source core, self-hosted, scalable** |
| Offline tidak bisa transaksi | **Offline-first POS dengan sync** |

---

## 3. User Personas

| Persona | Role | Kebutuhan Utama |
|---------|------|-----------------|
| **Pak Budi** | Owner Toko Kelontong (1 outlet, non-PPN) | Simple POS, stok otomatis, laporan harian, hutang pelanggan |
| **Ibu Siti** | Owner Mini Market (3 outlet, PPN) | Multi-outlet stock, transfer antar cabang, laporan PPN, e-Faktur |
| **Kasir Andi** | Kasir (Shift pagi/siang) | Keyboard shortcuts, multi-payment, cepat, offline-capable |
| **Manajer Rina** | Manager Operasional | Dashboard real-time, approval stok, laporan shift, cash session |
| **Akuntan Dedi** | Akuntan / Tax Compliance | Export jurnal, laporan PPN, NPWP validation, audit trail |
| **Super Admin** | Platform Operator | Tenant provisioning, billing, monitoring, multi-tenancy management |

---

## 4. Functional Requirements

### 4.1 Core Platform (Multi-Tenancy)
| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-PL-01 | Tenant provisioning via API (self-serve registration) | P0 | ✅ Done |
| FR-PL-02 | Custom domain per tenant (tenant.widya.app atau domain sendiri) | P0 | ✅ Done |
| FR-PL-03 | Tenant isolation via `tenantId` middleware + Prisma middleware | P0 | ✅ Done |
| FR-PL-04 | Tenant status: ACTIVE, SUSPENDED, TRIAL, EXPIRED | P1 | ✅ Done |
| FR-PL-05 | Billing plans: Free, Starter, Professional, Enterprise | P1 | ✅ Done |
| FR-PL-06 | Usage limits per plan (outlets, users, transactions/month) | P1 | ✅ Done |

### 4.2 Authentication & Authorization
| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-AUTH-01 | JWT Access Token (15min) + Refresh Token (7d, httpOnly cookie) | P0 | ✅ Done |
| FR-AUTH-02 | Argon2id password hashing (memory-hard) | P0 | ✅ Done |
| FR-AUTH-03 | Role-Based Access Control (RBAC) | P0 | ✅ Done |
| FR-AUTH-04 | Roles: SUPERADMIN, OWNER, MANAGER, CASHIER, ACCOUNTANT, VIEWER | P0 | ✅ Done |
| FR-AUTH-05 | Outlet-scoped permissions (kasir hanya outletnya) | P0 | ✅ Done |
| FR-AUTH-06 | MFA Ready (TOTP infrastructure) | P1 | 🔄 Planned |
| FR-AUTH-07 | Session management (revoke, view active sessions) | P1 | ✅ Done |
| FR-AUTH-08 | Rate limiting (100 req/min default) | P0 | ✅ Done |

### 4.3 Products & Catalog
| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-PROD-01 | Category hierarchy (Parent → Child → Sub-child) | P0 | ✅ Done |
| FR-PROD-02 | Product with variants (Size, Color, Weight, dll) | P0 | ✅ Done |
| FR-PROD-03 | SKU auto-generate + Barcode (EAN-13, Code128) | P0 | ✅ Done |
| FR-PROD-04 | Base price + Price per outlet override | P0 | ✅ Done |
| FR-PROD-05 | Cost price (HPP) untuk margin calculation | P1 | ✅ Done |
| FR-PROD-06 | Product image upload (S3/MinIO) | P1 | 🔄 Planned |
| FR-PROD-07 | Bundle/Kit products | P2 | 🔄 Planned v1.3 |
| FR-PROD-08 | Product import/export (CSV/Excel) | P1 | ✅ Done |

### 4.4 Stock Management
| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-STK-01 | Real-time stock per outlet | P0 | ✅ Done |
| FR-STK-02 | Stock Movement types: IN, OUT, ADJUSTMENT, TRANSFER_IN, TRANSFER_OUT | P0 | ✅ Done |
| FR-STK-03 | Stock Adjustment dengan reason code | P0 | ✅ Done |
| FR-STK-04 | Stock Transfer antar outlet (Request → Approve → Receive) | P0 | ✅ Done |
| FR-STK-05 | Stock Take (Physical count) dengan variance report | P1 | ✅ Done |
| FR-STK-06 | Low stock alerts (per outlet, configurable threshold) | P0 | ✅ Done |
| FR-STK-07 | Stock reservation (untuk pre-order/layanan) | P2 | 🔄 Planned |
| FR-STK-08 | Batch/Lot tracking (untuk makanan/minuman) | P2 | 🔄 Planned v1.3 |

### 4.5 Transactions (POS Core)
| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-TRX-01 | POS Interface keyboard-driven (F1-F12 shortcuts) | P0 | ✅ Done |
| FR-TRX-02 | Cart management: add, remove, update qty, discount per item | P0 | ✅ Done |
| FR-TRX-03 | Global discount (percent/amount) + Discount reason | P0 | ✅ Done |
| FR-TRX-04 | Customer lookup (search by name, phone, barcode member) | P0 | ✅ Done |
| FR-TRX-05 | Multi-payment: Cash, QRIS, Card, Transfer, E-Wallet, Credit, Split | P0 | ✅ Done |
| FR-TRX-06 | Change calculation (Kembalian) otomatis | P0 | ✅ Done |
| FR-TRX-07 | Refund (Full/Partial) dengan reason | P0 | ✅ Done |
| FR-TRX-08 | Void transaction (Same day, supervisor approval) | P0 | ✅ Done |
| FR-TRX-09 | Receipt printing (Thermal 58mm/80mm, A4) | P0 | ✅ Done |
| FR-TRX-10 | Offline mode: queue transactions, auto-sync when online | P1 | ✅ Done |
| FR-TRX-11 | Hold/Suspend transaction (untuk antrian) | P1 | ✅ Done |
| FR-TRX-12 | Notes per transaction | P1 | ✅ Done |

### 4.6 Tax Engine (PPN Indonesia)
| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-TAX-01 | PPN Enable/Disable **per outlet** | P0 | ✅ Done |
| FR-TAX-02 | Configurable tax rate (default 11% per PMK-18/2021) | P0 | ✅ Done |
| FR-TAX-03 | Tax-inclusive vs Tax-exclusive pricing per outlet | P0 | ✅ Done |
| FR-TAX-04 | NPWP validation & storage per tenant | P1 | ✅ Done |
| FR-TAX-05 | Tax Invoice (Faktur Pajak) number generation | P1 | ✅ Done |
| FR-TAX-06 | e-Faktur export format (CSV per DJP) | P1 | 🔄 Planned |
| FR-TAX-07 | PPN report (Input/Output tax per period) | P0 | ✅ Done |
| FR-TAX-08 | Tax-exempt customer handling | P2 | 🔄 Planned |

### 4.7 Customers & Loyalty
| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-CUST-01 | Customer CRUD (Name, Phone, Email, Address, NPWP, DOB) | P0 | ✅ Done |
| FR-CUST-02 | Customer tiers: Regular → Silver → Gold → Platinum → VIP | P1 | ✅ Done |
| FR-CUST-03 | Credit/Debt management (Hutang/Piutang) | P0 | ✅ Done |
| FR-CUST-04 | Installment payment (Cicilan) tracking | P1 | ✅ Done |
| FR-CUST-05 | Loyalty points (Earn on purchase, Redeem) | P1 | ✅ Done |
| FR-CUST-06 | Customer import/export | P1 | ✅ Done |
| FR-CUST-07 | Customer purchase history & analytics | P1 | ✅ Done |
| FR-CUST-08 | Birthday/Anniversary promotions | P2 | 🔄 Planned |

### 4.8 Reports & Analytics
| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-RPT-01 | Daily Sales Report (Z-Report) | P0 | ✅ Done |
| FR-RPT-02 | Period Sales Report (Custom date range) | P0 | ✅ Done |
| FR-RPT-03 | Top Products (by qty, revenue, margin) | P1 | ✅ Done |
| FR-RPT-04 | Sales by Category/Outlet/Payment Method | P1 | ✅ Done |
| FR-RPT-05 | Hourly Sales Heatmap | P1 | ✅ Done |
| FR-RPT-06 | Stock Report (Current, Movement, Valuation) | P0 | ✅ Done |
| FR-RPT-07 | Low Stock & Out of Stock Report | P0 | ✅ Done |
| FR-RPT-08 | Customer Report (RFM, Lifetime Value, Churn) | P1 | ✅ Done |
| FR-RPT-09 | Tax Report (PPN Input/Output, e-Faktur summary) | P0 | ✅ Done |
| FR-RPT-10 | Cash Session Report (Open/Close, Discrepancy) | P0 | ✅ Done |
| FR-RPT-11 | Shift Report (Per kasir, per shift) | P1 | ✅ Done |
| FR-RPT-12 | Export: PDF, Excel, CSV | P1 | ✅ Done |

### 4.9 Settings & Configuration
| ID | Requirement | Priority | Status |
|----|-------------|----------|--------|
| FR-SET-01 | Store profile (Name, Address, Phone, Logo, NPWP) | P0 | ✅ Done |
| FR-SET-02 | Outlet management (CRUD, settings per outlet) | P0 | ✅ Done |
| FR-SET-03 | Receipt customization (Header, Footer, Logo, QR Code) | P0 | ✅ Done |
| FR-SET-04 | Printer config (Thermal 58/80mm, A4, Network/USB/Bluetooth) | P0 | ✅ Done |
| FR-SET-05 | Auto-print toggle per transaction type | P1 | ✅ Done |
| FR-SET-06 | Numbering series (Transaction, Invoice, Credit Note) | P1 | ✅ Done |
| FR-SET-07 | Currency & Locale (IDR, Indonesia) | P0 | ✅ Done |
| FR-SET-08 | Integration settings (Midtrans, Xendit, Shipper, dll) | P2 | 🔄 Planned |

---

## 5. Non-Functional Requirements

| Category | Requirement | Target |
|----------|-------------|--------|
| **Performance** | API response time (p95) | < 200ms |
| **Performance** | POS page load (first paint) | < 1.5s |
| **Performance** | Concurrent users per tenant | 50+ |
| **Performance** | Tenants per instance | 10,000+ |
| **Availability** | Uptime SLA | 99.9% |
| **Availability** | RPO (Recovery Point Objective) | < 1 hour |
| **Availability** | RTO (Recovery Time Objective) | < 4 hours |
| **Security** | Data encryption at rest | AES-256 |
| **Security** | Data encryption in transit | TLS 1.3 |
| **Security** | Password hashing | Argon2id (64MB, 3 iter) |
| **Security** | Audit log retention | 7 years |
| **Scalability** | Horizontal scaling (stateless API) | Kubernetes HPA |
| **Scalability** | Read replicas for reporting | PostgreSQL streaming |
| **Observability** | Structured logging (JSON) | All services |
| **Observability** | Metrics (Prometheus) | /metrics endpoint |
| **Observability** | Distributed tracing | OpenTelemetry |
| **Compliance** | GDPR-ready (data export/delete) | ✅ |
| **Compliance** | Indonesia PDP Law ready | ✅ |
| **Compliance** | PPN Indonesia compliance | ✅ |

---

## 6. User Stories (Epic Level)

### Epic 1: Tenant Onboarding
- **As a** prospective merchant
- **I want to** register my store and get a working POS in < 5 minutes
- **So that** I can start selling immediately

### Epic 2: Daily POS Operations
- **As a** cashier
- **I want to** process transactions in < 10 seconds using keyboard shortcuts
- **So that** I can serve long queues efficiently

### Epic 3: Multi-Outlet Management
- **As a** store owner with 5 branches
- **I want to** see real-time stock across all outlets and transfer between them
- **So that** I never lose sales due to stockout

### Epic 4: Tax Compliance
- **As a** business owner
- **I want to** generate PPN reports and e-Faktur data automatically
- **So that** I comply with DJP regulations without manual work

### Epic 5: Business Intelligence
- **As a** manager
- **I want to** see daily/weekly/monthly sales trends and top products
- **So that** I can make data-driven purchasing decisions

---

## 7. Acceptance Criteria (Definition of Done)

### Release Criteria v1.2.0:
- [x] All P0 functional requirements implemented & tested
- [x] Unit test coverage > 80% (backend)
- [x] E2E tests for critical paths (login → POS → payment → report)
- [x] Load test: 1000 concurrent users, < 200ms p95
- [x] Security audit passed (OWASP Top 10)
- [x] Documentation complete (this PRD + 9 supporting docs)
- [x] Deployment guide validated on fresh VPS
- [x] Demo tenant provisioned & verified

---

## 8. Future Roadmap

| Version | Timeline | Key Features |
|---------|----------|--------------|
| **v1.3.0** | Q1 2025 | Purchase Orders, Supplier Management, Promotion Engine, Bundle Products |
| **v1.4.0** | Q2 2025 | Accounting Export (Jurnal/Xero/Zahir), Webhooks, White-label, Multi-lang |
| **v2.0.0** | Q3 2025 | Microservices split, Event Sourcing, ML Forecasting, Mobile App |

---

## 9. Risks & Mitigations

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| DJP regulation change (e-Faktur 3.0) | Medium | High | Modular tax engine, config-driven |
| PostgreSQL connection pooling bottleneck | Medium | Medium | PgBouncer, read replicas |
| Tenant data leakage | Low | Critical | Double middleware + RLS + automated tests |
| Offline sync conflicts | Medium | Medium | Last-write-wins + manual merge UI |
| Third-party payment gateway downtime | Medium | Low | Fallback to cash, queue for retry |

---

## 10. Success Metrics (KPIs)

| Metric | Target v1.2 | Measurement |
|--------|-------------|-------------|
| Tenant activation rate | > 60% | Registered → First transaction |
| Daily active cashiers | > 80% | Unique cashiers with transaction |
| Transaction success rate | > 99.5% | Completed / Attempted |
| POS offline usage | < 5% | Offline transactions / Total |
| Support tickets/tenant/month | < 2 | Zendesk/GitHub Issues |
| Time to first transaction | < 5 min | Registration → First sale |
| Churn rate (monthly) | < 3% | Cancelled / Active tenants |

---

*Document maintained by Product & Engineering teams. Review quarterly.*