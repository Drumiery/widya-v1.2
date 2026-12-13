# Security Guide - Widya v1.2

**Version:** 1.2.0  
**Status:** Production Ready  
**Last Updated:** 2024-12-12  
**Classification:** Internal - Security Documentation

---

## 1. Security Overview

Widya v1.2 implements **defense-in-depth** security architecture with multiple layers of protection designed for multi-tenant SaaS handling sensitive retail transaction data.

### 1.1 Security Principles

| Principle | Implementation |
|-----------|----------------|
| **Zero Trust** | Never trust, always verify - every request authenticated & authorized |
| **Least Privilege** | RBAC with outlet-scoped permissions |
| **Data Isolation** | Double-layer multi-tenancy (middleware + Prisma) |
| **Encryption** | TLS 1.3 in transit, AES-256 at rest |
| **Auditability** | Immutable audit logs for all mutations |
| **Secure Defaults** | Secure configuration out-of-the-box |

### 1.2 Compliance Targets

| Standard | Status | Notes |
|----------|--------|-------|
| **OWASP Top 10** | ✅ Mitigated | Regular scanning |
| **GDPR** | ✅ Ready | Data export/delete APIs |
| **Indonesia PDP Law** | ✅ Ready | Local data residency option |
| **PCI DSS SAQ A** | ✅ Compatible | No card storage, tokenized payments |
| **ISO 27001** | 🔄 Aligned | Controls mapped |

---

## 2. Authentication & Authorization

### 2.1 JWT Token Strategy

```typescript
// Token Configuration
{
  accessToken: {
    algorithm: 'RS256',           // Asymmetric - public key verification
    expiresIn: '15m',             // Short-lived
    issuer: 'widya.app',
    audience: 'widya-api',
    claims: {
      sub: 'userId',
      tenantId: 'tenantId',       // Critical for multi-tenancy
      roles: ['OWNER', 'CASHIER'],
      outletId: 'outletId',       // Outlet scoping
      permissions: ['transactions:create', 'products:read'],
      jti: 'unique-token-id',     // For revocation
    }
  },
  refreshToken: {
    algorithm: 'RS256',
    expiresIn: '7d',              // Long-lived
    storage: 'httpOnly cookie',   // XSS protection
    rotation: true,               // Rotate on use
    reuseDetection: true,         // Detect theft
  }
}
```

### 2.2 Password Security

```typescript
// Argon2id Configuration (OWASP Recommended)
const argon2Config = {
  type: argon2.argon2id,
  memoryCost: 2 ** 16,    // 64 MB
  timeCost: 3,            // 3 iterations
  parallelism: 1,         // Single thread
  hashLength: 32,
  saltLength: 16,
};

// Verification timing attack protection
async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    // Constant-time comparison simulation
    await argon2.verify('$argon2id$v=19$m=65536,t=3,p=1$' + 'x'.repeat(32), 'x');
    return false;
  }
}
```

### 2.3 Role-Based Access Control (RBAC)

