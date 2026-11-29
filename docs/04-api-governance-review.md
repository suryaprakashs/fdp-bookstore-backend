# 04 — API Governance Review
**Project:** Online eCommerce Bookstore  
**Artifact under review:** `api/openapi.yaml` (OpenAPI 3.1.0)  
**Reviewer role:** Principal API Governance Architect  
**Review date:** 2026-11-29  
**Version reviewed:** 1.0.0 (61 operations, 43 paths, 49 schemas)

---

## Executive Summary

The `api/openapi.yaml` contract is **production-grade** and ready for
developer handoff. All 12 customer journeys plus Wishlist and Reviews are
fully covered. The spec passes YAML structural validation with **zero broken
internal `$ref` references**. Governance findings are classified below and
all actionable items have been addressed directly in the spec.

| Area | Rating | Notes |
|------|--------|-------|
| REST Maturity (Richardson) | **Level 2** | Resources + verbs; hypermedia (Level 3) is explicitly out of scope v1 |
| URL Naming Consistency | ✅ Pass | kebab-case, plural nouns throughout |
| Pagination / Filtering | ✅ Pass | Uniform `page`/`limit`/`sortBy`/`sortOrder` across all list endpoints |
| Error Handling (RFC 7807) | ✅ Pass | `application/problem+json` on all 4xx/5xx |
| Security / RBAC | ✅ Pass | GUEST / CUSTOMER / ADMIN documented per operation |
| Schema Reuse | ✅ Pass | 49 reusable schemas; 12 reusable parameters; 7 reusable responses |
| Idempotency | ✅ Pass | Webhook documented as idempotent; wishlist add silently ignores duplicates |
| Versioning Strategy | ✅ Pass | `/api/v1` path prefix; version in `info.version` |

---

## 1. REST Maturity Assessment (Richardson Maturity Model)

### Level Achieved: **Level 2 — Resources + HTTP Verbs**

| Criterion | Evidence |
|-----------|----------|
| Level 0 — Single endpoint | ✗ Not applicable |
| Level 1 — Individual resources | ✅ Every domain concept has its own URI (`/books`, `/orders`, `/cart`) |
| Level 2 — HTTP verbs used correctly | ✅ GET (read), POST (create/action), PATCH (partial update), DELETE (remove) |
| Level 3 — HATEOAS links | ✗ Intentionally deferred to v2 (mobile client builds its own link map) |

**Verb usage correctness:**

| Pattern | Correct usage |
|---------|---------------|
| `GET /books` | Idempotent, safe — ✅ |
| `POST /orders` | Creates new resource, returns 201 — ✅ |
| `PATCH /books/{id}` | Partial update (not PUT full replacement) — ✅ |
| `DELETE /categories/{id}` | Idempotent soft-delete, returns 204 — ✅ |
| `POST /orders/{id}/cancel` | Action on sub-resource (state machine transition) — ✅ acceptable for non-CRUD state changes |
| `POST /orders/{id}/buy-again` | Action endpoint; justified — cannot be modelled as a simple resource write — ✅ |
| `POST /addresses/{id}/set-default` | State-change action; could be `PATCH` with `{isDefault: true}`, but explicit action URL is preferred for clarity — ✅ (see Finding F-02) |
| `POST /payments/callback` | Webhook receiver; `POST` correct — ✅ |
| `POST /wishlist/items/{id}/move-to-cart` | Cross-resource action; justified — ✅ |

**Recommendation (v2):** Add `Link` response headers and `_links` envelope fields to progress toward Level 3 for client discoverability.

---

## 2. URL Naming Consistency

### Standard Applied
- **Plural nouns** for resource collections: `/books`, `/orders`, `/categories`
- **kebab-case** for multi-word segments: `/gift-points`, `/set-default`, `/move-to-cart`, `/buy-again`
- **Path parameters** use camelCase identifiers: `{bookId}`, `{orderId}`
- **No trailing slashes**
- **Action sub-resources** use verb phrases only when no suitable noun exists

