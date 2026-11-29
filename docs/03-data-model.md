# 03 — Data Model
**Project:** Online eCommerce Bookstore  
**Version:** 1.0  **Date:** 2026-11-29  
**Normal Form:** 3NF  **PK type:** UUID (gen_random_uuid())  
**Audit columns (all mutable tables):** `created_at`, `created_by`, `updated_at`, `updated_by`, `is_deleted`, `version`

---

## 1. ER Diagram

```mermaid
erDiagram
    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar first_name
        varchar last_name
        varchar role
        int gift_points_balance
        boolean is_deleted
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    refresh_tokens {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz expires_at
        boolean revoked
        timestamptz created_at
    }
    categories {
        uuid id PK
        uuid parent_id FK
        varchar name
        varchar slug UK
        int sort_order
        boolean is_deleted
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    publishers {
        uuid id PK
        varchar name UK
        varchar slug UK
        varchar website
        boolean is_deleted
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    authors {
        uuid id PK
        varchar full_name
        varchar slug UK
        text bio
        boolean is_deleted
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    books {
        uuid id PK
        varchar isbn13 UK
        varchar title
        varchar subtitle
        text description
        uuid publisher_id FK
        uuid primary_category_id FK
        numeric price
        numeric discount_price
        varchar cover_image_url
        int delivery_days_min
        int delivery_days_max
        int stock_quantity
        numeric avg_rating
        int review_count
        int best_seller_rank
        boolean is_active
        boolean is_deleted
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    book_authors {
        uuid book_id FK
        uuid author_id FK
        int author_order
    }
    book_categories {
        uuid book_id FK
        uuid category_id FK
    }
    book_related {
        uuid book_id FK
        uuid related_book_id FK
        int sort_order
    }
    addresses {
        uuid id PK
        uuid user_id FK
        varchar recipient_name
        varchar line1
        varchar line2
        varchar city
        varchar state
        varchar country
        varchar postal_code
        varchar phone
        boolean is_default
        boolean is_deleted
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    carts {
        uuid id PK
        uuid user_id FK
        varchar status
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    cart_items {
        uuid id PK
        uuid cart_id FK
        uuid book_id FK
        int quantity
        numeric unit_price_snapshot
        timestamptz created_at
        timestamptz updated_at
    }
    orders {
        uuid id PK
        varchar order_number UK
        uuid user_id FK
        varchar status
        uuid address_id FK
        jsonb address_snapshot
        numeric subtotal
        numeric shipping_fee
        numeric gift_points_discount
        numeric total_amount
        int gift_points_redeemed
        int gift_points_earned
        varchar payment_method
        timestamptz placed_at
        timestamptz confirmed_at
        timestamptz cancelled_at
        boolean is_deleted
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    order_items {
        uuid id PK
        uuid order_id FK
        uuid book_id FK
        varchar book_title_snapshot
        int quantity
        numeric unit_price
        timestamptz created_at
    }
    order_status_history {
        uuid id PK
        uuid order_id FK
        varchar status
        timestamptz changed_at
        uuid changed_by FK
        text note
    }
    payments {
        uuid id PK
        uuid order_id FK
        varchar method
        varchar status
        numeric amount
        varchar gateway_txn_id UK
        varchar masked_account
        timestamptz initiated_at
        timestamptz confirmed_at
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    gift_point_ledger {
        uuid id PK
        uuid user_id FK
        int delta
        int balance_after
        varchar reason
        uuid order_id FK
        timestamptz created_at
        uuid created_by
    }
    wishlists {
        uuid id PK
        uuid user_id FK
        varchar name
        boolean is_deleted
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }
    wishlist_items {
        uuid id PK
        uuid wishlist_id FK
        uuid book_id FK
        timestamptz added_at
    }
    reviews {
        uuid id PK
        uuid book_id FK
        uuid user_id FK
        uuid order_id FK
        int rating
        varchar title
        text body
        varchar status
        timestamptz moderated_at
        uuid moderated_by FK
        boolean is_deleted
        int version
        timestamptz created_at
        uuid created_by
        timestamptz updated_at
        uuid updated_by
    }

    users ||--o{ refresh_tokens : "has"
    users ||--o{ addresses : "owns"
    users ||--o{ carts : "has"
    users ||--o{ orders : "places"
    users ||--o{ wishlists : "has"
    users ||--o{ reviews : "writes"
    users ||--o{ gift_point_ledger : "accrues"

    categories ||--o{ categories : "parent"
    categories ||--o{ books : "primary"
    categories ||--o{ book_categories : "tags"

    publishers ||--o{ books : "publishes"
    authors ||--o{ book_authors : "wrote"
    books ||--o{ book_authors : "has"
    books ||--o{ book_categories : "tagged"
    books ||--o{ book_related : "source"
    books ||--o{ book_related : "target"
    books ||--o{ cart_items : "in"
    books ||--o{ order_items : "in"
    books ||--o{ wishlist_items : "in"
    books ||--o{ reviews : "receives"

    carts ||--o{ cart_items : "contains"
    orders ||--o{ order_items : "contains"
    orders ||--o{ order_status_history : "tracks"
    orders ||--|| payments : "paid by"
    orders ||--o{ gift_point_ledger : "triggers"
    orders ||--o{ reviews : "enables"

    wishlists ||--o{ wishlist_items : "contains"
```