```typescript
// Permission Matrix (Enforced at Guard Level)
const PERMISSIONS = {
  // Tenant Management
  'tenants:create': [UserRole.SUPERADMIN],
  'tenants:read': [UserRole.SUPERADMIN, UserRole.OWNER],
  'tenants:update': [UserRole.SUPERADMIN, UserRole.OWNER],
  'tenants:delete': [UserRole.SUPERADMIN],
  
  // User Management
  'users:create': [UserRole.SUPERADMIN, UserRole.OWNER, UserRole.MANAGER],
  'users:read': [UserRole.SUPERADMIN, UserRole.OWNER, UserRole.MANAGER],
  'users:update': [UserRole.SUPERADMIN, UserRole.OWNER, UserRole.MANAGER],
  'users:delete': [UserRole.SUPERADMIN, UserRole.OWNER],
  
  // Products
  'products:create': [UserRole.OWNER, UserRole.MANAGER],
  'products:read': [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER, UserRole.ACCOUNTANT, UserRole.VIEWER],
  'products:update': [UserRole.OWNER, UserRole.MANAGER],
  'products:delete': [UserRole.OWNER],
  
  // Transactions
  'transactions:create': [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER],
  'transactions:read': [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER, UserRole.ACCOUNTANT, UserRole.VIEWER],
  'transactions:refund': [UserRole.OWNER, UserRole.MANAGER],
  'transactions:void': [UserRole.OWNER, UserRole.MANAGER],
  
  // Stock
  'stock:read': [UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER, UserRole.ACCOUNTANT],
  'stock:adjust': [UserRole.OWNER, UserRole.MANAGER],
  'stock:transfer': [UserRole.OWNER, UserRole.MANAGER],
  
  // Reports
  'reports:read': [UserRole.OWNER, UserRole.MANAGER, UserRole.ACCOUNTANT, UserRole.VIEWER],
  'reports:export': [UserRole.OWNER, UserRole.MANAGER, UserRole.ACCOUNTANT],
  
  // Settings
  'settings:tax': [UserRole.OWNER, UserRole.ACCOUNTANT],
  'settings:general': [UserRole.OWNER, UserRole.MANAGER],
};
```

### 2.4 Outlet-Scoped Authorization

```typescript
// Cashiers only access their assigned outlet
@Injectable()
export class OutletScopeGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user; // From JWT
    const outletId = request.params.outletId || request.body.outletId;

    // SUPERADMIN, OWNER bypass
    if ([UserRole.SUPERADMIN, UserRole.OWNER].includes(user.role)) {
      return true;
    }

    // CASHIER, ACCOUNTANT must match outlet
    if (user.outletId && outletId) {
      return user.outletId === outletId;
    }

    return false;
  }
}
```

### 2.5 Session Management

```typescript
// Session Security Features
{
  // Token revocation on logout
  async revokeSession(userId: string, tokenId?: string) {
    if (tokenId) {
      await this.prisma.session.delete({ where: { id: tokenId } });
    } else {
      // Revoke all sessions (password change, security event)
      await this.prisma.session.deleteMany({ where: { userId } });
    }
  },

  // Concurrent session limit
  maxConcurrentSessions: 5,

  // Automatic cleanup
  @Cron('0 3 * * *') // Daily 3 AM
  async cleanupExpiredSessions() {
    await this.prisma.session.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
  },

  // Device fingerprinting
  trackDevice: {
    userAgent: true,
    ipHash: true,           // Hashed for privacy
    lastSeen: true,
  },
}
```

---

## 3. Data Protection

### 3.1 Encryption Standards

| Data State | Algorithm | Key Management |
|------------|-----------|----------------|
| **In Transit** | TLS 1.3 (AES-256-GCM) | Let's Encrypt / Custom CA |
| **At Rest (DB)** | AES-256 (PostgreSQL pgcrypto) | HashiCorp Vault / AWS KMS |
| **Backups** | AES-256-GCM | Separate encryption key |
| **Secrets** | AES-256-GCM | Vault transit engine |
| **PII Fields** | Field-level encryption | Application-layer |

### 3.2 Sensitive Data Handling

```typescript
// Fields encrypted at application layer
const ENCRYPTED_FIELDS = {
  // User
  'User.mfaSecret': true,
  'User.passwordHash': true, // Already hashed
  
  // Customer
  'Customer.npwp': true,           // Tax ID
  'Customer.address': true,        // Physical address
  'Customer.phone': true,          // Contact info
  
  // Tenant
  'TenantSettings.taxNumber': true, // NPWP
  
  // Payment
  'Payment.metadata.cardLast4': true,
  'Payment.metadata.gatewayResponse': true,
};

// Encryption utility
class FieldEncryption {
  private readonly algorithm = 'aes-256-gcm';
  private readonly key = this.getKeyFromVault(); // 32 bytes
  
  encrypt(plaintext: string): EncryptedData {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted: ciphertext.toString('base64'),
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64',
    };
  }
  
  decrypt(data: EncryptedData): string {
    const decipher = crypto.createDecipheriv(
      this.algorithm, 
      this.key, 
      Buffer.from(data.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(data.authTag, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(data.encrypted, 'base64')),
      decipher.final()
    ]).toString('utf8');
  }
}
```