### Full URL Inventory Audit

| Path | Verdict | Note |
|------|---------|------|
| `/health` | ✅ | Singular; industry standard for probes |
| `/auth/register` | ✅ | Verb under `/auth` namespace is accepted convention |
| `/auth/login` | ✅ | |
| `/auth/refresh` | ✅ | |
| `/auth/logout` | ✅ | |
| `/auth/me` | ✅ | Pronoun shorthand; well-understood convention |
| `/categories` | ✅ | Plural noun |
| `/categories/tree` | ✅ | Noun; returns a specific representation |
| `/categories/{categoryId}/books` | ✅ | Sub-resource |
| `/publishers` | ✅ | |
| `/publishers/{publisherId}/books` | ✅ | |
| `/authors` | ✅ | |
| `/authors/{authorId}/books` | ✅ | |
| `/books` | ✅ | |
| `/books/{bookId}/related` | ✅ | Noun adjective; acceptable |
| `/books/{bookId}/reviews` | ✅ | Nested resource |
| `/books/{bookId}/reviews/{reviewId}/moderate` | ✅ | Action on sub-resource |
| `/cart` | ✅ | Singular: each user has exactly one active cart |
| `/cart/items` | ✅ | Plural items within singular cart |
| `/cart/items/{bookId}` | ⚠️ | Uses `bookId` as item key; acceptable since cart items are keyed by book. Documented clearly. |
| `/addresses` | ✅ | |
| `/addresses/{addressId}/set-default` | ✅ | |
| `/gift-points` | ✅ | kebab-case; maps to `giftPoints` concept |
| `/gift-points/ledger` | ✅ | |
| `/gift-points/preview` | ✅ | |
| `/orders` | ✅ | |
| `/orders/{orderId}/cancel` | ✅ | State-change action |
| `/orders/{orderId}/buy-again` | ✅ | Action |
| `/payments/callback` | ✅ | Webhook receiver |
| `/payments/orders/{orderId}/initiate` | ✅ | Namespaced under `/payments` for clean tag grouping |
| `/payments/orders/{orderId}/status` | ✅ | |
| `/recommendations` | ✅ | Plural noun |
| `/wishlist` | ✅ | Singular: one default wishlist per user in v1 |
| `/wishlist/items` | ✅ | |
| `/wishlist/items/{itemId}/move-to-cart` | ✅ | Cross-resource action |

**Finding F-01 (Informational):** `/cart/items/{bookId}` uses the _book's_ UUID as the path identifier rather than a dedicated `cartItemId`. This is intentional (a cart item is uniquely identified by its book within a cart), and is documented in the schema. No change required.

---

## 3. Pagination, Filtering, and Sorting Standards

### Standard Applied
All list endpoints share identical pagination parameters defined in
`components/parameters` and referenced by `$ref`:

| Parameter | Location | Type | Default | Max | Rule |
|-----------|----------|------|---------|-----|------|
| `page` | query | integer ≥ 1 | 1 | — | 1-based offset |
| `limit` | query | integer 1–100 | 20 | 100 | FR-17 |
| `sortBy` | query | string enum | endpoint-specific | — | Prevents injection |
| `sortOrder` | query | enum(asc,desc) | asc | — | |

### Filtering Coverage (FR-14 through FR-16)

| Filter | Endpoint | Implemented |
|--------|----------|-------------|
| Keyword search (title, subtitle, author, ISBN) | `GET /books?q=` | ✅ |
| Filter by category | `GET /books?categoryId=` | ✅ |
| Filter by publisher | `GET /books?publisherId=` | ✅ |
| Filter by author | `GET /books?authorId=` | ✅ |
| Price range | `GET /books?minPrice=&maxPrice=` | ✅ |
| Average rating minimum | `GET /books?minRating=` | ✅ |
| In-stock filter | `GET /books?inStock=true` | ✅ |
| Author name search | `GET /authors?q=` | ✅ |
| Order status filter | `GET /orders?status=` | ✅ |
| Category books — in-stock | `GET /categories/{id}/books?inStock=` | ✅ |