---

## 2. Table Definitions

### 2.1 `users`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `email` | varchar(254) | NOT NULL | | UK, lowercased |
| `password_hash` | varchar(72) | NOT NULL | | bcrypt |
| `first_name` | varchar(100) | NOT NULL | | |
| `last_name` | varchar(100) | NOT NULL | | |
| `role` | varchar(20) | NOT NULL | 'CUSTOMER' | CHECK IN ('GUEST','CUSTOMER','ADMIN') |
| `gift_points_balance` | int | NOT NULL | 0 | ≥ 0 |
| `is_deleted` | boolean | NOT NULL | false | |
| `version` | int | NOT NULL | 1 | Optimistic lock |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

**Indexes:** `idx_users_email` (email) where not is_deleted

---

### 2.2 `refresh_tokens`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `user_id` | uuid | NOT NULL | | FK → users(id) |
| `token_hash` | varchar(128) | NOT NULL | | UK; SHA-256 of token |
| `expires_at` | timestamptz | NOT NULL | | |
| `revoked` | boolean | NOT NULL | false | |
| `created_at` | timestamptz | NOT NULL | now() | |

**Indexes:** `idx_refresh_tokens_user_id`

---

### 2.3 `categories`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `parent_id` | uuid | | | FK → categories(id) |
| `name` | varchar(100) | NOT NULL | | |
| `slug` | varchar(120) | NOT NULL | | UK |
| `sort_order` | int | NOT NULL | 0 | |
| `is_deleted` | boolean | NOT NULL | false | |
| `version` | int | NOT NULL | 1 | |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

---

### 2.4 `publishers`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `name` | varchar(200) | NOT NULL | | UK |
| `slug` | varchar(220) | NOT NULL | | UK |
| `website` | varchar(500) | | | |
| `is_deleted` | boolean | NOT NULL | false | |
| `version` | int | NOT NULL | 1 | |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

---

### 2.5 `authors`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `full_name` | varchar(200) | NOT NULL | | |
| `slug` | varchar(220) | NOT NULL | | UK |
| `bio` | text | | | |
| `is_deleted` | boolean | NOT NULL | false | |
| `version` | int | NOT NULL | 1 | |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

---

### 2.6 `books`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `isbn13` | char(13) | NOT NULL | | UK |
| `title` | varchar(500) | NOT NULL | | |
| `subtitle` | varchar(500) | | | |
| `description` | text | | | |
| `publisher_id` | uuid | NOT NULL | | FK → publishers(id) |
| `primary_category_id` | uuid | NOT NULL | | FK → categories(id) |
| `price` | numeric(10,2) | NOT NULL | | > 0 |
| `discount_price` | numeric(10,2) | | | < price when set |
| `cover_image_url` | varchar(1000) | | | |
| `delivery_days_min` | int | NOT NULL | 3 | ≥ 1 |
| `delivery_days_max` | int | NOT NULL | 7 | ≥ delivery_days_min |
| `stock_quantity` | int | NOT NULL | 0 | ≥ 0 |
| `avg_rating` | numeric(3,2) | NOT NULL | 0.00 | 0–5 |
| `review_count` | int | NOT NULL | 0 | ≥ 0 |
| `best_seller_rank` | int | | | nullable |
| `is_active` | boolean | NOT NULL | true | |
| `is_deleted` | boolean | NOT NULL | false | |
| `version` | int | NOT NULL | 1 | Optimistic lock |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