### 3.3 Data Retention & Deletion

```typescript
// GDPR / PDP Law Compliance
interface DataRetentionPolicy {
  // Personal Data
  userAccount: '7 years after closure',      // Tax law
  customerData: '7 years after last transaction',
  transactionData: '10 years',               // Tax audit
  
  // Operational
  auditLogs: '7 years',
  sessionLogs: '90 days',
  webhookEvents: '90 days',
  
  // Deletion
  rightToErasure: '30 days from request',
  anonymization: 'Replace PII with hashed tokens',
}

// Automated cleanup jobs
@Cron('0 2 * * 0') // Weekly Sunday 2 AM
async enforceRetention() {
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 7);
  
  // Anonymize old transactions (keep for analytics)
  await this.prisma.transaction.updateMany({
    where: { createdAt: { lt: cutoff }, deletedAt: { not: null } },
    data: { 
      customerId: null, 
      userId: 'ANONYMIZED',
      notes: null,
    },
  });
}
```

---

## 4. Network Security

### 4.1 Network Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      INTERNET                                    │
└────────────────────────────┬────────────────────────────────────┘
                             │
                    ┌────────▼────────┐
                    │   Cloudflare    │  ← WAF, DDoS, Bot Management
                    │  (Edge Security)│
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │   Load Balancer │  ← TLS Termination, Rate Limit
                    │   (AWS ALB)     │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌───────────┐  ┌───────────┐  ┌───────────┐
        │  Public   │  │  Private  │  │  Data     │
        │  Subnet   │  │  Subnet   │  │  Subnet   │
        │ (Frontend)│  │ (Backend) │  │ (DB/Redis)│
        └───────────┘  └───────────┘  └───────────┘
              │              │              │
              └──────────────┼──────────────┘
                             │
                    ┌────────▼────────┐
                    │  Management     │
                    │  Subnet         │
                    │ (Bastion, VPN)  │
                    └─────────────────┘
```

### 4.2 Security Groups / Network Policies

```yaml
# Kubernetes NetworkPolicies
# Default: Deny all ingress/egress
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-all
  namespace: production
spec:
  podSelector: {}
  policyTypes:
    - Ingress
    - Egress
---
# Allow frontend → backend
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: frontend-to-backend
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: backend
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: frontend
      ports:
        - protocol: TCP
          port: 3001
---
# Allow backend → database
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: backend-to-db
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: postgresql
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: backend
      ports:
        - protocol: TCP
          port: 5432
---
# Allow backend → redis
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: backend-to-redis
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: redis
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: backend
      ports:
        - protocol: TCP
          port: 6379
---
# Egress: Allow DNS, HTTPS for external APIs
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: backend-egress-external
  namespace: production
spec:
  podSelector:
    matchLabels:
      app: backend
  policyTypes:
    - Egress
  egress:
    - to:
        - namespaceSelector: {}  # Allow cluster internal
      ports:
        - protocol: TCP
          port: 53   # DNS
        - protocol: UDP
          port: 53
    - to:
        - ipBlock:
            cidr: 0.0.0.0/0
            except:
              - 10.0.0.0/8      # Private ranges
              - 172.16.0.0/12
              - 192.168.0.0/16
      ports:
        - protocol: TCP
          port: 443  # HTTPS for payment gateways, etc.
```

### 4.3 WAF Rules (Cloudflare)

```terraform
# Terraform for Cloudflare WAF
resource "cloudflare_waf_rule" "owasp_top_10" {
  zone_id = var.zone_id
  description = "OWASP Top 10 Protection"
  action = "block"
  filter = "cf.waf.rule.set == 'owasp' and cf.waf.rule.action == 'block'"
  priority = 1
}

