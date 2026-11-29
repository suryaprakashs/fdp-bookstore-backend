-- =============================================================================
-- 001_schema.sql
-- Online eCommerce Bookstore — PostgreSQL DDL
-- Version : 1.0
-- Date    : 2026-11-29
-- Requires: PostgreSQL 14+  (uses gen_random_uuid(), jsonb, GIN)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid() fallback
-- gen_random_uuid() is built-in from PG 13; pgcrypto ensures PG 12 compat.

-- ---------------------------------------------------------------------------
-- Utility: updated_at auto-maintenance trigger function
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- =============================================================================
-- SCHEMA: identity
-- =============================================================================

CREATE TABLE users (
    id                  UUID          NOT NULL DEFAULT gen_random_uuid(),
    email               VARCHAR(254)  NOT NULL,
    password_hash       VARCHAR(72)   NOT NULL,
    first_name          VARCHAR(100)  NOT NULL,
    last_name           VARCHAR(100)  NOT NULL,
    role                VARCHAR(20)   NOT NULL DEFAULT 'CUSTOMER',
    gift_points_balance INT           NOT NULL DEFAULT 0,
    is_deleted          BOOLEAN       NOT NULL DEFAULT FALSE,
    version             INT           NOT NULL DEFAULT 1,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    created_by          UUID,
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_by          UUID,

    CONSTRAINT pk_users PRIMARY KEY (id),
    CONSTRAINT chk_users_role
        CHECK (role IN ('GUEST','CUSTOMER','ADMIN')),
    CONSTRAINT chk_users_gift_points
        CHECK (gift_points_balance >= 0)
);

-- Partial unique index: email must be unique among non-deleted users
CREATE UNIQUE INDEX uq_users_email
    ON users (email)
    WHERE (is_deleted = FALSE);

CREATE INDEX idx_users_email      ON users (email);
CREATE INDEX idx_users_role       ON users (role);

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------