**Indexes:**  
- `idx_books_publisher_id`  
- `idx_books_primary_category_id`  
- `idx_books_is_active_deleted` (is_active, is_deleted)  
- `idx_books_fts` GIN on `to_tsvector('english', title || ' ' || coalesce(subtitle,''))`

---

### 2.7 `book_authors`

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `book_id` | uuid | NOT NULL | FK → books(id) |
| `author_id` | uuid | NOT NULL | FK → authors(id) |
| `author_order` | int | NOT NULL | Ordering on cover |

**PK:** (book_id, author_id)

---

### 2.8 `book_categories` (secondary/tag categories)

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `book_id` | uuid | NOT NULL | FK → books(id) |
| `category_id` | uuid | NOT NULL | FK → categories(id) |

**PK:** (book_id, category_id)

---

### 2.9 `book_related`

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `book_id` | uuid | NOT NULL | FK → books(id) |
| `related_book_id` | uuid | NOT NULL | FK → books(id) |
| `sort_order` | int | NOT NULL | |

**PK:** (book_id, related_book_id)  
**Constraint:** book_id ≠ related_book_id

---

### 2.10 `addresses`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `user_id` | uuid | NOT NULL | | FK → users(id) |
| `recipient_name` | varchar(200) | NOT NULL | | |
| `line1` | varchar(300) | NOT NULL | | |
| `line2` | varchar(300) | | | |
| `city` | varchar(100) | NOT NULL | | |
| `state` | varchar(100) | NOT NULL | | |
| `country` | char(2) | NOT NULL | 'IN' | ISO 3166-1 alpha-2 |
| `postal_code` | varchar(20) | NOT NULL | | |
| `phone` | varchar(20) | NOT NULL | | |
| `is_default` | boolean | NOT NULL | false | |
| `is_deleted` | boolean | NOT NULL | false | |
| `version` | int | NOT NULL | 1 | |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

**Indexes:** `idx_addresses_user_id` (user_id) where not is_deleted

---

### 2.11 `carts`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `user_id` | uuid | NOT NULL | | FK → users(id) |
| `status` | varchar(20) | NOT NULL | 'ACTIVE' | CHECK IN ('ACTIVE','CHECKED_OUT','ABANDONED') |
| `version` | int | NOT NULL | 1 | Optimistic lock |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

**Unique:** (user_id) where status = 'ACTIVE'  
**Indexes:** `idx_carts_user_status`

---

### 2.12 `cart_items`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `cart_id` | uuid | NOT NULL | | FK → carts(id) |
| `book_id` | uuid | NOT NULL | | FK → books(id) |
| `quantity` | int | NOT NULL | | ≥ 1 |
| `unit_price_snapshot` | numeric(10,2) | NOT NULL | | |
| `created_at` | timestamptz | NOT NULL | now() | |
| `updated_at` | timestamptz | NOT NULL | now() | |

**Unique:** (cart_id, book_id)

---