resource "cloudflare_waf_rule" "rate_limit_auth" {
  zone_id = var.zone_id
  description = "Rate limit auth endpoints"
  action = "challenge"
  filter = "http.request.uri.path matches \"^/api/v1/auth/\" and http.request.method == \"POST\""
  priority = 2
  rate_limit {
    threshold = 10
    period = 60
    action = "challenge"
  }
}

resource "cloudflare_waf_rule" "block_sensitive_paths" {
  zone_id = var.zone_id
  description = "Block access to sensitive paths"
  action = "block"
  filter = "http.request.uri.path matches \"^/api/v1/(admin|internal|debug)/\""
  priority = 3
}
```

---

## 5. Application Security

### 5.1 Input Validation & Sanitization

```typescript
// Global Validation Pipe (NestJS)
async function validationPipeFactory() {
  return new ValidationPipe({
    whitelist: true,                    // Strip unknown properties
    forbidNonWhitelisted: true,         // Throw on unknown properties
    transform: true,                    // Auto-transform types
    transformOptions: {
      enableImplicitConversion: true,
    },
    validationError: {
      target: false,                    // Don't include target in error
      value: false,                     // Don't include invalid value
    },
    exceptionFactory: (errors) => {
      return new BadRequestException(
        errors.map(e => ({
          field: e.property,
          constraints: e.constraints,
        }))
      );
    },
  });
}

// Sanitization for user-generated content
import { sanitize } from 'dompurify';

function sanitizeHtml(input: string): string {
  return sanitize(input, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'p', 'br'],
    ALLOWED_ATTR: [],
  });
}

// SQL Injection Prevention (Prisma - Parameterized Queries)
// ✅ SAFE - Parameterized
const users = await prisma.user.findMany({
  where: { email: { contains: userInput } },
});

// ❌ UNSAFE - Never do this
// const users = await prisma.$queryRaw`SELECT * FROM User WHERE email LIKE ${userInput}`;
```

### 5.2 Security Headers (Middleware)

```typescript
// middleware.ts - Applied to ALL responses
export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  
  // Prevent MIME sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  
  // XSS Protection (legacy browsers)
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  // Referrer Policy
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Permissions Policy
  res.setHeader('Permissions-Policy', 
    'camera=(), microphone=(), geolocation=(), payment=()');
  
  // Content Security Policy
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",  // Next.js needs unsafe-eval for dev
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https:",
    "connect-src 'self' https://api.widya.app wss://api.widya.app",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
  
  res.setHeader('Content-Security-Policy', csp);
  
  // HSTS (only in production with valid TLS)
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
  
  next();
}
```

### 5.3 Rate Limiting

```typescript
// Multi-layer Rate Limiting

// 1. Edge (Cloudflare) - 1000 req/min per IP
// 2. API Gateway (Kong) - 100 req/min per tenant
// 3. Application (NestJS Throttler) - Granular per endpoint

@Throttle({ default: { limit: 100, ttl: 60000 } }) // 100/min global
@Controller('api/v1')
export class AppController {}

// Stricter limits for sensitive endpoints
@Throttle({ login: { limit: 5, ttl: 300000 } }) // 5 per 5 min
@Post('auth/login')
async login() {}

@Throttle({ register: { limit: 3, ttl: 3600000 } }) // 3 per hour
@Post('auth/register')
async register() {}

@Throttle({ payment: { limit: 30, ttl: 60000 } }) // 30 per min
@Post('transactions')
async createTransaction() {}

@Throttle({ export: { limit: 10, ttl: 3600000 } }) // 10 per hour
@Get('reports/export')
async exportReport() {}

