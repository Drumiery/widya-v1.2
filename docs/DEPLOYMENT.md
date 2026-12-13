# Deployment Guide - Widya v1.2

**Version:** 1.2.0  
**Status:** Production Ready  
**Last Updated:** 2024-12-12

---

## 1. Prerequisites

### 1.1 System Requirements

| Component | Minimum | Recommended (Production) |
|-----------|---------|--------------------------|
| **CPU** | 2 vCPU | 4+ vCPU |
| **RAM** | 4 GB | 16+ GB |
| **Storage** | 50 GB SSD | 200+ GB NVMe |
| **OS** | Ubuntu 22.04 LTS / Debian 12 | Ubuntu 22.04 LTS |
| **Docker** | 24.x | 24.x |
| **Docker Compose** | 2.x | 2.x |

### 1.2 External Dependencies

| Service | Purpose | Version |
|---------|---------|---------|
| **PostgreSQL** | Primary Database | 16.x |
| **Redis** | Cache, Sessions, Queue | 7.x |
| **Object Storage** | Images, Exports, Backups | S3/MinIO |
| **Reverse Proxy** | TLS Termination, Load Balancing | Nginx / Traefik / Kong |
| **Monitoring** | Metrics, Logs, Traces | Prometheus + Grafana + Loki |
| **Email** | Transactional emails | SMTP (Postmark, SendGrid, etc) |

---

## 2. Development Deployment (Docker Compose)

### 2.1 Quick Start

```bash
# 1. Clone repository
git clone https://github.com/Drumiery/widya-v1.2.git
cd widya-v1.2

# 2. Configure environment
cp .env.example .env
# Edit .env with your settings

# 3. Start all services
docker-compose up -d

# 4. Run database migrations
docker-compose exec backend npm run db:migrate

# 5. Seed demo data (optional)
docker-compose exec backend npm run db:seed

# 6. Verify services
curl http://localhost:3001/health  # Backend API
curl http://localhost:3000        # Frontend
```

### 2.2 Docker Compose Services

```yaml
# docker-compose.yml (Development)
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: widya
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./init-scripts:/docker-entrypoint-initdb.d
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    command: redis-server --appendonly yes --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - redis_data:/data
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build:
      context: ./apps/backend
      dockerfile: Dockerfile.dev
    environment:
      - DATABASE_URL=postgresql://postgres:${DB_PASSWORD}@postgres:5432/widya?schema=public
      - REDIS_URL=redis://redis:6379
      - NODE_ENV=development
    volumes:
      - ./apps/backend:/app
      - /app/node_modules
    ports:
      - "3001:3001"
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    command: npm run start:dev

  frontend:
    build:
      context: ./apps/frontend
      dockerfile: Dockerfile.dev
    environment:
      - NEXT_PUBLIC_API_URL=http://localhost:3001
      - NODE_ENV=development
    volumes:
      - ./apps/frontend:/app
      - /app/node_modules
      - /app/.next
    ports:
      - "3000:3000"
    depends_on:
      - backend
    command: npm run dev

  pgadmin:
    image: dpage/pgadmin4:latest
    environment:
      PGADMIN_DEFAULT_EMAIL: admin@widya.app
      PGADMIN_DEFAULT_PASSWORD: ${PGADMIN_PASSWORD}
    ports:
      - "5050:80"
    depends_on:
      - postgres

  redis-commander:
    image: rediscommander/redis-commander:latest
    environment:
      - REDIS_HOSTS=local:redis:6379
    ports:
      - "8081:8081"
    depends_on:
      - redis

volumes:
  postgres_data:
  redis_data:
```

---

## 3. Production Deployment

### 3.1 Architecture Overview

