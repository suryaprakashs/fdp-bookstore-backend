# 05 — Deployment Architecture

> **Status**: Production-Ready Reference  
> **Last Updated**: 2026-11-29  
> **Platform Target**: IBM Code Engine (primary) · AWS App Runner (secondary)

---

## 1. Architecture Overview

The Bookstore API is a stateless, containerised Node.js service. It externalises all state to a managed relational database, so the container itself can be scaled horizontally or replaced at any time.

```mermaid
graph TD
    subgraph Internet
        Client["Browser / Mobile App"]
    end

    subgraph CDN_WAF["CDN + WAF"]
        WAF["IBM Cloud Internet Services\n(WAF · DDoS · TLS 1.3 termination)"]
    end

    subgraph Platform["IBM Code Engine  |  AWS App Runner"]
        API["bookstore-api\nNode.js 22 / TypeScript\nContainer (UBI 9)\nPort 3000 · 127.0.0.1"]
    end

    subgraph DataLayer["Data Layer"]
        PG["IBM Cloud Databases for PostgreSQL\n(HA, 3-node, TLS enforced)\nor AWS RDS PostgreSQL 16 Multi-AZ"]
    end

    subgraph Secrets["Secrets Management"]
        SM["IBM Secrets Manager\nor AWS Secrets Manager\n(JWT_SECRET · DB credentials)"]
    end

    subgraph Registry["Container Registry"]
        ICR["IBM Container Registry\nor Amazon ECR\n(image: bookstore-api:sha)"]
    end

    subgraph Observability["Observability"]
        LOG["IBM Log Analysis / CloudWatch Logs\n(structured JSON · morgan combined)"]
        MON["IBM Cloud Monitoring / CloudWatch Metrics\n(CPU · memory · p95 latency · error rate)"]
        ALR["PagerDuty / SNS Alerts\n(5xx > 1% · p95 > 500 ms · DB conn fail)"]
    end

    subgraph CI_CD["CI/CD — GitHub Actions"]
        GHA["lint-and-build → test → validate-openapi → docker-build → deploy"]
    end

    Client -->|HTTPS| WAF
    WAF -->|HTTPS internal| API
    API -->|TLS 1.3 encrypted| PG
    API -->|read-once at startup| SM
    SM -.->|injected as env vars| API
    ICR -->|pull on deploy| API
    GHA -->|push image| ICR
    GHA -->|trigger revision| API
    API -->|stdout JSON| LOG
    API -->|metrics scrape| MON
    MON -->|threshold breach| ALR
```

---

## 2. Component Responsibilities

| Component | Purpose | Config |
|---|---|---|
| **IBM CIS / AWS CloudFront + WAF** | TLS 1.3 termination, WAF rules (OWASP top-10), DDoS mitigation | Custom domain, managed cert |
| **IBM Code Engine / AWS App Runner** | Runs the stateless API container; auto-scales 1–10 replicas; built-in HTTPS proxy | Min instances: 1, max: 10, concurrency: 80 |
| **IBM Cloud DB for PostgreSQL / AWS RDS** | Primary datastore; HA with automatic failover; daily backups retained 30 days | db.r6g.large (AWS) · 2 vCPU / 8 GB |
| **IBM Secrets Manager / AWS Secrets Manager** | Stores JWT secrets, DB credentials; rotated every 90 days; zero secrets in env files | Auto-rotation enabled |
| **IBM Container Registry / Amazon ECR** | Private container registry; image scanning on push (CVE detection) | Lifecycle policy: keep latest 10 |
| **IBM Log Analysis / CloudWatch** | Aggregates structured JSON logs from all containers; retention 90 days | Alarms: error rate, latency |
| **GitHub Actions** | CI/CD: type-check → test → OpenAPI lint → Docker build → deploy | Branch protection on `main` |

---

## 3. Security Controls

### Network
- TLS 1.3 everywhere (CIS → App Runner, App Runner → PostgreSQL)
- API binds to `127.0.0.1` inside the container — the platform proxy is the only ingress
- PostgreSQL is in a private VPC subnet; no public endpoint
- No services bound to `0.0.0.0`

### Authentication & Authorisation
- JWT HS256 with `JWT_SECRET` ≥ 64 characters (enforced at startup in production)
- Access tokens expire in 15 minutes; refresh tokens in 7 days (httpOnly cookie)
- RBAC enforced server-side: `GUEST` → `CUSTOMER` → `ADMIN`
- All secrets injected at runtime from Secrets Manager; zero hardcoded credentials