// Custom key generator (per tenant)
@Injectable()
export class TenantThrottleKeyGenerator implements ThrottlerKeyGenerator {
  getKey(request: Request): string {
    const tenantId = request.headers['x-tenant-id'] || 'anonymous';
    const ip = request.ip;
    return `tenant:${tenantId}:ip:${ip}`;
  }
}
```

### 5.4 CORS Configuration

```typescript
// main.ts
app.enableCors({
  origin: [
    'https://widya.app',
    'https://*.widya.app',
    'http://localhost:3000',  // Dev only
  ],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'x-tenant-id',
    'x-request-id',
  ],
  exposedHeaders: ['x-total-count', 'x-page-count'],
  credentials: true,  // Allow cookies (refresh token)
  maxAge: 86400,      // Cache preflight 24h
});
```

---

## 6. Audit Logging

### 6.1 What Gets Logged

```typescript
// AuditLog Entity (Immutable)
model AuditLog {
  id        String      @id @default(cuid())
  tenantId  String      @index
  userId    String?     @index
  action    AuditAction // CREATE, UPDATE, DELETE, LOGIN, LOGOUT, EXPORT, IMPORT
  entityType String     // Model name: Transaction, Product, Customer, etc.
  entityId  String?     // Record ID
  oldData   Json?       // Previous state (for UPDATE/DELETE)
  newData   Json?       // New state (for CREATE/UPDATE)
  ipAddress String?     // Client IP
  userAgent String?     // Client User-Agent
  metadata  Json?       // Additional context
  createdAt DateTime    @default(now()) @index

  @@index([tenantId, createdAt])
  @@index([tenantId, entityType, entityId])
  @@index([tenantId, userId, createdAt])
}
```

### 6.2 Automatic Audit Middleware

```typescript
@Injectable()
export class AuditMiddleware implements NestMiddleware {
  constructor(private prisma: PrismaService) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const originalJson = res.json.bind(res);
    
    // Capture response
    res.json = (body: any) => {
      const duration = Date.now() - startTime;
      
      // Log mutations (POST, PUT, PATCH, DELETE)
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        this.logMutation(req, res, body, duration);
      }
      
      // Log exports
      if (req.path.includes('/export') && req.method === 'GET') {
        this.logExport(req, res, duration);
      }
      
      return originalJson(body);
    };
    
    next();
  }

  private async logMutation(req: Request, res: Response, body: any, duration: number) {
    const tenantId = req.headers['x-tenant-id'] as string;
    const userId = req.user?.id;
    const action = this.methodToAction(req.method);
    const entityType = this.extractEntityType(req.path);
    const entityId = req.params.id || body?.id;
    
    // Skip health checks, static assets
    if (!entityType || req.path.startsWith('/health')) return;
    
    await this.prisma.auditLog.create({
      data: {
        tenantId,
        userId,
        action,
        entityType,
        entityId,
        oldData: req.oldData, // Captured by Prisma middleware
        newData: body?.data || body,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: {
          path: req.path,
          method: req.method,
          statusCode: res.statusCode,
          duration,
        },
      },
    });
  }
}
```

### 6.3 Prisma Middleware for Data Capture

```typescript
// Automatic oldData capture for UPDATE/DELETE
prisma.$use(async (params, next) => {
  if (params.action === 'update' || params.action === 'delete') {
    // Fetch current state before mutation
    const model = params.model?.toLowerCase();
    if (model && params.args.where) {
      const current = await (prisma as any)[model].findUnique({
        where: params.args.where,
      });
      if (current) {
        // Store in request context for audit middleware
        (global as any).__auditOldData = current;
      }
    }
  }
  return next(params);
});
```

---

## 7. Vulnerability Management

### 7.1 Dependency Scanning

```yaml
# .github/workflows/security-scan.yml
name: Security Scan

on:
  push:
    branches: [main, develop]
  schedule:
    - cron: '0 2 * * 1'  # Weekly Monday 2 AM