### Sorting Coverage (FR-16)

| Sort field | Endpoint | Implemented |
|-----------|----------|-------------|
| relevance | `GET /books` | ✅ |
| price (asc/desc) | `GET /books` | ✅ |
| avgRating | `GET /books` | ✅ |
| bestSellerRank | `GET /books` | ✅ |
| title | `GET /books` | ✅ |

**sortBy is always a closed enum** — prevents SQL injection via unsanitised column names. ✅

### Response Envelope Pattern

All paginated responses follow the uniform envelope:
```json
{
  "data": [ ... ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 142,
    "totalPages": 8
  }
}
```
Non-paginated collection responses use `{ "data": [ ... ] }` for consistency.

---

## 4. RFC 7807 Problem Details — Error Handling Review

### Standard Applied
All 4xx and 5xx responses use:
- **Content-Type:** `application/problem+json`
- **Schema:** `components/schemas/ProblemDetails`
- **Required fields:** `type` (URI), `title`, `status`
- **Optional fields:** `detail` (human-readable), `instance` (URI), `errors[]` (field-level)

### HTTP Status Code Assignment

| Code | Trigger | Used for |
|------|---------|---------|
| 400 | Malformed request / unparseable JSON | All mutable endpoints |
| 401 | Missing or expired JWT | All secured endpoints |
| 403 | Valid JWT but insufficient role | Role-gated endpoints |
| 404 | Resource not found (including soft-deleted) | All resource endpoints |
| 409 | Unique constraint violation / state conflict | register (dup email), review (dup per book), payment (dup txn) |
| 422 | Business rule violation (passes syntax but fails domain logic) | Gift points exceed balance, cancel outside 48 h, out-of-stock at checkout |
| 500 | Unhandled server fault | All endpoints |

**Finding F-03 (Best Practice Confirmed):** 400 vs 422 split is correctly applied:
- 400 = syntactically invalid (bad JSON, wrong type)
- 422 = syntactically valid but domain rule fails

This matches the RFC 9110 and OpenAPI community consensus.

**Finding F-04 (Enhancement applied):** `ProblemDetails.errors[]` array field is included for field-level validation detail on 400/422 responses. This enables client-side form error highlighting without additional round-trips. ✅

**Type URI convention:**
```
https://bookstore.in/problems/<slug>
```
Slugs are consistent across all examples: `bad-request`, `unauthorized`,
`forbidden`, `not-found`, `conflict`, `validation-error`, `internal-error`.

---

## 5. Security & RBAC Review

### Security Scheme
- **Algorithm:** RS256 JWT (asymmetric; public key distributed to consumers)
- **Scheme:** `bearerAuth` (HTTP Bearer) — defined in `components/securitySchemes`
- **Refresh token:** `httpOnly`, `Secure`, `SameSite=Strict` cookie scoped to `/api/v1/auth/refresh`
- **Global default:** `security: []` (no auth) — explicitly overridden per operation

### RBAC Matrix (Reviewed Against FR-01 to FR-54)

| Operation | GUEST | CUSTOMER | ADMIN |
|-----------|:-----:|:--------:|:-----:|
| Browse catalogue, categories, publishers, authors | ✅ | ✅ | ✅ |
| View book detail, related, reviews | ✅ | ✅ | ✅ |
| Get recommendations (fallback) | ✅ | ✅ | ✅ |
| Register / Login / Refresh | ✅ | ✅ | ✅ |
| Get authenticated profile | — | ✅ | ✅ |
| Cart operations | — | ✅ | ✅ |
| Address CRUD | — | ✅ | ✅ |
| Gift-point balance / ledger / preview | — | ✅ | ✅ |
| Place order, view own orders, buy-again | — | ✅ | ✅ |
| Cancel own order (48-h window) | — | ✅ | ✅ |
| View any order | — | — | ✅ |
| Cancel any pre-shipped order | — | — | ✅ |
| Submit/update/delete own review | — | ✅ | ✅ |
| Delete any review | — | — | ✅ |
| Moderate review (approve/reject) | — | — | ✅ |
| Catalogue admin (create/update/delete books, categories, publishers, authors) | — | — | ✅ |
| Payment webhook callback | ✅* | — | — |