### 2.13 `orders`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `order_number` | varchar(30) | NOT NULL | | UK, e.g. ORD-20260001 |
| `user_id` | uuid | NOT NULL | | FK → users(id) |
| `status` | varchar(30) | NOT NULL | 'PENDING_PAYMENT' | CHECK enum |
| `address_id` | uuid | | | FK → addresses(id) |
| `address_snapshot` | jsonb | NOT NULL | | Immutable copy |
| `subtotal` | numeric(10,2) | NOT NULL | | |
| `shipping_fee` | numeric(10,2) | NOT NULL | 0 | |
| `gift_points_discount` | numeric(10,2) | NOT NULL | 0 | |
| `total_amount` | numeric(10,2) | NOT NULL | | |
| `gift_points_redeemed` | int | NOT NULL | 0 | |
| `gift_points_earned` | int | NOT NULL | 0 | |
| `payment_method` | varchar(20) | | | CHECK enum |
| `placed_at` | timestamptz | NOT NULL | now() | |
| `confirmed_at` | timestamptz | | | |
| `cancelled_at` | timestamptz | | | |
| `is_deleted` | boolean | NOT NULL | false | |
| `version` | int | NOT NULL | 1 | |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

**Indexes:**  
- `idx_orders_user_id`  
- `idx_orders_status`  
- `idx_orders_placed_at`

---

### 2.14 `order_items`

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | uuid | NOT NULL | PK |
| `order_id` | uuid | NOT NULL | FK → orders(id) |
| `book_id` | uuid | NOT NULL | FK → books(id) |
| `book_title_snapshot` | varchar(500) | NOT NULL | Immutable |
| `quantity` | int | NOT NULL | ≥ 1 |
| `unit_price` | numeric(10,2) | NOT NULL | |
| `created_at` | timestamptz | NOT NULL | |

---

### 2.15 `order_status_history`

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | uuid | NOT NULL | PK |
| `order_id` | uuid | NOT NULL | FK → orders(id) |
| `status` | varchar(30) | NOT NULL | |
| `changed_at` | timestamptz | NOT NULL | |
| `changed_by` | uuid | | FK → users(id) |
| `note` | text | | |

---

### 2.16 `payments`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `order_id` | uuid | NOT NULL | | FK → orders(id), UK |
| `method` | varchar(20) | NOT NULL | | CHECK enum |
| `status` | varchar(20) | NOT NULL | 'PENDING' | CHECK enum |
| `amount` | numeric(10,2) | NOT NULL | | |
| `gateway_txn_id` | varchar(200) | | | UK (nullable until confirmed) |
| `masked_account` | varchar(50) | | | |
| `initiated_at` | timestamptz | NOT NULL | now() | |
| `confirmed_at` | timestamptz | | | |
| `version` | int | NOT NULL | 1 | |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

---

### 2.17 `gift_point_ledger`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `user_id` | uuid | NOT NULL | | FK → users(id) |
| `delta` | int | NOT NULL | | + credit / − debit |
| `balance_after` | int | NOT NULL | | Running total |
| `reason` | varchar(30) | NOT NULL | | CHECK enum |
| `order_id` | uuid | | | FK → orders(id) |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |

**Indexes:** `idx_gpl_user_id`

---

### 2.18 `wishlists`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `user_id` | uuid | NOT NULL | | FK → users(id) |
| `name` | varchar(200) | NOT NULL | 'My Wishlist' | |
| `is_deleted` | boolean | NOT NULL | false | |
| `version` | int | NOT NULL | 1 | |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

---

### 2.19 `wishlist_items`

| Column | Type | Nullable | Notes |
|--------|------|----------|-------|
| `id` | uuid | NOT NULL | PK |
| `wishlist_id` | uuid | NOT NULL | FK → wishlists(id) |
| `book_id` | uuid | NOT NULL | FK → books(id) |
| `added_at` | timestamptz | NOT NULL | |

**Unique:** (wishlist_id, book_id)

---

### 2.20 `reviews`

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | uuid | NOT NULL | gen_random_uuid() | PK |
| `book_id` | uuid | NOT NULL | | FK → books(id) |
| `user_id` | uuid | NOT NULL | | FK → users(id) |
| `order_id` | uuid | NOT NULL | | FK → orders(id) |
| `rating` | smallint | NOT NULL | | 1–5 |
| `title` | varchar(200) | | | |
| `body` | text | | | |
| `status` | varchar(20) | NOT NULL | 'PENDING' | CHECK IN ('PENDING','APPROVED','REJECTED') |
| `moderated_at` | timestamptz | | | |
| `moderated_by` | uuid | | | FK → users(id) |
| `is_deleted` | boolean | NOT NULL | false | |
| `version` | int | NOT NULL | 1 | |
| `created_at` | timestamptz | NOT NULL | now() | |
| `created_by` | uuid | | | FK → users(id) |
| `updated_at` | timestamptz | NOT NULL | now() | |
| `updated_by` | uuid | | | FK → users(id) |