```
                    ┌─────────────────┐
                    │   Cloudflare    │
                    │  (WAF, CDN,     │
                    │   DNS, SSL)     │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  Load Balancer  │
                    │   (AWS ALB /    │
                    │   Nginx / Kong) │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌───────────┐  ┌───────────┐  ┌───────────┐
        │ Frontend  │  │ Frontend  │  │ Frontend  │
        │  Pod 1    │  │  Pod 2    │  │  Pod N    │
        │ (Next.js) │  │ (Next.js) │  │ (Next.js) │
        └───────────┘  └───────────┘  └───────────┘
              │              │              │
              └──────────────┼──────────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌───────────┐  ┌───────────┐  ┌───────────┐
        │ Backend   │  │ Backend   │  │ Backend   │
        │  Pod 1    │  │  Pod 2    │  │  Pod N    │
        │ (NestJS)  │  │ (NestJS)  │  │ (NestJS)  │
        └───────────┘  └───────────┘  └───────────┘
                             │
              ┌──────────────┼──────────────┐
              ▼              ▼              ▼
        ┌───────────┐  ┌───────────┐  ┌───────────┐
        │PostgreSQL │  │PostgreSQL │  │  Redis    │
        │ Primary   │  │ Replica   │  │ Cluster   │
        └───────────┘  └───────────┘  └───────────┘
```

### 3.2 Production Docker Compose

```yaml
# docker-compose.prod.yml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: widya
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_INITDB_ARGS: "--auth-host=scram-sha-256"
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./backups:/backups
    deploy:
      resources:
        limits:
          memory: 4G
        reservations:
          memory: 2G
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER}"]
      interval: 30s
      timeout: 10s
      retries: 3
    networks:
      - widya-internal

  redis:
    image: redis:7-alpine
    command: >
      redis-server
      --appendonly yes
      --maxmemory 1gb
      --maxmemory-policy allkeys-lru
      --save 900 1
      --save 300 10
      --save 60 10000
    volumes:
      - redis_data:/data
    deploy:
      resources:
        limits:
          memory: 2G
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 30s
      timeout: 10s
      retries: 3
    networks:
      - widya-internal

  backend:
    image: ${REGISTRY}/widya-backend:${VERSION}
    environment:
      - DATABASE_URL=postgresql://${DB_USER}:${DB_PASSWORD}@postgres:5432/widya?schema=public
      - REDIS_URL=redis://redis:6379
      - NODE_ENV=production
      - PORT=3001
    deploy:
      replicas: 3
      resources:
        limits:
          memory: 1G
          cpus: '1'
        reservations:
          memory: 512M
          cpus: '0.5'
      restart_policy:
        condition: on-failure
        delay: 5s
        max_attempts: 3
      update_config:
        parallelism: 1
        delay: 10s
        order: start-first
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3001/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
    networks:
      - widya-internal
      - widya-external
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy

  frontend:
    image: ${REGISTRY}/widya-frontend:${VERSION}
    environment:
      - NEXT_PUBLIC_API_URL=https://api.widya.app
      - NODE_ENV=production
    deploy:
      replicas: 2
      resources:
        limits:
          memory: 512M
          cpus: '0.5'
      restart_policy:
        condition: on-failure
      update_config:
        parallelism: 1
        delay: 10s
    networks:
      - widya-external

  nginx:
    image: nginx:alpine
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/conf.d:/etc/nginx/conf.d:ro
      - ./certs:/etc/nginx/certs:ro
    ports:
      - "80:80"
      - "443:443"
    deploy:
      replicas: 2
      resources:
        limits:
          memory: 256M
    networks:
      - widya-external
    depends_on:
      - frontend
      - backend

volumes:
  postgres_data:
    driver: local
  redis_data:
    driver: local

networks:
  widya-internal:
    driver: overlay
    internal: true
  widya-external:
    driver: overlay
```

### 3.3 Nginx Configuration