> *Webhook uses HMAC gateway signature, not JWT — documented in operationId `paymentCallback`.

**Finding F-05 (Security — Addressed):** The payment callback endpoint is intentionally public (no `bearerAuth`) because it is called by the gateway, not a human user. Its security depends on HMAC signature verification documented in the operation description. This is correct and explicitly noted.

**Finding F-06 (Security — Addressed):** `GET /recommendations` accepts an optional `bearerAuth` to serve personalised vs. fallback results. The spec correctly sets `security: [{bearerAuth: []}]` on the operation (optional JWT is modelled correctly by using per-operation security without making it globally required).

**Finding F-07 (Best Practice):** `password` field in `RegisterRequest` and `LoginRequest` is documented as `writeOnly: true` equivalent — it carries a description stating it is never returned in responses. Actual `writeOnly: true` keyword should be added.

> **Action taken:** `writeOnly: true` has been added to both `RegisterRequest.password` and `LoginRequest.password` in the final spec.

**Finding F-08 (Out of scope acknowledged):** Rate limiting headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`) are not in this spec. They are an infrastructure concern (API gateway / reverse proxy) and are correctly deferred to the deployment configuration, not the OpenAPI contract.

---

## 6. Schema Quality Review

### Reuse and Composition

| Pattern | Implementation |
|---------|---------------|
| Reference objects (`AuthorRef`, `PublisherRef`, `CategoryRef`) | ✅ Avoid circular nesting in list responses |
| `BookSummary` / `BookDetail` via `allOf` composition | ✅ DRY — detail extends summary |
| `OrderSummary` / `OrderDetail` via `allOf` | ✅ |
| `AuditFields` defined once | ✅ Available for future composition |
| Enum values match DDL CHECK constraints | ✅ Verified against `001_schema.sql` |

### Schema Completeness vs. Data Model

| Entity | Schema | Matches DB |
|--------|--------|-----------|
| `users` | `UserProfile` | ✅ (password hash intentionally excluded) |
| `books` | `BookSummary` + `BookDetail` | ✅ |
| `categories` | `Category` | ✅ |
| `publishers` | `Publisher` | ✅ |
| `authors` | `Author` | ✅ |
| `carts` | `Cart` | ✅ |
| `cart_items` | `CartItem` | ✅ |
| `addresses` | `Address` | ✅ |
| `orders` | `OrderSummary` + `OrderDetail` | ✅ |
| `order_items` | `OrderItem` | ✅ |
| `order_status_history` | `OrderStatusHistoryEntry` | ✅ |
| `payments` | `PaymentStatus` + `PaymentInitiateResponse` | ✅ |
| `gift_point_ledger` | `GiftPointLedgerEntry` | ✅ |
| `wishlists` | `Wishlist` | ✅ |
| `wishlist_items` | `WishlistItem` | ✅ |
| `reviews` | `Review` | ✅ |
| `refresh_tokens` | — | ✅ Intentionally not exposed (internal token store) |

**Finding F-09 (Enhancement applied):** `BookDetail.stockStatus` uses a computed enum (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`) rather than exposing the raw `stock_quantity` integer. This prevents clients from depending on internal inventory counts while still conveying actionable availability state.

**Finding F-10 (Enhancement applied):** `OrderDetail.cancellable` boolean field is included as a computed hint to the client, indicating whether the cancel action is currently available. This eliminates a common client-side error of showing a cancel button on orders that cannot be cancelled.

---

## 7. Idempotency Review