jobs:
  dependency-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - name: Run npm audit
        run: npm audit --audit-level=high --json > audit-report.json || true
      - name: Upload audit report
        uses: actions/upload-artifact@v3
        with:
          name: npm-audit
          path: audit-report.json
      - name: Fail on critical/high
        run: |
          CRITICAL=$(jq '[.vulnerabilities[] | select(.severity=="critical")] | length' audit-report.json)
          HIGH=$(jq '[.vulnerabilities[] | select(.severity=="high")] | length' audit-report.json)
          if [ "$CRITICAL" -gt 0 ] || [ "$HIGH" -gt 0 ]; then
            echo "Critical/High vulnerabilities found"
            exit 1
          fi

  container-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build images
        run: docker-compose -f docker-compose.prod.yml build
      - name: Run Trivy scanner
        uses: aquasecurity/trivy-action@master
        with:
          scan-type: 'image'
          image-ref: 'widya-backend:latest'
          format: 'sarif'
          output: 'trivy-results.sarif'
      - name: Upload Trivy results
        uses: github/codeql-action/upload-sarif@v2
        with:
          sarif_file: 'trivy-results.sarif'

  sast-scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run CodeQL
        uses: github/codeql-action/init@v2
        with:
          languages: typescript
      - name: Perform CodeQL Analysis
        uses: github/codeql-action/analyze@v2
```

### 7.2 Penetration Testing

| Test Type | Frequency | Scope |
|-----------|-----------|-------|
| **Automated SAST** | Every PR | CodeQL, ESLint Security |
| **Dependency Scan** | Weekly + PR | npm audit, Trivy |
| **Container Scan** | Every build | Trivy |
| **Manual Pen Test** | Quarterly | OWASP Top 10, Business Logic |
| **Bug Bounty** | Continuous | HackerOne / Internal |

### 7.3 Incident Response

```markdown
# Security Incident Response Plan

## Severity Levels
- **P0 - Critical**: Active breach, data exfiltration, RCE
- **P1 - High**: Auth bypass, privilege escalation, DoS
- **P2 - Medium**: Information disclosure, XSS, CSRF
- **P3 - Low**: Information leakage, minor misconfiguration

## Response Timeline
| Severity | Detection → Triage | Triage → Containment | Containment → Resolution |
|----------|-------------------|---------------------|------------------------|
| P0 | 15 min | 1 hour | 4 hours |
| P1 | 1 hour | 4 hours | 24 hours |
| P2 | 4 hours | 24 hours | 72 hours |
| P3 | 24 hours | 72 hours | 7 days |

## Communication
- P0/P1: Immediate Slack #security-alerts + Email to CTO + CEO
- P2: Slack #security-alerts within 1 hour
- P3: Weekly security report

## Post-Incident
- Root Cause Analysis (RCA) within 48 hours
- Action items tracked in Jira
- Update runbooks and detection rules
```

---

## 8. Secure Development Checklist

### 8.1 Pre-Commit
- [ ] No secrets in code (checked by git-secrets)
- [ ] No console.log in production code
- [ ] Input validation on all endpoints
- [ ] Proper error handling (no stack traces to client)
- [ ] Authentication & authorization on all routes
- [ ] Audit logging for mutations

### 8.2 Code Review
- [ ] Security-focused review for auth, crypto, payments
- [ ] Check for SQL injection, XSS, CSRF vectors
- [ ] Verify rate limiting on new endpoints
- [ ] Ensure tenant isolation in new queries
- [ ] Validate encryption for new PII fields

### 8.3 Pre-Deploy
- [ ] Dependency scan clean (no critical/high)
- [ ] Container scan clean
- [ ] SAST scan clean
- [ ] Secrets scan clean (truffleHog)
- [ ] Infrastructure drift check (Terraform plan)

---

## 9. Security Contacts

| Role | Contact | PGP Key |
|------|---------|---------|
| **Security Team** | security@widya.app | [Key](https://widya.app/.well-known/pgp-key) |
| **CTO** | cto@widya.app | |
| **DPO (Data Protection)** | dpo@widya.app | |
| **Incident Response** | incident@widya.app | |

---

*Security guide reviewed quarterly. Last penetration test: 2024-11-15. Next scheduled: 2025-02-15.*