```nginx
# nginx/conf.d/widya.conf
upstream frontend {
    least_conn;
    server frontend:3000 max_fails=3 fail_timeout=30s;
    keepalive 32;
}

upstream backend {
    least_conn;
    server backend:3001 max_fails=3 fail_timeout=30s;
    keepalive 32;
}

# HTTP -> HTTPS redirect
server {
    listen 80;
    server_name widya.app *.widya.app;
    return 301 https://$server_name$request_uri;
}

# Frontend
server {
    listen 443 ssl http2;
    server_name widya.app;
    
    ssl_certificate /etc/nginx/certs/widya.app.crt;
    ssl_certificate_key /etc/nginx/certs/widya.app.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    
    # Security headers
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://api.widya.app;" always;
    
    # Static assets with caching
    location /_next/static/ {
        proxy_pass http://frontend;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
    
    location / {
        proxy_pass http://frontend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}

# API Backend
server {
    listen 443 ssl http2;
    server_name api.widya.app;
    
    ssl_certificate /etc/nginx/certs/widya.app.crt;
    ssl_certificate_key /etc/nginx/certs/widya.app.key;
    
    # Security headers
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    
    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=100r/s;
    limit_req zone=api burst=200 nodelay;
    
    location / {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        
        # Buffering
        proxy_buffering on;
        proxy_buffer_size 4k;
        proxy_buffers 8 4k;
    }
    
    # Health check (no rate limit)
    location /health {
        proxy_pass http://backend;
        access_log off;
    }
}

# Tenant subdomains (wildcard)
server {
    listen 443 ssl http2;
    server_name *.widya.app;
    
    ssl_certificate /etc/nginx/certs/widya.app.crt;
    ssl_certificate_key /etc/nginx/certs/widya.app.key;
    
    location / {
        proxy_pass http://frontend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Pass tenant info to frontend
        proxy_set_header X-Tenant-Slug $http_host;
    }
}
```

---

## 4. Kubernetes Deployment (Helm)

### 4.1 Values File (values-production.yaml)

```yaml
# values-production.yaml
global:
  imageRegistry: "ghcr.io/drumiery"
  imageTag: "v1.2.0"
  domain: "widya.app"
  tlsSecretName: "widya-tls"

postgresql:
  enabled: true
  primary:
    persistence:
      size: 100Gi
      storageClass: "fast-ssd"
    resources:
      limits:
        memory: 4Gi
        cpu: 2000m
      requests:
        memory: 2Gi
        cpu: 1000m
    postgresqlPassword: "${DB_PASSWORD}"
    postgresqlUsername: "widya"
    postgresqlDatabase: "widya"
  readReplicas:
    enabled: true
    count: 1
    resources:
      limits:
        memory: 2Gi
        cpu: 1000m

redis:
  enabled: true
  cluster:
    enabled: true
    nodes: 3
  master:
    persistence:
      size: 10Gi
    resources:
      limits:
        memory: 2Gi
        cpu: 1000m
  replica:
    count: 3

backend:
  replicaCount: 3
  autoscaling:
    enabled: true
    minReplicas: 3
    maxReplicas: 20
    targetCPUUtilizationPercentage: 70
    targetMemoryUtilizationPercentage: 80
  resources:
    limits:
      memory: 1Gi
      cpu: 1000m
    requests:
      memory: 512Mi
      cpu: 500m
  env:
    NODE_ENV: "production"
    PORT: "3001"
    DATABASE_URL: "postgresql://widya:${DB_PASSWORD}@postgresql-primary:5432/widya?schema=public"
    REDIS_URL: "redis://redis-master:6379"
  livenessProbe:
    httpGet:
      path: /health
      port: 3001
    initialDelaySeconds: 30
    periodSeconds: 10
  readinessProbe:
    httpGet:
      path: /health
      port: 3001
    initialDelaySeconds: 10
    periodSeconds: 5

frontend:
  replicaCount: 2
  autoscaling:
    enabled: true
    minReplicas: 2
    maxReplicas: 10
    targetCPUUtilizationPercentage: 70
  resources:
    limits:
      memory: 512Mi
      cpu: 500m
    requests:
      memory: 256Mi
      cpu: 250m
  env:
    NODE_ENV: "production"
    NEXT_PUBLIC_API_URL: "https://api.widya.app"

ingress:
  enabled: true
  className: "nginx"
  annotations:
    cert-manager.io/cluster-issuer: "letsencrypt-prod"
    nginx.ingress.kubernetes.io/rate-limit: "100"
    nginx.ingress.kubernetes.io/proxy-body-size: "10m"
    nginx.ingress.kubernetes.io/proxy-read-timeout: "60"
    nginx.ingress.kubernetes.io/proxy-send-timeout: "60"
  hosts:
    - host: widya.app
      paths:
        - path: /
          pathType: Prefix
          service: frontend
    - host: api.widya.app
      paths:
        - path: /
          pathType: Prefix
          service: backend
  tls:
    - secretName: widya-tls
      hosts:
        - widya.app
        - api.widya.app
        - "*.widya.app"

monitoring:
  prometheus:
    enabled: true
    serviceMonitor:
      enabled: true
  grafana:
    enabled: true
    dashboards:
      default:
        widya-overview:
          json: |
            { ... dashboard JSON ... }

backup:
  enabled: true
  schedule: "0 2 * * *"  # Daily at 2 AM
  retention: "30d"
  destination: "s3://widya-backups/production"
```

