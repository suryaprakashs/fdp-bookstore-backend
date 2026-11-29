# 01 — Requirements Specification
**Project:** Online eCommerce Bookstore  
**Stack:** Node.js · TypeScript · Express · SQLite (dev) · PostgreSQL (prod)  
**Version:** 1.0  **Date:** 2026-11-29

---

## 1. User Roles

| Role | Description |
|------|-------------|
| `GUEST` | Unauthenticated visitor; browse-only, cannot checkout |
| `CUSTOMER` | Registered, authenticated user; full shopping lifecycle |
| `ADMIN` | Store staff; manage catalogue, orders, users |

---

## 2. Functional Requirements

### Journey 1 — Login Page & Guest Browsing
| ID | Requirement |
|----|-------------|
| FR-01 | The system shall display a home page with featured books, top categories, and promotional banners to unauthenticated visitors. |
| FR-02 | Guests shall browse the product catalogue, view book details, and read reviews without logging in. |
| FR-03 | The system shall present a login/register page with email + password fields. |
| FR-04 | Guests shall be redirected to login when attempting a protected action (add to cart, checkout). |

### Journey 2 — User Registration & JWT Authentication
| ID | Requirement |
|----|-------------|
| FR-05 | New users shall register with first name, last name, email, and password. |
| FR-06 | Passwords shall be hashed with bcrypt (cost factor ≥ 12) before storage. |
| FR-07 | On successful login the system shall return a short-lived JWT access token (15 min) and a long-lived refresh token (7 days) stored in an `httpOnly` cookie. |
| FR-08 | The `/auth/refresh` endpoint shall issue a new access token given a valid refresh token. |
| FR-09 | Role (`GUEST` → `CUSTOMER`) is encoded in the JWT payload; `ADMIN` role is set by another admin. |
| FR-10 | Accounts shall be soft-deleted, never hard-deleted. |

### Journey 3 — Access Product Catalogue by Category
| ID | Requirement |
|----|-------------|
| FR-11 | The catalogue shall support hierarchical categories (parent / child). |
| FR-12 | A category listing page shall return paginated books filtered by that category. |
| FR-13 | Each category shall expose a `slug` for SEO-friendly URLs. |

### Journey 4 — Browse by Brand / Publisher & Author (Search, Filter, Sort, Paginate)
| ID | Requirement |
|----|-------------|
| FR-14 | Users shall filter books by publisher, author, price range, average rating, and in-stock status. |
| FR-15 | Full-text keyword search shall operate over title, subtitle, author name, and ISBN. |
| FR-16 | Results shall be sortable by relevance, price (asc/desc), publication date, average rating, and best-seller rank. |
| FR-17 | All list endpoints shall support cursor-based or offset pagination with configurable page size (default 20, max 100). |

### Journey 5 — Select Category of Products
| ID | Requirement |
|----|-------------|
| FR-18 | Category tree shall be retrievable in a single API call for client-side menu rendering. |
| FR-19 | A book may belong to one primary category and multiple secondary (tag) categories. |

### Journey 6 — Select Book Product & Related Products
| ID | Requirement |
|----|-------------|
| FR-20 | A book detail page shall display: title, subtitle, authors, publisher, ISBN-13, cover image URL, description, price, discount price, average rating, review count, stock status, and tentative delivery date range (days). |
| FR-21 | Related books shall be pre-configured via a `book_related` association table (up to 10 per book). |
| FR-22 | Wishlist add/remove shall be available from the book detail page for authenticated users. |

### Journey 7 — Shopping Cart (Add / Update / Remove)
| ID | Requirement |
|----|-------------|
| FR-23 | Each authenticated user has at most one active cart. |
| FR-24 | A cart item holds book ID, quantity, and unit price snapshot at time of add. |
| FR-25 | Adding a book already in the cart shall increment quantity. |
| FR-26 | Removing the last unit of an item shall delete the cart item row. |
| FR-27 | Stock availability shall be verified before checkout, not at add-to-cart time. |