CREATE TABLE refresh_tokens (
    id          UUID          NOT NULL DEFAULT gen_random_uuid(),
    user_id     UUID          NOT NULL,
    token_hash  VARCHAR(128)  NOT NULL,
    expires_at  TIMESTAMPTZ   NOT NULL,
    revoked     BOOLEAN       NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_refresh_tokens   PRIMARY KEY (id),
    CONSTRAINT uq_refresh_tokens_hash UNIQUE (token_hash),
    CONSTRAINT fk_refresh_tokens_user
        FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens (user_id);

-- =============================================================================
-- SCHEMA: catalogue
-- =============================================================================

CREATE TABLE categories (
    id          UUID         NOT NULL DEFAULT gen_random_uuid(),
    parent_id   UUID,
    name        VARCHAR(100) NOT NULL,
    slug        VARCHAR(120) NOT NULL,
    sort_order  INT          NOT NULL DEFAULT 0,
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE,
    version     INT          NOT NULL DEFAULT 1,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by  UUID,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by  UUID,

    CONSTRAINT pk_categories PRIMARY KEY (id),
    CONSTRAINT uq_categories_slug UNIQUE (slug),
    CONSTRAINT fk_categories_parent
        FOREIGN KEY (parent_id) REFERENCES categories (id),
    CONSTRAINT fk_categories_created_by
        FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT fk_categories_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
);

CREATE INDEX idx_categories_parent_id ON categories (parent_id);

CREATE TRIGGER trg_categories_updated_at
    BEFORE UPDATE ON categories
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------

CREATE TABLE publishers (
    id          UUID         NOT NULL DEFAULT gen_random_uuid(),
    name        VARCHAR(200) NOT NULL,
    slug        VARCHAR(220) NOT NULL,
    website     VARCHAR(500),
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE,
    version     INT          NOT NULL DEFAULT 1,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by  UUID,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by  UUID,

    CONSTRAINT pk_publishers      PRIMARY KEY (id),
    CONSTRAINT uq_publishers_name UNIQUE (name),
    CONSTRAINT uq_publishers_slug UNIQUE (slug),
    CONSTRAINT fk_publishers_created_by
        FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT fk_publishers_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
);

CREATE TRIGGER trg_publishers_updated_at
    BEFORE UPDATE ON publishers
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------

CREATE TABLE authors (
    id          UUID         NOT NULL DEFAULT gen_random_uuid(),
    full_name   VARCHAR(200) NOT NULL,
    slug        VARCHAR(220) NOT NULL,
    bio         TEXT,
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE,
    version     INT          NOT NULL DEFAULT 1,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by  UUID,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by  UUID,

    CONSTRAINT pk_authors      PRIMARY KEY (id),
    CONSTRAINT uq_authors_slug UNIQUE (slug),
    CONSTRAINT fk_authors_created_by
        FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT fk_authors_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
);

CREATE TRIGGER trg_authors_updated_at
    BEFORE UPDATE ON authors
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------

CREATE TABLE books (
    id                   UUID           NOT NULL DEFAULT gen_random_uuid(),
    isbn13               CHAR(13)       NOT NULL,
    title                VARCHAR(500)   NOT NULL,
    subtitle             VARCHAR(500),
    description          TEXT,
    publisher_id         UUID           NOT NULL,
    primary_category_id  UUID           NOT NULL,
    price                NUMERIC(10,2)  NOT NULL,
    discount_price       NUMERIC(10,2),
    cover_image_url      VARCHAR(1000),
    delivery_days_min    INT            NOT NULL DEFAULT 3,
    delivery_days_max    INT            NOT NULL DEFAULT 7,
    stock_quantity       INT            NOT NULL DEFAULT 0,
    avg_rating           NUMERIC(3,2)   NOT NULL DEFAULT 0.00,
    review_count         INT            NOT NULL DEFAULT 0,
    best_seller_rank     INT,
    is_active            BOOLEAN        NOT NULL DEFAULT TRUE,
    is_deleted           BOOLEAN        NOT NULL DEFAULT FALSE,
    version              INT            NOT NULL DEFAULT 1,
    created_at           TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    created_by           UUID,
    updated_at           TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_by           UUID,

    CONSTRAINT pk_books        PRIMARY KEY (id),
    CONSTRAINT uq_books_isbn13 UNIQUE (isbn13),
    CONSTRAINT chk_books_price
        CHECK (price > 0),
    CONSTRAINT chk_books_discount_price
        CHECK (discount_price IS NULL OR (discount_price > 0 AND discount_price < price)),
    CONSTRAINT chk_books_delivery_days
        CHECK (delivery_days_min >= 1 AND delivery_days_max >= delivery_days_min),
    CONSTRAINT chk_books_stock
        CHECK (stock_quantity >= 0),
    CONSTRAINT chk_books_avg_rating
        CHECK (avg_rating >= 0 AND avg_rating <= 5),
    CONSTRAINT chk_books_review_count
        CHECK (review_count >= 0),
    CONSTRAINT fk_books_publisher
        FOREIGN KEY (publisher_id) REFERENCES publishers (id),
    CONSTRAINT fk_books_primary_category
        FOREIGN KEY (primary_category_id) REFERENCES categories (id),
    CONSTRAINT fk_books_created_by
        FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT fk_books_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
);

CREATE INDEX idx_books_publisher_id       ON books (publisher_id);
CREATE INDEX idx_books_primary_category_id ON books (primary_category_id);
CREATE INDEX idx_books_active             ON books (is_active, is_deleted);
CREATE INDEX idx_books_price              ON books (price);
CREATE INDEX idx_books_avg_rating         ON books (avg_rating DESC);
CREATE INDEX idx_books_stock              ON books (stock_quantity);

-- Full-text search index (title + subtitle)
CREATE INDEX idx_books_fts ON books
    USING GIN (to_tsvector('english',
        title || ' ' || COALESCE(subtitle, '')));

CREATE TRIGGER trg_books_updated_at
    BEFORE UPDATE ON books
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------

CREATE TABLE book_authors (
    book_id      UUID NOT NULL,
    author_id    UUID NOT NULL,
    author_order INT  NOT NULL DEFAULT 1,

    CONSTRAINT pk_book_authors   PRIMARY KEY (book_id, author_id),
    CONSTRAINT fk_book_authors_book
        FOREIGN KEY (book_id)   REFERENCES books   (id),
    CONSTRAINT fk_book_authors_author
        FOREIGN KEY (author_id) REFERENCES authors (id)
);

CREATE INDEX idx_book_authors_author_id ON book_authors (author_id);

-- ---------------------------------------------------------------------------

CREATE TABLE book_categories (
    book_id     UUID NOT NULL,
    category_id UUID NOT NULL,

    CONSTRAINT pk_book_categories PRIMARY KEY (book_id, category_id),
    CONSTRAINT fk_book_categories_book
        FOREIGN KEY (book_id)     REFERENCES books      (id),
    CONSTRAINT fk_book_categories_category
        FOREIGN KEY (category_id) REFERENCES categories (id)
);

CREATE INDEX idx_book_categories_category_id ON book_categories (category_id);

-- ---------------------------------------------------------------------------

CREATE TABLE book_related (
    book_id         UUID NOT NULL,
    related_book_id UUID NOT NULL,
    sort_order      INT  NOT NULL DEFAULT 0,

    CONSTRAINT pk_book_related PRIMARY KEY (book_id, related_book_id),
    CONSTRAINT chk_book_related_no_self
        CHECK (book_id <> related_book_id),
    CONSTRAINT fk_book_related_book
        FOREIGN KEY (book_id)         REFERENCES books (id),
    CONSTRAINT fk_book_related_target
        FOREIGN KEY (related_book_id) REFERENCES books (id)
);

-- =============================================================================
-- SCHEMA: address
-- =============================================================================

CREATE TABLE addresses (
    id              UUID         NOT NULL DEFAULT gen_random_uuid(),
    user_id         UUID         NOT NULL,
    recipient_name  VARCHAR(200) NOT NULL,
    line1           VARCHAR(300) NOT NULL,
    line2           VARCHAR(300),
    city            VARCHAR(100) NOT NULL,
    state           VARCHAR(100) NOT NULL,
    country         CHAR(2)      NOT NULL DEFAULT 'IN',
    postal_code     VARCHAR(20)  NOT NULL,
    phone           VARCHAR(20)  NOT NULL,
    is_default      BOOLEAN      NOT NULL DEFAULT FALSE,
    is_deleted      BOOLEAN      NOT NULL DEFAULT FALSE,
    version         INT          NOT NULL DEFAULT 1,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by      UUID,
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by      UUID,

    CONSTRAINT pk_addresses PRIMARY KEY (id),
    CONSTRAINT fk_addresses_user
        FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_addresses_created_by
        FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT fk_addresses_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
);

CREATE INDEX idx_addresses_user_id ON addresses (user_id) WHERE (is_deleted = FALSE);

CREATE TRIGGER trg_addresses_updated_at
    BEFORE UPDATE ON addresses
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- SCHEMA: cart
-- =============================================================================

CREATE TABLE carts (
    id          UUID        NOT NULL DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL,
    status      VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    version     INT         NOT NULL DEFAULT 1,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by  UUID,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by  UUID,

    CONSTRAINT pk_carts PRIMARY KEY (id),
    CONSTRAINT chk_carts_status
        CHECK (status IN ('ACTIVE','CHECKED_OUT','ABANDONED')),
    CONSTRAINT fk_carts_user
        FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_carts_created_by
        FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT fk_carts_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
);

-- Only one ACTIVE cart per user
CREATE UNIQUE INDEX uq_carts_active_per_user
    ON carts (user_id)
    WHERE (status = 'ACTIVE');

CREATE INDEX idx_carts_user_status ON carts (user_id, status);

CREATE TRIGGER trg_carts_updated_at
    BEFORE UPDATE ON carts
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------

CREATE TABLE cart_items (
    id                   UUID           NOT NULL DEFAULT gen_random_uuid(),
    cart_id              UUID           NOT NULL,
    book_id              UUID           NOT NULL,
    quantity             INT            NOT NULL,
    unit_price_snapshot  NUMERIC(10,2)  NOT NULL,
    created_at           TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ    NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_cart_items     PRIMARY KEY (id),
    CONSTRAINT uq_cart_items     UNIQUE (cart_id, book_id),
    CONSTRAINT chk_cart_items_qty CHECK (quantity >= 1),
    CONSTRAINT fk_cart_items_cart
        FOREIGN KEY (cart_id) REFERENCES carts (id) ON DELETE CASCADE,
    CONSTRAINT fk_cart_items_book
        FOREIGN KEY (book_id) REFERENCES books (id)
);

CREATE INDEX idx_cart_items_cart_id ON cart_items (cart_id);

CREATE TRIGGER trg_cart_items_updated_at
    BEFORE UPDATE ON cart_items
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- SCHEMA: order
-- =============================================================================

CREATE TABLE orders (
    id                    UUID           NOT NULL DEFAULT gen_random_uuid(),
    order_number          VARCHAR(30)    NOT NULL,
    user_id               UUID           NOT NULL,
    status                VARCHAR(30)    NOT NULL DEFAULT 'PENDING_PAYMENT',
    address_id            UUID,
    address_snapshot      JSONB          NOT NULL,
    subtotal              NUMERIC(10,2)  NOT NULL,
    shipping_fee          NUMERIC(10,2)  NOT NULL DEFAULT 0,
    gift_points_discount  NUMERIC(10,2)  NOT NULL DEFAULT 0,
    total_amount          NUMERIC(10,2)  NOT NULL,
    gift_points_redeemed  INT            NOT NULL DEFAULT 0,
    gift_points_earned    INT            NOT NULL DEFAULT 0,
    payment_method        VARCHAR(20),
    placed_at             TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    confirmed_at          TIMESTAMPTZ,
    cancelled_at          TIMESTAMPTZ,
    is_deleted            BOOLEAN        NOT NULL DEFAULT FALSE,
    version               INT            NOT NULL DEFAULT 1,
    created_at            TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    created_by            UUID,
    updated_at            TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_by            UUID,

    CONSTRAINT pk_orders              PRIMARY KEY (id),
    CONSTRAINT uq_orders_order_number UNIQUE (order_number),
    CONSTRAINT chk_orders_status      CHECK (status IN (
        'PENDING_PAYMENT','CONFIRMED','PROCESSING',
        'SHIPPED','DELIVERED','CANCELLED','PAYMENT_FAILED'
    )),
    CONSTRAINT chk_orders_payment_method CHECK (
        payment_method IS NULL OR
        payment_method IN ('CREDIT_CARD','DEBIT_CARD','UPI','WALLET')
    ),
    CONSTRAINT chk_orders_points_redeemed
        CHECK (gift_points_redeemed >= 0),
    CONSTRAINT chk_orders_points_earned
        CHECK (gift_points_earned >= 0),
    CONSTRAINT fk_orders_user
        FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_orders_address
        FOREIGN KEY (address_id) REFERENCES addresses (id),
    CONSTRAINT fk_orders_created_by
        FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT fk_orders_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
);

CREATE INDEX idx_orders_user_id   ON orders (user_id);
CREATE INDEX idx_orders_status    ON orders (status);
CREATE INDEX idx_orders_placed_at ON orders (placed_at DESC);

CREATE TRIGGER trg_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------

CREATE TABLE order_items (
    id                   UUID           NOT NULL DEFAULT gen_random_uuid(),
    order_id             UUID           NOT NULL,
    book_id              UUID           NOT NULL,
    book_title_snapshot  VARCHAR(500)   NOT NULL,
    quantity             INT            NOT NULL,
    unit_price           NUMERIC(10,2)  NOT NULL,
    created_at           TIMESTAMPTZ    NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_order_items       PRIMARY KEY (id),
    CONSTRAINT chk_order_items_qty  CHECK (quantity >= 1),
    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_order_items_book
        FOREIGN KEY (book_id) REFERENCES books (id)
);

CREATE INDEX idx_order_items_order_id ON order_items (order_id);
CREATE INDEX idx_order_items_book_id  ON order_items (book_id);

-- ---------------------------------------------------------------------------

CREATE TABLE order_status_history (
    id          UUID        NOT NULL DEFAULT gen_random_uuid(),
    order_id    UUID        NOT NULL,
    status      VARCHAR(30) NOT NULL,
    changed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    changed_by  UUID,
    note        TEXT,

    CONSTRAINT pk_order_status_history PRIMARY KEY (id),
    CONSTRAINT fk_osh_order
        FOREIGN KEY (order_id)   REFERENCES orders (id),
    CONSTRAINT fk_osh_changed_by
        FOREIGN KEY (changed_by) REFERENCES users  (id)
);

CREATE INDEX idx_osh_order_id ON order_status_history (order_id);

-- =============================================================================
-- SCHEMA: payment
-- =============================================================================

CREATE TABLE payments (
    id               UUID           NOT NULL DEFAULT gen_random_uuid(),
    order_id         UUID           NOT NULL,
    method           VARCHAR(20)    NOT NULL,
    status           VARCHAR(20)    NOT NULL DEFAULT 'PENDING',
    amount           NUMERIC(10,2)  NOT NULL,
    gateway_txn_id   VARCHAR(200),
    masked_account   VARCHAR(50),
    initiated_at     TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    confirmed_at     TIMESTAMPTZ,
    version          INT            NOT NULL DEFAULT 1,
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    created_by       UUID,
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_by       UUID,

    CONSTRAINT pk_payments           PRIMARY KEY (id),
    CONSTRAINT uq_payments_order_id  UNIQUE (order_id),
    CONSTRAINT uq_payments_txn_id    UNIQUE (gateway_txn_id),
    CONSTRAINT chk_payments_method   CHECK (method  IN ('CREDIT_CARD','DEBIT_CARD','UPI','WALLET')),
    CONSTRAINT chk_payments_status   CHECK (status  IN ('PENDING','SUCCESS','FAILED','REFUNDED')),
    CONSTRAINT chk_payments_amount   CHECK (amount > 0),
    CONSTRAINT fk_payments_order
        FOREIGN KEY (order_id)   REFERENCES orders (id),
    CONSTRAINT fk_payments_created_by
        FOREIGN KEY (created_by) REFERENCES users  (id),
    CONSTRAINT fk_payments_updated_by
        FOREIGN KEY (updated_by) REFERENCES users  (id)
);

CREATE INDEX idx_payments_order_id      ON payments (order_id);
CREATE INDEX idx_payments_gateway_txn_id ON payments (gateway_txn_id);

CREATE TRIGGER trg_payments_updated_at
    BEFORE UPDATE ON payments
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- SCHEMA: loyalty
-- =============================================================================

CREATE TABLE gift_point_ledger (
    id            UUID        NOT NULL DEFAULT gen_random_uuid(),
    user_id       UUID        NOT NULL,
    delta         INT         NOT NULL,
    balance_after INT         NOT NULL,
    reason        VARCHAR(30) NOT NULL,
    order_id      UUID,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by    UUID,

    CONSTRAINT pk_gift_point_ledger  PRIMARY KEY (id),
    CONSTRAINT chk_gpl_reason        CHECK (reason IN (
        'ORDER_EARN','ORDER_REDEEM','CANCEL_REFUND','ADMIN_ADJUST'
    )),
    CONSTRAINT chk_gpl_balance_after CHECK (balance_after >= 0),
    CONSTRAINT fk_gpl_user
        FOREIGN KEY (user_id)  REFERENCES users  (id),
    CONSTRAINT fk_gpl_order
        FOREIGN KEY (order_id) REFERENCES orders (id),
    CONSTRAINT fk_gpl_created_by
        FOREIGN KEY (created_by) REFERENCES users (id)
);

CREATE INDEX idx_gpl_user_id  ON gift_point_ledger (user_id);
CREATE INDEX idx_gpl_order_id ON gift_point_ledger (order_id);

-- =============================================================================
-- SCHEMA: wishlist
-- =============================================================================

CREATE TABLE wishlists (
    id          UUID         NOT NULL DEFAULT gen_random_uuid(),
    user_id     UUID         NOT NULL,
    name        VARCHAR(200) NOT NULL DEFAULT 'My Wishlist',
    is_deleted  BOOLEAN      NOT NULL DEFAULT FALSE,
    version     INT          NOT NULL DEFAULT 1,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    created_by  UUID,
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_by  UUID,

    CONSTRAINT pk_wishlists PRIMARY KEY (id),
    CONSTRAINT fk_wishlists_user
        FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_wishlists_created_by
        FOREIGN KEY (created_by) REFERENCES users (id),
    CONSTRAINT fk_wishlists_updated_by
        FOREIGN KEY (updated_by) REFERENCES users (id)
);

CREATE INDEX idx_wishlists_user_id ON wishlists (user_id);

CREATE TRIGGER trg_wishlists_updated_at
    BEFORE UPDATE ON wishlists
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------

CREATE TABLE wishlist_items (
    id           UUID        NOT NULL DEFAULT gen_random_uuid(),
    wishlist_id  UUID        NOT NULL,
    book_id      UUID        NOT NULL,
    added_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pk_wishlist_items    PRIMARY KEY (id),
    CONSTRAINT uq_wishlist_items    UNIQUE (wishlist_id, book_id),
    CONSTRAINT fk_wishlist_items_wl
        FOREIGN KEY (wishlist_id) REFERENCES wishlists (id) ON DELETE CASCADE,
    CONSTRAINT fk_wishlist_items_book
        FOREIGN KEY (book_id)     REFERENCES books     (id)
);

CREATE INDEX idx_wishlist_items_wishlist_id ON wishlist_items (wishlist_id);

-- =============================================================================
-- SCHEMA: review
-- =============================================================================

CREATE TABLE reviews (
    id            UUID        NOT NULL DEFAULT gen_random_uuid(),
    book_id       UUID        NOT NULL,
    user_id       UUID        NOT NULL,
    order_id      UUID        NOT NULL,
    rating        SMALLINT    NOT NULL,
    title         VARCHAR(200),
    body          TEXT,
    status        VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    moderated_at  TIMESTAMPTZ,
    moderated_by  UUID,
    is_deleted    BOOLEAN     NOT NULL DEFAULT FALSE,
    version       INT         NOT NULL DEFAULT 1,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by    UUID,
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by    UUID,

    CONSTRAINT pk_reviews       PRIMARY KEY (id),
    CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT chk_reviews_status CHECK (status IN ('PENDING','APPROVED','REJECTED')),
    CONSTRAINT fk_reviews_book
        FOREIGN KEY (book_id)      REFERENCES books   (id),
    CONSTRAINT fk_reviews_user
        FOREIGN KEY (user_id)      REFERENCES users   (id),
    CONSTRAINT fk_reviews_order
        FOREIGN KEY (order_id)     REFERENCES orders  (id),
    CONSTRAINT fk_reviews_moderated_by
        FOREIGN KEY (moderated_by) REFERENCES users   (id),
    CONSTRAINT fk_reviews_created_by
        FOREIGN KEY (created_by)   REFERENCES users   (id),
    CONSTRAINT fk_reviews_updated_by
        FOREIGN KEY (updated_by)   REFERENCES users   (id)
);

-- One review per user per book (soft-delete aware)
CREATE UNIQUE INDEX uq_reviews_book_user
    ON reviews (book_id, user_id)
    WHERE (is_deleted = FALSE);

CREATE INDEX idx_reviews_book_id ON reviews (book_id);
CREATE INDEX idx_reviews_status  ON reviews (status);
CREATE INDEX idx_reviews_user_id ON reviews (user_id);

CREATE TRIGGER trg_reviews_updated_at
    BEFORE UPDATE ON reviews
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- =============================================================================
-- END OF SCHEMA
-- =============================================================================