### 4.2 Deploy Commands

```bash
# 1. Add Helm repo
helm repo add widya https://charts.widya.app
helm repo update

# 2. Create namespace
kubectl create namespace production

# 3. Create secrets
kubectl create secret generic widya-secrets \
  --namespace production \
  --from-literal=DB_PASSWORD="${DB_PASSWORD}" \
  --from-literal=JWT_SECRET="${JWT_SECRET}" \
  --from-literal=JWT_REFRESH_SECRET="${JWT_REFRESH_SECRET}" \
  --from-literal=REDIS_PASSWORD="${REDIS_PASSWORD}"

# 4. Install/Upgrade
helm upgrade --install widya widya/widya \
  --namespace production \
  --values values-production.yaml \
  --wait --timeout 10m

# 5. Verify deployment
kubectl get pods -n production -w
kubectl get ingress -n production
```

---

## 5. Environment Variables Reference

### 5.1 Backend (.env)

```env
# Application
NODE_ENV=production
PORT=3001
API_PREFIX=api/v1
FRONTEND_URL=https://widya.app

# Database
DATABASE_URL="postgresql://user:pass@host:5432/widya?schema=public"
DATABASE_READ_REPLICA_URL="postgresql://user:pass@replica:5432/widya?schema=public"
DB_POOL_SIZE=20

# Redis
REDIS_URL="redis://host:6379"
REDIS_TLS=false

# JWT (Generate with: openssl rand -base64 32)
JWT_SECRET="your-super-secret-jwt-key-min-32-chars"
JWT_REFRESH_SECRET="your-super-secret-refresh-key-min-32-chars"
JWT_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# Email (SMTP)
SMTP_HOST="smtp.postmarkapp.com"
SMTP_PORT=587
SMTP_USER="your-api-token"
SMTP_PASS="your-api-token"
SMTP_FROM="noreply@widya.app"

# Object Storage (S3/MinIO)
S3_ENDPOINT="https://s3.amazonaws.com"
S3_REGION="ap-southeast-1"
S3_BUCKET="widya-uploads"
S3_ACCESS_KEY="your-access-key"
S3_SECRET_KEY="your-secret-key"

# Payment Gateways
MIDTRANS_SERVER_KEY="SB-Mid-server-xxxx"
MIDTRANS_CLIENT_KEY="SB-Mid-client-xxxx"
MIDTRANS_IS_PRODUCTION=false
XENDIT_API_KEY="xnd_development_xxxx"

# Monitoring
OTEL_EXPORTER_OTLP_ENDPOINT="https://otel.widya.app:4318"
SENTRY_DSN="https://xxx@sentry.io/xxx"

# Feature Flags
ENABLE_SWAGGER=false
ENABLE_METRICS=true
LOG_LEVEL="info"
```