### Container
- Base: `registry.redhat.io/ubi9/nodejs-22-minimal` (Red Hat UBI 9, actively maintained)
- Runs as uid 1001 (non-root)
- Read-only root filesystem where possible
- Image scanned on every push (Trivy in CI + registry scan on pull)

### Input Validation
- All request bodies and query strings validated with Zod schemas
- Parameterised SQLite queries (never string interpolation)
- RFC 7807 ProblemDetails error responses — no stack traces leaked to clients

### Data
- Sensitive fields (passwords) hashed with bcryptjs (12 rounds)
- Gift point balances protected by `CHECK (balance_after >= 0)` DB constraint
- Optimistic locking (`version` column) on orders, cart, books

---

## 4. Deployment Steps (IBM Code Engine)

```bash
# 1. Build & push image
docker build -t icr.io/<namespace>/bookstore-api:$SHA .
docker push icr.io/<namespace>/bookstore-api:$SHA

# 2. Create / update application
ibmcloud ce application update \
  --name bookstore-api \
  --image icr.io/<namespace>/bookstore-api:$SHA \
  --port 3000 \
  --min-scale 1 \
  --max-scale 10 \
  --env NODE_ENV=production \
  --env-from-secret bookstore-secrets   # JWT_SECRET, JWT_REFRESH_SECRET, DB credentials

# 3. Verify health
curl https://bookstore-api.<project>.us-south.codeengine.appdomain.cloud/health
```

---

## 5. Environment Variables (Production)

| Variable | Source | Required |
|---|---|---|
| `NODE_ENV` | Platform config | Yes (`production`) |
| `PORT` | Platform config | No (default `3000`) |
| `DB_PATH` | Platform config | No (SQLite dev only) |
| `JWT_SECRET` | Secrets Manager | **Yes** in production |
| `JWT_REFRESH_SECRET` | Secrets Manager | **Yes** in production |
| `JWT_EXPIRES_IN` | Platform config | No (default `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | Platform config | No (default `7d`) |
| `CORS_ORIGIN` | Platform config | No (default `http://localhost:5173`) |

---

## 6. Production Readiness Checklist

### Application
- [x] TypeScript strict mode — zero `any` escapes in business logic
- [x] RFC 7807 ProblemDetails error responses — no stack traces to clients
- [x] Zod validation on all inputs (body, query, params)
- [x] Parameterised queries — no SQL injection surface
- [x] Idempotent seed — safe to replay; `is_deleted` soft-deletes throughout
- [x] Optimistic locking (`version`) on mutable aggregates
- [x] 61 integration tests — all 12 customer journeys covered
- [x] OpenAPI 3.1.0 contract — Spectral-validated in CI

### Security
- [x] Non-root container user (uid 1001)
- [x] Red Hat UBI 9 base image (registry.redhat.io)
- [x] No hardcoded secrets — `.env.example` only, `.gitignore` covers `.env`
- [x] TLS 1.3 at platform edge; encrypted DB connection
- [x] RBAC enforced server-side; role embedded in JWT
- [x] `helmet()` middleware (security headers)
- [x] CORS restricted to configured origin
- [x] bcryptjs 12 rounds for password hashing

### Operations
- [x] `GET /health` with database liveness check
- [x] Structured JSON logging (morgan + JSON in production)
- [x] Graceful shutdown (SIGTERM handler in `server.ts`)
- [x] Container HEALTHCHECK configured
- [x] Named Docker volumes for data persistence
- [x] CI pipeline: type-check → test → OpenAPI lint → Docker build

### Data
- [x] UUID v4 primary keys throughout
- [x] Audit columns (`created_at`, `created_by`, `updated_at`, `updated_by`)
- [x] Soft delete (`is_deleted`) on all user-facing entities
- [x] DB-level `CHECK` constraints (prices, stock, gift point balance)
- [x] PostgreSQL DDL (`001_schema.sql`) and seed (`002_seed.sql`) ready for production

---

## 7. Scaling & SLA Targets

| Metric | Target |
|---|---|
| Availability | 99.9% monthly uptime |
| p50 response time | < 50 ms |
| p95 response time | < 200 ms |
| p99 response time | < 500 ms |
| Max concurrent users | 500 (single replica) |
| Auto-scale trigger | CPU > 70% or concurrency > 60 |
| RTO | < 5 minutes (container restart) |
| RPO | < 24 hours (daily DB backup) |