**Unique:** (book_id, user_id) where not is_deleted  
**Indexes:** `idx_reviews_book_id`, `idx_reviews_status`

---

## 3. Indexes Summary

| Index Name | Table | Columns | Type | Condition |
|------------|-------|---------|------|-----------|
| `idx_users_email` | users | email | BTREE | WHERE NOT is_deleted |
| `idx_refresh_tokens_user_id` | refresh_tokens | user_id | BTREE | |
| `idx_categories_parent_id` | categories | parent_id | BTREE | |
| `idx_categories_slug` | categories | slug | BTREE | (UK) |
| `idx_books_publisher_id` | books | publisher_id | BTREE | |
| `idx_books_primary_category_id` | books | primary_category_id | BTREE | |
| `idx_books_active` | books | is_active, is_deleted | BTREE | |
| `idx_books_fts` | books | tsvector(title,subtitle) | GIN | |
| `idx_books_price` | books | price | BTREE | |
| `idx_books_avg_rating` | books | avg_rating | BTREE | |
| `idx_addresses_user_id` | addresses | user_id | BTREE | WHERE NOT is_deleted |
| `idx_carts_user_status` | carts | user_id, status | BTREE | |
| `idx_cart_items_cart_id` | cart_items | cart_id | BTREE | |
| `idx_orders_user_id` | orders | user_id | BTREE | |
| `idx_orders_status` | orders | status | BTREE | |
| `idx_orders_placed_at` | orders | placed_at | BTREE | |
| `idx_order_items_order_id` | order_items | order_id | BTREE | |
| `idx_order_items_book_id` | order_items | book_id | BTREE | |
| `idx_payments_order_id` | payments | order_id | BTREE | (UK) |
| `idx_payments_gateway_txn_id` | payments | gateway_txn_id | BTREE | (UK, nullable) |
| `idx_gpl_user_id` | gift_point_ledger | user_id | BTREE | |
| `idx_wishlists_user_id` | wishlists | user_id | BTREE | |
| `idx_wishlist_items_wishlist_id`| wishlist_items | wishlist_id | BTREE | |
| `idx_reviews_book_id` | reviews | book_id | BTREE | |
| `idx_reviews_status` | reviews | status | BTREE | |

---

## 4. Enum Reference

| Table.Column | Values |
|-------------|--------|
| `users.role` | GUEST, CUSTOMER, ADMIN |
| `carts.status` | ACTIVE, CHECKED_OUT, ABANDONED |
| `orders.status` | PENDING_PAYMENT, CONFIRMED, PROCESSING, SHIPPED, DELIVERED, CANCELLED, PAYMENT_FAILED |
| `orders.payment_method` | CREDIT_CARD, DEBIT_CARD, UPI, WALLET |
| `payments.method` | CREDIT_CARD, DEBIT_CARD, UPI, WALLET |
| `payments.status` | PENDING, SUCCESS, FAILED, REFUNDED |
| `gift_point_ledger.reason` | ORDER_EARN, ORDER_REDEEM, CANCEL_REFUND, ADMIN_ADJUST |
| `reviews.status` | PENDING, APPROVED, REJECTED |

---

## 5. 3NF Compliance Notes

- All attributes depend on the whole PK (no partial dependencies in composite-key tables — `book_authors` has `author_order` dependent on the full composite key).
- No transitive dependencies: `order_items.book_title_snapshot` is a snapshot copy (denormalisation for immutability), not a functional dependency through book_id — this is intentional and justified by order immutability.
- `users.gift_points_balance` is a performance denormalisation of `gift_point_ledger`; source of truth is the ledger; balance is maintained by application logic (increment/decrement in the same transaction).
- `books.avg_rating` / `books.review_count` are performance denormalisations updated atomically when a review is approved.