### 5.2 Frontend (.env.local)

```env
NEXT_PUBLIC_API_URL=https://api.widya.app
NEXT_PUBLIC_APP_URL=https://widya.app
NEXT_PUBLIC_ENABLE_PWA=true
NEXT_PUBLIC_ENABLE_ANALYTICS=true
```

---

## 6. SSL/TLS Certificate Management

### 6.1 Let's Encrypt (Cert-Manager)

```bash
# Install cert-manager
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.13.0/cert-manager.yaml

# Create ClusterIssuer
cat <<EOF | kubectl apply -f -
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: letsencrypt-prod
spec:
  acme:
    server: https://acme-v02.api.letsencrypt.org/directory
    email: admin@widya.app
    privateKeySecretRef:
      name: letsencrypt-prod-key
    solvers:
    - http01:
        ingress:
          class: nginx
EOF
```

### 6.2 Wildcard Certificate (DNS Challenge)

```bash
# For *.widya.app wildcard
cat <<EOF | kubectl apply -f -
apiVersion: cert-manager.io/v1
kind: Certificate
metadata:
  name: widya-wildcard
  namespace: production
spec:
  secretName: widya-tls
  issuerRef:
    name: letsencrypt-prod
    kind: ClusterIssuer
  commonName: "*.widya.app"
  dnsNames:
    - "widya.app"
    - "*.widya.app"
  secretTemplate:
    annotations:
      cert-manager.io/alt-names: "widya.app,*.widya.app"
EOF
```

---

## 7. Database Backup & Restore

### 7.1 Automated Backup (CronJob)

```yaml
# backup-cronjob.yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: postgres-backup
  namespace: production
spec:
  schedule: "0 2 * * *"  # Daily at 2 AM UTC
  successfulJobsHistoryLimit: 3
  failedJobsHistoryLimit: 1
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: backup
            image: postgres:16-alpine
            env:
            - name: PGPASSWORD
              valueFrom:
                secretKeyRef:
                  name: widya-secrets
                  key: DB_PASSWORD
            command:
            - /bin/sh
            - -c
            - |
              pg_dump -h postgresql-primary -U widya -d widya \
                --no-owner --no-privileges --format=custom \
                | gzip > /backups/widya_$(date +%Y%m%d_%H%M%S).dump
              aws s3 cp /backups/widya_$(date +%Y%m%d_%H%M%S).dump \
                s3://widya-backups/production/
              # Cleanup local files older than 7 days
              find /backups -name "widya_*.dump" -mtime +7 -delete
            volumeMounts:
            - name: backup-storage
              mountPath: /backups
          volumes:
          - name: backup-storage
            emptyDir: {}
          restartPolicy: OnFailure
```

### 7.2 Restore Procedure

```bash
# 1. Download backup from S3
aws s3 cp s3://widya-backups/production/widya_20241212_020000.dump ./restore.dump

# 2. Restore to database
gunzip -c restore.dump | pg_restore -h localhost -U widya -d widya \
  --clean --if-exists --no-owner --no-privileges

# 3. Run migrations if needed
npx prisma migrate deploy
```

---

## 8. Disaster Recovery

### 8.1 RPO/RTO Targets

| Scenario | RPO | RTO | Procedure |
|----------|-----|-----|-----------|
| Single pod failure | 0 | < 30s | Kubernetes auto-restart |
| Database primary failure | < 1 min | < 5 min | Promote replica |
| Region outage | < 1 hour | < 4 hours | Cross-region restore |
| Data corruption | < 24 hours | < 2 hours | Point-in-time recovery |
| Ransomware | < 24 hours | < 4 hours | Immutable backup restore |

### 8.2 Runbook: Database Failover

