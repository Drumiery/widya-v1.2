# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.2.0] - 2024-12-12

### Added
- **Multi-Tenant Architecture** - Complete platform core with Tenant, User, RBAC, Billing modules
- **Tax Engine** - PPN On/Off per outlet, configurable rate (default 11%), inclusive/exclusive pricing
- **Products & Variants** - Categories hierarchy, SKU/barcode, variants with attributes, stock tracking
- **Stock Management** - Real-time per outlet, movements audit trail, adjustments, transfers, stock take
- **Transactions (POS)** - Multi-payment (Cash, QRIS, Card, Transfer, E-Wallet, Credit), refunds, voids
- **Customers & Loyalty** - CRM, credit/debt management, points, tier system (Regular → VIP)
- **Reports** - Daily sales, period sales, stock, customers, tax (PPN), cash sessions
- **Settings** - Tax on/off per outlet, receipt customization, printer config
- **Multi-Outlet** - Hierarchy, stock per outlet, transfers, cash sessions per outlet
- **Auth** - JWT + Refresh token, Argon2id hashing, MFA ready, session management
- **RBAC** - Roles (Owner, Manager, Cashier, Accountant, Viewer), permissions, outlet scoping
- **Billing** - Plans (Free, Starter, Professional, Enterprise), subscriptions, limits
- **Audit Log** - All mutations tracked with tenant/user context
- **Observability** - Structured logging, metrics endpoints, health checks
- **CI/CD** - GitHub Actions for lint, test, build, deploy
- **Documentation** - PRD, Architecture, API Spec, Deployment, Security guides

### Infrastructure
- **Turborepo** monorepo structure
- **Docker** development & production configs
- **PostgreSQL 16** with Prisma ORM
- **Redis** for cache, sessions, rate limiting
- **Docker Compose** for dev, production-ready compose
- **GitHub Actions** CI/CD pipeline
- **Dependabot** for automated dependency updates
- **Husky** pre-commit hooks
- **ESLint + Prettier** for code quality

### Database
- **PostgreSQL 16** with Prisma 5.x
- **Multi-tenant** shared schema with tenantId columns
- **Row Level Security** via Prisma middleware
- **Indexes** optimized for multi-tenant queries
- **Migrations** with seed data for demo

---

## [1.1.0] - 2024-11-01

### Added
- Initial project structure with NestJS + Prisma
- Basic auth module with JWT
- Simple product CRUD
- Basic transaction creation

### Changed
- Migrated from Express to NestJS
- Added TypeScript strict mode

---

## [1.0.0] - 2024-10-01

### Added
- Initial project bootstrap
- Basic Express + TypeScript setup
- PostgreSQL connection with Prisma

---

## Release Notes Format

### Version Format
`MAJOR.MINOR.PATCH` following [SemVer](https://semver.org/)

### Change Categories
- **Added** - New features
- **Changed** - Changes in existing functionality
- **Deprecated** - Soon-to-be removed features
- **Removed** - Removed features
- **Fixed** - Bug fixes
- **Security** - Vulnerability fixes

### Release Cycle
- **Major**: Breaking changes, architectural shifts (every 6-12 months)
- **Minor**: New features, backward compatible (monthly)
- **Patch**: Bug fixes, security patches (weekly/as needed)

---

## Upcoming Releases

### [1.3.0] - Planned Q1 2025
- Purchase Order module
- Transfer stock with approval workflow
- Promotion engine (Buy X Get Y, bundles, time-based)
- E-commerce sync (Shopify, WooCommerce, TikTok Shop)

### [1.4.0] - Planned Q2 2025
- Accounting export (Jurnal, Xero, QuickBooks, Zahir, Mekari)
- API/Webhook for real-time integration
- White label theming
- Multi-language support (ID, EN, zh)

### [2.0.0] - Planned Q3 2025
- Microservices split (POS service, Reporting service)
- Event sourcing for transaction audit trail
- Advanced analytics & ML-based forecasting
- Mobile app for owners/managers