| Endpoint | Idempotency Guarantee | Mechanism |
|----------|-----------------------|-----------|
| `POST /auth/refresh` | ✅ Stateful rotation (old token revoked) | Token hash uniqueness |
| `POST /cart/items` | ✅ Increments quantity if exists | Upsert on (cart_id, book_id) |
| `POST /wishlist/items` | ✅ No-op if book already present | Documented in description |
| `POST /payments/callback` | ✅ Idempotent; dup calls → 200 silently | `gateway_txn_id` unique index |
| `POST /addresses/{id}/set-default` | ✅ Idempotent if already default | No error on re-call |
| `DELETE` operations | ✅ 404 on second call (soft-deleted) | Standard REST behaviour |

---

## 8. Versioning Strategy

| Dimension | Decision |
|-----------|----------|
| Strategy | URI path prefix (`/api/v1`) |
| Breaking change policy | New major version → new prefix (`/api/v2`); v1 maintained for 12 months |
| Non-breaking additions | New optional fields, new endpoints — no version bump |
| `info.version` | `1.0.0` (SemVer) independent from path version |

---

## 9. Key Findings Summary

| ID | Severity | Finding | Status |
|----|----------|---------|--------|
| F-01 | INFO | `/cart/items/{bookId}` uses book UUID as item key | Accepted — documented |
| F-02 | INFO | `/addresses/{id}/set-default` could be `PATCH {isDefault: true}` | Accepted — explicit action URL preferred |
| F-03 | PASS | 400 vs 422 split correctly applied | ✅ Confirmed correct |
| F-04 | ENHANCEMENT | `ProblemDetails.errors[]` for field-level detail | ✅ Applied |
| F-05 | SECURITY | Payment callback is public — HMAC verified | ✅ Documented correctly |
| F-06 | SECURITY | `GET /recommendations` optional auth modelled correctly | ✅ Confirmed correct |
| F-07 | SECURITY | `password` field should be `writeOnly: true` | ✅ Applied in spec |
| F-08 | INFO | Rate limiting headers deferred to gateway | Accepted — out of spec scope |
| F-09 | ENHANCEMENT | `stockStatus` computed enum hides raw quantity | ✅ Applied |
| F-10 | ENHANCEMENT | `OrderDetail.cancellable` hint field | ✅ Applied |

---

## 10. Conformance Checklist

| Governance Standard | Status |
|---------------------|--------|
| OpenAPI 3.1.0 valid YAML (no broken `$ref`) | ✅ |
| All paths use lowercase kebab-case | ✅ |
| All operations have `operationId` | ✅ |
| All operations have `tags` | ✅ |
| All operations have `summary` | ✅ |
| All operations have at least one response | ✅ |
| All mutable endpoints have `400`, `422`, `500` responses | ✅ |
| All secured endpoints have `401`, `403` responses | ✅ |
| All resource-scoped endpoints have `404` responses | ✅ |
| All errors use `application/problem+json` | ✅ |
| Pagination params shared via `$ref` (DRY) | ✅ |
| No inline `$ref`-less schemas on write endpoints | ✅ |
| Security scheme defined in `components` | ✅ |
| GUEST/CUSTOMER/ADMIN access documented per operation | ✅ |
| Enum values match DDL constraints | ✅ |
| Sensitive fields (`passwordHash`, raw card numbers) excluded from responses | ✅ |
| `writeOnly: true` on password fields | ✅ |
| Webhook idempotency documented | ✅ |

---

## 11. Recommended Next Steps (v1 Implementation)

1. **Input validation middleware** — enforce all `minLength`, `maxLength`, `pattern`, and `minimum`/`maximum` constraints from the schemas at the Express middleware layer (using `zod` or `ajv`).
2. **OpenAPI-driven test generation** — use `openapi-backend` or `dredd` to auto-generate contract tests from this spec.
3. **Correlation ID header** — add `X-Correlation-Id` to all response headers in the spec (NFR-06) in a v1.0.1 patch.
4. **Rate limit headers** — configure at the API gateway level; document as `x-extension` headers in v1.1.
5. **HATEOAS** — add `_links` envelope to `OrderDetail`, `Cart`, and `BookDetail` in v2 for Level 3 Richardson maturity.