```bash
# 1. Check replica status
kubectl exec -it postgresql-replica-0 -n production -- \
  psql -U widya -c "SELECT pg_is_in_recovery();"

# 2. Promote replica
kubectl exec -it postgresql-replica-0 -n production -- \
  pg_ctl promote -D /var/lib/postgresql/data

# 3. Update DNS/ConfigMap to point to new primary
kubectl patch configmap widya-config -n production \
  -p '{"data":{"DATABASE_URL":"postgresql://widya:xxx@postgresql-replica-0:5432/widya"}}'

# 4. Rollout restart backend
kubectl rollout restart deployment/backend -n production
```

---

## 9. Monitoring & Alerting

### 9.1 Key Dashboards (Grafana)
- **Widya Overview**: Request rate, error rate, latency (RED metrics)
- **Database**: Connections, query latency, cache hit ratio
- **Redis**: Memory, connections, eviction rate
- **Business**: Active tenants, transactions/min, revenue
- **Kubernetes**: Pod status, HPA, resource usage

### 9.2 Critical Alerts (PrometheusRule)

```yaml
apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata:
  name: widya-critical-alerts
  namespace: monitoring
spec:
  groups:
  - name: widya.critical
    rules:
    - alert: BackendDown
      expr: up{job="widya-backend"} == 0
      for: 1m
      labels:
        severity: critical
      annotations:
        summary: "Backend instance {{ $labels.instance }} down"
        
    - alert: HighErrorRate
      expr: |
        sum(rate(http_requests_total{job="widya-backend",status=~"5.."}[5m]))
        /
        sum(rate(http_requests_total{job="widya-backend"}[5m])) > 0.05
      for: 2m
      labels:
        severity: critical
        
    - alert: DatabaseConnectionsHigh
      expr: |
        pg_stat_database_numbackends / pg_settings_max_connections > 0.8
      for: 5m
      labels:
        severity: warning
        
    - alert: DiskSpaceCritical
      expr: |
        (node_filesystem_avail_bytes / node_filesystem_size_bytes) < 0.1
      for: 5m
      labels:
        severity: critical
```

---

## 10. Rollback Procedures

### 10.1 Docker Compose Rollback

```bash
# 1. Tag current images as backup
docker tag widya-backend:latest widya-backend:backup-$(date +%Y%m%d)
docker tag widya-frontend:latest widya-frontend:backup-$(date +%Y%m%d)

# 2. Pull previous version
docker pull ghcr.io/drumiery/widya-backend:v1.1.0
docker pull ghcr.io/drumiery/widya-frontend:v1.1.0

# 3. Update docker-compose.yml image tags
# 4. Deploy
docker-compose up -d

# 5. Run migrations if needed (down)
docker-compose exec backend npm run db:migrate:down
```

### 10.2 Kubernetes Rollback

```bash
# Check rollout history
kubectl rollout history deployment/backend -n production

# Rollback to previous revision
kubectl rollout undo deployment/backend -n production

# Rollback to specific revision
kubectl rollout undo deployment/backend -n production --to-revision=3

# Verify
kubectl rollout status deployment/backend -n production
```

---

## 11. Security Hardening Checklist

- [ ] All secrets in Kubernetes Secrets / Vault (not ConfigMaps)
- [ ] Network Policies: deny-all default, explicit allow
- [ ] Pod Security Standards: restricted profile
- [ ] Runtime security: Falco / Sysdig
- [ ] Image scanning: Trivy in CI/CD
- [ ] Dependency scanning: Dependabot + Snyk
- [ ] WAF rules: OWASP Core Rule Set
- [ ] TLS 1.3 only, HSTS enabled
- [ ] Security headers on all responses
- [ ] Rate limiting at Gateway + Application
- [ ] Audit logging enabled for all mutations
- [ ] Regular penetration testing (quarterly)

---

*Deployment guide validated on: AWS EKS, GCP GKE, Azure AKS, Self-hosted K3s*