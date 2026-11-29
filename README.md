# 📚 Bookstore API

> **Online eCommerce Bookstore** — Production-grade REST API  
> Built with **Node.js 22 · TypeScript · Express · SQLite (dev) · PostgreSQL (prod)**  
> Spec-driven development with **IBM Bob AI** — 12 customer journeys, 61 integration tests, OpenAPI 3.1 contract

[![CI](https://github.com/your-org/capstone-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/your-org/capstone-ecommerce/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/tests-61%20passing-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)
![OpenAPI](https://img.shields.io/badge/OpenAPI-3.1.0-orange)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [12 Customer Journeys](#2-12-customer-journeys)
3. [Spec-Driven Development with IBM Bob](#3-spec-driven-development-with-ibm-bob)
4. [Tech Stack](#4-tech-stack)
5. [Architecture](#5-architecture)
6. [Quick Start](#6-quick-start)
7. [Demo Credentials](#7-demo-credentials)
8. [API Endpoints](#8-api-endpoints)
9. [Docker Usage](#9-docker-usage)
10. [Project Structure](#10-project-structure)
11. [Running Tests](#11-running-tests)
12. [Environment Variables](#12-environment-variables)

---

## 1. Project Overview

A fully functional, production-ready bookstore backend that demonstrates spec-driven API development using **IBM Bob** as the principal architect. The system covers the complete customer lifecycle — from anonymous browsing through purchase, payment, delivery tracking, reviews, and personalised recommendations.

**Key capabilities:**
- 🛒 Full shopping cart with real-time stock validation
- 💳 Multi-method payment (Credit Card, Debit Card, UPI, Wallet)
- 🎁 Gift points earn/redeem system with full ledger
- 📦 Order management with 48-hour cancellation window
- ⭐ Verified-purchase book reviews with admin moderation
- 🤖 Personalised recommendations based on co-purchase history
- 🔐 JWT authentication with RBAC (GUEST · CUSTOMER · ADMIN)
- 📄 OpenAPI 3.1.0 contract with live Swagger UI

---

## 2. 12 Customer Journeys

| # | Journey | Key Endpoints |
|---|---|---|
| 1 | **Login Page & Guest Browsing** | `GET /categories`, `GET /books`, `GET /publishers`, `GET /authors` |
| 2 | **User Registration & JWT Auth** | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `POST /auth/refresh` |
| 3 | **Access Catalogue by Category** | `GET /categories/:id/books`, `GET /categories/tree` |
| 4 | **Browse by Brand / Publisher / Author** | `GET /publishers/:id/books`, `GET /authors/:id/books`, `GET /books?q=&sortBy=&minPrice=` |
| 5 | **Select Category of Products** | `GET /books?categoryId=&page=&limit=` |
| 6 | **Select Book + Delivery Date + Related** | `GET /books/:id`, `GET /books/:id/related` |
| 7 | **Cart: Add / Update / Remove** | `POST /cart/items`, `PATCH /cart/items/:bookId`, `DELETE /cart/items/:bookId` |
| 8 | **Order History + Buy Again + Recommendations** | `GET /orders`, `POST /orders/:id/buy-again`, `GET /recommendations` |
| 9 | **Manage Delivery Addresses** | `GET /addresses`, `POST /addresses`, `PATCH /addresses/:id`, `POST /addresses/:id/set-default` |
| 10 | **Redeem Gift Points at Checkout** | `GET /gift-points`, `GET /gift-points/preview`, `GET /gift-points/ledger` |
| 11 | **Initiate & Confirm Payment** | `POST /payments/orders/:id/initiate`, `POST /payments/callback`, `GET /payments/orders/:id/status` |
| 12 | **Purchase Confirmation & Cancel Order** | `POST /orders` (checkout), `POST /orders/:id/cancel` (within 48 h) |

**Also supported:** Wishlist (`/wishlist`) · Book Reviews & Ratings (`/books/:id/reviews`)

---

## 3. Spec-Driven Development with IBM Bob

This project was built entirely spec-first using **IBM Bob** as the principal architect, following a strict artifact-driven workflow:

```
IBM Bob Workflow
────────────────────────────────────────────────────────────────────
 Step 1 │ docs/01-requirements.md     │ 54 FRs across 12 journeys
 Step 2 │ docs/02-domain-model.md     │ DDD contexts, aggregates, state machines
 Step 3 │ docs/03-data-model.md       │ 3NF schema, 20 tables, ER diagram
 Step 4 │ db/postgres/001_schema.sql  │ PostgreSQL DDL (executable)
 Step 5 │ db/postgres/002_seed.sql    │ Realistic seed data (15 books, 2 orders)
 Step 6 │ api/openapi.yaml            │ OpenAPI 3.1.0 contract (61 operations)
 Step 7 │ src/                        │ Implementation (schema → repo → svc → route)
 Step 8 │ src/tests/integration.test  │ 61 integration tests, all journeys covered
 Step 9 │ Dockerfile + CI/CD          │ Production deployment artifacts
────────────────────────────────────────────────────────────────────
```

Each step was validated before the next began — no code was written until the full spec was locked.

---

## 4. Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Runtime | Node.js | 22 LTS |
| Language | TypeScript (strict) | 5.5 |
| Web framework | Express | 4.19 |
| Validation | Zod | 3.24 |
| Auth | jsonwebtoken (HS256) | 9.0 |
| Password hashing | bcryptjs (pure JS) | 2.4 |
| Database (dev) | node:sqlite (`DatabaseSync`) | built-in |
| Database (prod) | PostgreSQL | 16 |
| API docs | swagger-ui-express | 5.0 |
| Security headers | helmet | 8.0 |
| Testing | Vitest + supertest | 5.1 |
| Container base | Red Hat UBI 9 (nodejs-22-minimal) | latest |
| CI/CD | GitHub Actions | — |

---

## 5. Architecture

### Layered Module Architecture

```mermaid
graph TD
    subgraph HTTP["HTTP Layer"]
        REQ["Incoming Request"]
        MW["Middleware Stack\nhelmet · cors · morgan · cookieParser · json"]
    end

    subgraph Auth["Auth Middleware"]
        JWT["authenticate / optionalAuth / requireRole\n(JWT HS256 · RBAC)"]
    end

    subgraph Validation["Validation"]
        ZOD["Zod Schema Validation\n(body · query · params)"]
    end

    subgraph Modules["Route Handlers (14 modules)"]
        RT["auth · categories · publishers · authors · books\ncart · addresses · gift-points · recommendations\nwishlist · reviews · orders · payments · health"]
    end

    subgraph Services["Service Layer"]
        SVC["Business Logic\n(BookService · CategoryService · AuthService)"]
    end

    subgraph Repository["Repository Layer"]
        REPO["Data Access\n(BookRepository · CategoryRepository · AuthRepository)"]
    end

    subgraph DB["Database"]
        SQLITE["SQLite (dev)\nnode:sqlite DatabaseSync\nWAL mode · FK enforced"]
        PG["PostgreSQL 16 (prod)\nManaged HA · TLS 1.3"]
    end

    subgraph Error["Error Handling"]
        ERR["RFC 7807 ProblemDetails\nNotFound · Conflict · Forbidden\nUnprocessableEntity · Unauthorized"]
    end

    REQ --> MW --> JWT --> ZOD --> RT --> SVC --> REPO
    REPO --> SQLITE
    REPO --> PG
    RT -->|"throws AppError"| ERR
    ERR -->|"application/problem+json"| REQ
```

### Request Flow (Checkout Example)

```
POST /api/v1/orders
  │
  ├─ helmet/cors/morgan (middleware)
  ├─ authenticate()      → verify JWT, attach req.user
  ├─ validate(CheckoutSchema) → Zod parse body
  │
  ├─ orders.routes.ts
  │   ├─ validate address ownership
  │   ├─ load active cart + items
  │   ├─ check stock for each item (BookRepository)
  │   ├─ validate gift points balance
  │   ├─ BEGIN TRANSACTION
  │   │   ├─ INSERT orders
  │   │   ├─ INSERT order_items
  │   │   ├─ UPDATE books stock (decrement)
  │   │   ├─ INSERT order_status_history
  │   │   ├─ UPDATE gift_point_ledger (if redeeming)
  │   │   └─ UPDATE carts status=CHECKED_OUT
  │   └─ COMMIT
  │
  └─ 201 { id, orderNumber, status: "PENDING_PAYMENT", ... }
```

---

## 6. Quick Start

### Prerequisites

- Node.js **22 LTS** (`node --version`)
- npm **10+** (`npm --version`)

### Run locally (SQLite — zero config)

```bash
# 1. Clone
git clone https://github.com/your-org/capstone-ecommerce.git
cd capstone-ecommerce

# 2. Install dependencies
npm install

# 3. Build TypeScript
npm run build

# 4. Start the server
npm start
# → [seed] Seeding database...
# → [server] Bookstore API listening on http://127.0.0.1:3000
# → [server] Swagger UI: http://127.0.0.1:3000/api-docs

# 5. Open Swagger UI
# http://127.0.0.1:3000/api-docs
```

### Development (hot-reload)

```bash
npm run dev
# Uses tsx --watch; rebuilds on every save
```

### Seed only

```bash
npm run seed
# Re-seeds the database idempotently (skips if already seeded)
```

---

## 7. Demo Credentials

Use these credentials with `POST /api/v1/auth/login` or the Swagger UI **Authorize** button:

| Role | Email | Password | Gift Points |
|---|---|---|---|
| **CUSTOMER** | `customer@bookstore.com` | `Password123!` | 350 pts |
| **ADMIN** | `admin@bookstore.com` | `Admin123!` | 0 pts |

The seed database includes:
- **15 books** across 10 categories (Fiction, Technology, Self-Help, Children, Non-Fiction)
- **6 authors** · **5 publishers**
- **2 past orders** (1 DELIVERED, 1 CONFIRMED) with full status history
- **Active cart** with 2 items
- **Wishlist** with 2 books
- **2 approved reviews**
- **Gift point ledger** with earn/redeem/admin-adjust history

---

## 8. API Endpoints

Base URL: `http://127.0.0.1:3000/api/v1`  
Full interactive docs: `http://127.0.0.1:3000/api-docs`

### Auth
| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | — | Create customer account |
| `POST` | `/auth/login` | — | Login, receive JWT |
| `POST` | `/auth/refresh` | Cookie | Refresh access token |
| `GET` | `/auth/me` | JWT | Current user profile |

### Catalogue (read-only, unauthenticated)
| Method | Path | Description |
|---|---|---|
| `GET` | `/categories` | List all categories (flat) |
| `GET` | `/categories/tree` | Hierarchical category tree |
| `GET` | `/categories/:id/books` | Books in a category |
| `GET` | `/publishers` | List publishers |
| `GET` | `/publishers/:id/books` | Books by publisher |
| `GET` | `/authors` | List authors |
| `GET` | `/authors/:id/books` | Books by author |
| `GET` | `/books` | Search/filter/sort/paginate books |
| `GET` | `/books/:id` | Book detail + delivery dates |
| `GET` | `/books/:id/related` | Related books |
| `GET` | `/books/:id/reviews` | Approved reviews |

### Shopping (CUSTOMER)
| Method | Path | Description |
|---|---|---|
| `GET` | `/cart` | View cart |
| `POST` | `/cart/items` | Add book to cart |
| `PATCH` | `/cart/items/:bookId` | Update quantity (0 = remove) |
| `DELETE` | `/cart/items/:bookId` | Remove from cart |
| `DELETE` | `/cart` | Clear cart |
| `GET` | `/wishlist` | View wishlist |
| `POST` | `/wishlist/items` | Add to wishlist |
| `DELETE` | `/wishlist/items/:itemId` | Remove from wishlist |
| `POST` | `/wishlist/items/:itemId/move-to-cart` | Move wishlist item to cart |

### Addresses (CUSTOMER)
| Method | Path | Description |
|---|---|---|
| `GET` | `/addresses` | List delivery addresses |
| `POST` | `/addresses` | Add address (max 5) |
| `PATCH` | `/addresses/:id` | Update address |
| `DELETE` | `/addresses/:id` | Soft-delete address |
| `POST` | `/addresses/:id/set-default` | Set default address |

### Gift Points (CUSTOMER)
| Method | Path | Description |
|---|---|---|
| `GET` | `/gift-points` | Current balance |
| `GET` | `/gift-points/ledger` | Transaction history |
| `GET` | `/gift-points/preview` | Max redeemable with current cart |

### Orders & Payments (CUSTOMER)
| Method | Path | Description |
|---|---|---|
| `POST` | `/orders` | Checkout (place order from cart) |
| `GET` | `/orders` | Order history |
| `GET` | `/orders/:id` | Order detail |
| `POST` | `/orders/:id/cancel` | Cancel within 48 h |
| `POST` | `/orders/:id/buy-again` | Repopulate cart from past order |
| `POST` | `/payments/orders/:id/initiate` | Initiate payment session |
| `GET` | `/payments/orders/:id/status` | Payment status |
| `POST` | `/payments/callback` | Gateway webhook (no JWT) |

### Reviews (CUSTOMER · ADMIN)
| Method | Path | Description |
|---|---|---|
| `POST` | `/books/:id/reviews` | Post review (verified purchase) |
| `PATCH` | `/books/:id/reviews/:reviewId` | Edit own review |
| `DELETE` | `/books/:id/reviews/:reviewId` | Delete own review |
| `POST` | `/books/:id/reviews/:reviewId/moderate` | ADMIN: approve / reject |

### Recommendations
| Method | Path | Description |
|---|---|---|
| `GET` | `/recommendations` | Personalised (co-purchase) or bestseller fallback |

### Admin — Catalogue Management
| Method | Path | Description |
|---|---|---|
| `POST` | `/books` | Create book |
| `PATCH` | `/books/:id` | Update book |
| `DELETE` | `/books/:id` | Soft-delete book |
| `POST` | `/categories` | Create category |
| `PATCH` | `/categories/:id` | Update category |
| `DELETE` | `/categories/:id` | Soft-delete category |
| `POST` | `/authors` | Create author |
| `PATCH` | `/authors/:id` | Update author |
| `POST` | `/publishers` | Create publisher |
| `PATCH` | `/publishers/:id` | Update publisher |

---

## 9. Docker Usage

### Pull and run with Docker Compose (recommended)

```bash
# Start API + PostgreSQL (auto-seeds schema + data)
docker compose up --build

# API: http://127.0.0.1:3000
# Swagger UI: http://127.0.0.1:3000/api-docs

# Stop
docker compose down

# Stop and remove all volumes (clean state)
docker compose down -v
```

### Build and run API container only

```bash
# Build
docker build -t bookstore-api:latest .

# Run (SQLite mode)
docker run --rm \
  -p 127.0.0.1:3000:3000 \
  -e NODE_ENV=production \
  -e JWT_SECRET="$(openssl rand -hex 64)" \
  -e JWT_REFRESH_SECRET="$(openssl rand -hex 64)" \
  -v bookstore_data:/app/data \
  bookstore-api:latest
```

> **Note**: The Dockerfile uses `registry.redhat.io/ubi9/nodejs-22-minimal` (Red Hat UBI 9) as the base image. You may need to authenticate with `docker login registry.redhat.io` using a free Red Hat account before building.

---

## 10. Project Structure

```
capstone-ecommerce/
├── api/
│   └── openapi.yaml                   OpenAPI 3.1.0 contract (61 operations)
├── db/
│   └── postgres/
│       ├── 001_schema.sql             PostgreSQL DDL (20 tables, FK, indexes)
│       └── 002_seed.sql               Realistic seed data
├── docs/
│   ├── 01-requirements.md             54 Functional Requirements (12 journeys)
│   ├── 02-domain-model.md             DDD bounded contexts, aggregates, state machines
│   ├── 03-data-model.md               3NF relational design, ER diagram
│   ├── 04-api-governance-review.md    REST maturity, RBAC matrix, RFC 7807 compliance
│   └── 05-deployment-architecture.md  Cloud architecture, security controls, checklist
├── src/
│   ├── app.ts                         Express app factory (14 routers mounted)
│   ├── server.ts                      Entry point (schema → seed → listen)
│   ├── config/env.ts                  Typed environment configuration
│   ├── db/
│   │   ├── database.ts                DatabaseSync singleton (WAL + FK pragma)
│   │   ├── schema.ts                  SQLite DDL (mirrors PostgreSQL schema)
│   │   └── seed.ts                    Idempotent seed (15 books, demo users)
│   ├── middleware/
│   │   ├── auth.ts                    JWT authenticate / optionalAuth / requireRole
│   │   ├── errorHandler.ts            RFC 7807 global error + 404 handler
│   │   └── validate.ts                Zod validation middleware factory
│   ├── modules/                       14 feature modules (routes + service + repo)
│   │   ├── auth/
│   │   ├── books/
│   │   ├── categories/
│   │   ├── publishers/
│   │   ├── authors/
│   │   ├── cart/
│   │   ├── addresses/
│   │   ├── gift-points/
│   │   ├── orders/
│   │   ├── payments/
│   │   ├── recommendations/
│   │   ├── reviews/
│   │   ├── wishlist/
│   │   └── health/
│   ├── tests/
│   │   └── integration.test.ts        61 integration tests (all 12 journeys)
│   └── utils/
│       ├── cast.ts                    Type-safe node:sqlite cast helpers
│       ├── errors.ts                  RFC 7807 AppError hierarchy
│       └── pagination.ts             Shared pagination helpers
├── .env.example                       Environment variable template
├── .github/workflows/ci.yml           CI pipeline (type-check, test, OpenAPI, Docker)
├── Dockerfile                         Multi-stage production build (UBI 9 non-root)
├── docker-compose.yml                 API + PostgreSQL 16 local stack
├── package.json
├── tsconfig.json
└── vitest.config.mts
```

---

## 11. Running Tests

```bash
# Run all integration tests (61 tests, ~8 seconds)
npm test

# Watch mode
npm run test:watch
```

Tests use an **in-memory SQLite database** — no external dependencies, runs in CI.

### Test coverage by journey

| Journey | Tests |
|---|---|
| Guest Browsing | 6 |
| Registration & Auth | 6 |
| Catalogue, Search, Filter, Sort, Pagination | 7 |
| Book Detail & Related Products | 4 |
| Shopping Cart | 7 |
| Delivery Addresses | 4 |
| Gift Points | 3 |
| Order Placement + Payment + Cancel | 9 |
| Order History & Recommendations | 2 |
| Wishlist | 3 |
| Reviews & Ratings | 6 |
| Admin CRUD Operations | 4 |
| **Total** | **61** |

---

## 12. Environment Variables

Copy `.env.example` to `.env` and fill in production values:

```bash
cp .env.example .env
```

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP port to listen on |
| `NODE_ENV` | `development` | `development` / `production` / `test` |
| `DB_PATH` | `./data/bookstore.db` | SQLite database file path |
| `JWT_SECRET` | *(dev fallback)* | **Required in production** — min 64 chars |
| `JWT_REFRESH_SECRET` | *(dev fallback)* | **Required in production** — min 64 chars |
| `JWT_EXPIRES_IN` | `15m` | Access token TTL |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token TTL |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |

Generate secure secrets:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## License

MIT © 2026 — Bookstore API Capstone Project