### Journey 8 — Order History, Buy Again & Personalised Recommendations
| ID | Requirement |
|----|-------------|
| FR-28 | Authenticated users shall view paginated order history sorted by placed date descending. |
| FR-29 | "Buy Again" shall add all items of a previous order back to the active cart. |
| FR-30 | Personalised recommendations shall surface books frequently bought together with items in the user's order history (simple co-purchase query; no ML required). |

### Journey 9 — Manage & Select Delivery Address
| ID | Requirement |
|----|-------------|
| FR-31 | A user may store multiple delivery addresses (max 5). |
| FR-32 | One address may be marked as the default. |
| FR-33 | Addresses shall include: recipient name, line 1, line 2, city, state, country, postal code, phone. |
| FR-34 | At checkout the user selects or creates a delivery address. |

### Journey 10 — Redeem Gift Points at Checkout
| ID | Requirement |
|----|-------------|
| FR-35 | Each user has a `gift_points` balance stored on their account. |
| FR-36 | At checkout the user may choose to redeem points; 1 point = ₹0.10 discount. |
| FR-37 | Points redeemed shall not exceed the order subtotal. |
| FR-38 | Successful order placement debits redeemed points from the user balance and credits new points (1 point per ₹10 spent, post-discount). |
| FR-39 | A `gift_point_ledger` table shall record every debit and credit with reason and order reference. |

### Journey 11 — Initiate Payment & Payment Confirmation
| ID | Requirement |
|----|-------------|
| FR-40 | Supported payment methods: Credit Card, Debit Card, UPI / Wallet. |
| FR-41 | Payment initiation creates a `payment` record with status `PENDING` and returns a client token / redirect URL. |
| FR-42 | A webhook/callback endpoint shall update payment status to `SUCCESS` or `FAILED`. |
| FR-43 | On `SUCCESS` the order status transitions to `CONFIRMED` and stock is decremented. |
| FR-44 | On `FAILED` the order status transitions to `PAYMENT_FAILED`; cart is preserved. |
| FR-45 | Payment details (card number, CVV) are **never** stored; only the gateway transaction ID and masked last-4 digits. |

### Journey 12 — Purchase Confirmation & Cancel Order
| ID | Requirement |
|----|-------------|
| FR-46 | On order confirmation the system shall emit an `OrderConfirmed` domain event (email notification out of scope for v1). |
| FR-47 | A customer may cancel an order within 48 hours of placement, provided status is `CONFIRMED` or `PROCESSING`. |
| FR-48 | Cancellation transitions the order to `CANCELLED`, reverses stock decrement, and credits gift points back. |
| FR-49 | An admin may cancel any order at any time before `SHIPPED`. |

### Wishlist (Supporting Feature)
| ID | Requirement |
|----|-------------|
| FR-50 | Authenticated users can add/remove books to/from a named wishlist (default name: "My Wishlist"). |
| FR-51 | Wishlist items may be moved directly to the active cart. |

### Book Reviews & Ratings (Supporting Feature)
| ID | Requirement |
|----|-------------|
| FR-52 | Authenticated customers who have purchased a book may submit one review (rating 1–5, title, body). |
| FR-53 | Reviews are `PENDING` until an admin approves them (`APPROVED` / `REJECTED`). |
| FR-54 | The book's `avg_rating` and `review_count` are denormalised columns updated on review approval. |

---

## 3. Non-Functional Requirements

| ID | Category | Requirement |
|----|----------|-------------|
| NFR-01 | Performance | Catalogue list APIs ≤ 200 ms p95 under 100 concurrent users |
| NFR-02 | Scalability | Stateless API; horizontal scaling via load balancer |
| NFR-03 | Security | OWASP Top-10 mitigations; JWT RS256; bcrypt cost ≥ 12; no secrets in source |
| NFR-04 | Security | All PII encrypted at rest in production; TLS 1.3 in transit |
| NFR-05 | Reliability | Idempotent payment webhook (deduplicated by gateway transaction ID) |
| NFR-06 | Observability | Structured JSON logs; correlation ID propagated through every request |
| NFR-07 | Data Integrity | Optimistic locking (`version` column) on `cart`, `order`, `book_stock` |
| NFR-08 | Portability | SQLite adapter for local dev; PostgreSQL adapter for production (same migration files) |
| NFR-09 | Auditability | Every mutable row carries `created_by`, `updated_by`, `created_at`, `updated_at` |
| NFR-10 | Soft-delete | No hard deletes on users, books, orders, addresses; `is_deleted` flag used |

---

## 4. User Stories (Representative)

```
US-01  As a GUEST,     I want to browse books by category so that I can discover titles without registering.
US-02  As a GUEST,     I want to search books by keyword/author so that I can find a specific book quickly.
US-03  As a CUSTOMER,  I want to register and log in so that my cart and orders are persisted.
US-04  As a CUSTOMER,  I want to add books to my cart so that I can purchase multiple items at once.
US-05  As a CUSTOMER,  I want to see my order history so that I can re-order previously purchased books.
US-06  As a CUSTOMER,  I want to redeem my gift points at checkout so that I get a discount.
US-07  As a CUSTOMER,  I want to cancel an order within 48 h so that I can correct mistakes.
US-08  As a CUSTOMER,  I want personalised recommendations so that I discover books similar to past purchases.
US-09  As a CUSTOMER,  I want to wishlist a book so that I can buy it later.
US-10  As a CUSTOMER,  I want to review a book I have purchased so that I can share my opinion.
US-11  As an ADMIN,    I want to manage the product catalogue so that the store stays current.
US-12  As an ADMIN,    I want to approve or reject reviews so that the platform maintains quality.
US-13  As an ADMIN,    I want to view and manage all orders so that I can resolve customer issues.
```

---

## 5. Business Capabilities

| Capability | Bounded Module |
|------------|----------------|
| Identity & Access Management | `auth` |
| Product Information Management | `catalogue` |
| Search & Discovery | `search` |
| Cart Management | `cart` |
| Order Management | `order` |
| Payment Processing | `payment` |
| Address Book | `address` |
| Gift Points / Loyalty | `loyalty` |
| Wishlist | `wishlist` |
| Reviews & Ratings | `review` |
| Recommendations | `recommendation` |
| Notifications (future) | `notification` |

---

## 6. Bounded Backend Modules

```
src/
  modules/
    auth/          → register, login, refresh, logout
    catalogue/     → categories, books, publishers, authors
    search/        → full-text + filter + sort + paginate
    cart/          → CRUD cart items
    order/         → place, list, cancel, buy-again
    payment/       → initiate, webhook/callback
    address/       → CRUD addresses
    loyalty/       → gift-point ledger, balance
    wishlist/      → CRUD wishlist items
    review/        → submit, moderate
    recommendation/→ co-purchase query
```

---

## 7. Assumptions

1. A single currency (INR) is used throughout v1.
2. Shipping cost calculation is a flat rule (free above ₹499); no third-party rate API.
3. The payment gateway integration is mocked in v1; the schema supports a real gateway in v2.
4. A book belongs to exactly one primary publisher.
5. Tentative delivery date is stored as `delivery_days_min` / `delivery_days_max` integers on the book row (calendar calculation done client-side).
6. Gift-point expiry is out of scope for v1.
7. Multi-currency, tax (GST), and invoicing are out of scope for v1.

---

## 8. Out-of-Scope (v1)

- Real-time inventory sync with an ERP
- Email / SMS notification delivery (event is emitted; consumer is v2)
- Machine-learning recommendation engine (rule-based co-purchase only)
- Mobile app API differences / GraphQL layer
- Gift voucher / coupon codes (distinct from gift points)
- Subscription / recurring orders
- Returns / refund management beyond order cancellation
- Multi-vendor / marketplace model
- GST/tax calculation and invoicing
