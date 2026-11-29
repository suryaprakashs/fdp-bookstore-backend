import { DatabaseSync } from 'node:sqlite';

/**
 * Creates all 20 tables in SQLite, mirroring db/postgres/001_schema.sql.
 *
 * SQLite adaptations:
 *  - UUID stored as TEXT (SQLite has no native UUID type)
 *  - TIMESTAMPTZ stored as TEXT (ISO-8601)
 *  - NUMERIC(10,2) stored as REAL
 *  - JSONB stored as TEXT
 *  - BOOLEAN stored as INTEGER (0/1)
 *  - gen_random_uuid() not available — UUIDs generated in application code
 *  - Triggers recreated for updated_at auto-maintenance
 *  - CHECK constraints preserved
 *  - UNIQUE / FK / composite PK constraints preserved
 */
export function createSchema(db: DatabaseSync): void {
  db.exec(`
    -- =========================================================
    -- users
    -- =========================================================
    CREATE TABLE IF NOT EXISTS users (
      id                  TEXT    NOT NULL,
      email               TEXT    NOT NULL,
      password_hash       TEXT    NOT NULL,
      first_name          TEXT    NOT NULL,
      last_name           TEXT    NOT NULL,
      role                TEXT    NOT NULL DEFAULT 'CUSTOMER',
      gift_points_balance INTEGER NOT NULL DEFAULT 0,
      is_deleted          INTEGER NOT NULL DEFAULT 0,
      version             INTEGER NOT NULL DEFAULT 1,
      created_at          TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by          TEXT,
      updated_at          TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by          TEXT,
      PRIMARY KEY (id),
      CHECK (role IN ('GUEST','CUSTOMER','ADMIN')),
      CHECK (gift_points_balance >= 0)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email
      ON users (email) WHERE is_deleted = 0;

    CREATE TRIGGER IF NOT EXISTS trg_users_updated_at
      AFTER UPDATE ON users
      FOR EACH ROW
      BEGIN
        UPDATE users SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- refresh_tokens
    -- =========================================================
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id          TEXT    NOT NULL,
      user_id     TEXT    NOT NULL,
      token_hash  TEXT    NOT NULL,
      expires_at  TEXT    NOT NULL,
      revoked     INTEGER NOT NULL DEFAULT 0,
      created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (id),
      UNIQUE (token_hash),
      FOREIGN KEY (user_id) REFERENCES users (id)
    );
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens (user_id);

    -- =========================================================
    -- categories
    -- =========================================================
    CREATE TABLE IF NOT EXISTS categories (
      id          TEXT    NOT NULL,
      parent_id   TEXT,
      name        TEXT    NOT NULL,
      slug        TEXT    NOT NULL,
      sort_order  INTEGER NOT NULL DEFAULT 0,
      is_deleted  INTEGER NOT NULL DEFAULT 0,
      version     INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by  TEXT,
      updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by  TEXT,
      PRIMARY KEY (id),
      UNIQUE (slug),
      FOREIGN KEY (parent_id) REFERENCES categories (id)
    );
    CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON categories (parent_id);

    CREATE TRIGGER IF NOT EXISTS trg_categories_updated_at
      AFTER UPDATE ON categories FOR EACH ROW
      BEGIN
        UPDATE categories SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- publishers
    -- =========================================================
    CREATE TABLE IF NOT EXISTS publishers (
      id          TEXT    NOT NULL,
      name        TEXT    NOT NULL,
      slug        TEXT    NOT NULL,
      website     TEXT,
      is_deleted  INTEGER NOT NULL DEFAULT 0,
      version     INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by  TEXT,
      updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by  TEXT,
      PRIMARY KEY (id),
      UNIQUE (name),
      UNIQUE (slug)
    );

    CREATE TRIGGER IF NOT EXISTS trg_publishers_updated_at
      AFTER UPDATE ON publishers FOR EACH ROW
      BEGIN
        UPDATE publishers SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- authors
    -- =========================================================
    CREATE TABLE IF NOT EXISTS authors (
      id          TEXT    NOT NULL,
      full_name   TEXT    NOT NULL,
      slug        TEXT    NOT NULL,
      bio         TEXT,
      is_deleted  INTEGER NOT NULL DEFAULT 0,
      version     INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by  TEXT,
      updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by  TEXT,
      PRIMARY KEY (id),
      UNIQUE (slug)
    );

    CREATE TRIGGER IF NOT EXISTS trg_authors_updated_at
      AFTER UPDATE ON authors FOR EACH ROW
      BEGIN
        UPDATE authors SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- books
    -- =========================================================
    CREATE TABLE IF NOT EXISTS books (
      id                   TEXT    NOT NULL,
      isbn13               TEXT    NOT NULL,
      title                TEXT    NOT NULL,
      subtitle             TEXT,
      description          TEXT,
      publisher_id         TEXT    NOT NULL,
      primary_category_id  TEXT    NOT NULL,
      price                REAL    NOT NULL,
      discount_price       REAL,
      cover_image_url      TEXT,
      delivery_days_min    INTEGER NOT NULL DEFAULT 3,
      delivery_days_max    INTEGER NOT NULL DEFAULT 7,
      stock_quantity       INTEGER NOT NULL DEFAULT 0,
      avg_rating           REAL    NOT NULL DEFAULT 0.0,
      review_count         INTEGER NOT NULL DEFAULT 0,
      best_seller_rank     INTEGER,
      is_active            INTEGER NOT NULL DEFAULT 1,
      is_deleted           INTEGER NOT NULL DEFAULT 0,
      version              INTEGER NOT NULL DEFAULT 1,
      created_at           TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by           TEXT,
      updated_at           TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by           TEXT,
      PRIMARY KEY (id),
      UNIQUE (isbn13),
      CHECK (price > 0),
      CHECK (discount_price IS NULL OR (discount_price > 0 AND discount_price < price)),
      CHECK (delivery_days_min >= 1),
      CHECK (delivery_days_max >= delivery_days_min),
      CHECK (stock_quantity >= 0),
      CHECK (avg_rating >= 0 AND avg_rating <= 5),
      CHECK (review_count >= 0),
      FOREIGN KEY (publisher_id)        REFERENCES publishers (id),
      FOREIGN KEY (primary_category_id) REFERENCES categories (id)
    );
    CREATE INDEX IF NOT EXISTS idx_books_publisher_id        ON books (publisher_id);
    CREATE INDEX IF NOT EXISTS idx_books_primary_category_id ON books (primary_category_id);
    CREATE INDEX IF NOT EXISTS idx_books_active              ON books (is_active, is_deleted);
    CREATE INDEX IF NOT EXISTS idx_books_price               ON books (price);
    CREATE INDEX IF NOT EXISTS idx_books_avg_rating          ON books (avg_rating DESC);

    CREATE TRIGGER IF NOT EXISTS trg_books_updated_at
      AFTER UPDATE ON books FOR EACH ROW
      BEGIN
        UPDATE books SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- book_authors
    -- =========================================================
    CREATE TABLE IF NOT EXISTS book_authors (
      book_id      TEXT    NOT NULL,
      author_id    TEXT    NOT NULL,
      author_order INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (book_id, author_id),
      FOREIGN KEY (book_id)   REFERENCES books   (id),
      FOREIGN KEY (author_id) REFERENCES authors (id)
    );
    CREATE INDEX IF NOT EXISTS idx_book_authors_author_id ON book_authors (author_id);

    -- =========================================================
    -- book_categories (secondary/tag)
    -- =========================================================
    CREATE TABLE IF NOT EXISTS book_categories (
      book_id     TEXT NOT NULL,
      category_id TEXT NOT NULL,
      PRIMARY KEY (book_id, category_id),
      FOREIGN KEY (book_id)     REFERENCES books      (id),
      FOREIGN KEY (category_id) REFERENCES categories (id)
    );
    CREATE INDEX IF NOT EXISTS idx_book_categories_category_id ON book_categories (category_id);

    -- =========================================================
    -- book_related
    -- =========================================================
    CREATE TABLE IF NOT EXISTS book_related (
      book_id         TEXT    NOT NULL,
      related_book_id TEXT    NOT NULL,
      sort_order      INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (book_id, related_book_id),
      CHECK (book_id != related_book_id),
      FOREIGN KEY (book_id)         REFERENCES books (id),
      FOREIGN KEY (related_book_id) REFERENCES books (id)
    );

    -- =========================================================
    -- addresses
    -- =========================================================
    CREATE TABLE IF NOT EXISTS addresses (
      id              TEXT    NOT NULL,
      user_id         TEXT    NOT NULL,
      recipient_name  TEXT    NOT NULL,
      line1           TEXT    NOT NULL,
      line2           TEXT,
      city            TEXT    NOT NULL,
      state           TEXT    NOT NULL,
      country         TEXT    NOT NULL DEFAULT 'IN',
      postal_code     TEXT    NOT NULL,
      phone           TEXT    NOT NULL,
      is_default      INTEGER NOT NULL DEFAULT 0,
      is_deleted      INTEGER NOT NULL DEFAULT 0,
      version         INTEGER NOT NULL DEFAULT 1,
      created_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by      TEXT,
      updated_at      TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by      TEXT,
      PRIMARY KEY (id),
      FOREIGN KEY (user_id) REFERENCES users (id)
    );
    CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON addresses (user_id) WHERE is_deleted = 0;

    CREATE TRIGGER IF NOT EXISTS trg_addresses_updated_at
      AFTER UPDATE ON addresses FOR EACH ROW
      BEGIN
        UPDATE addresses SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- carts
    -- =========================================================
    CREATE TABLE IF NOT EXISTS carts (
      id          TEXT    NOT NULL,
      user_id     TEXT    NOT NULL,
      status      TEXT    NOT NULL DEFAULT 'ACTIVE',
      version     INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by  TEXT,
      updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by  TEXT,
      PRIMARY KEY (id),
      CHECK (status IN ('ACTIVE','CHECKED_OUT','ABANDONED')),
      FOREIGN KEY (user_id) REFERENCES users (id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_carts_active_per_user
      ON carts (user_id) WHERE status = 'ACTIVE';
    CREATE INDEX IF NOT EXISTS idx_carts_user_status ON carts (user_id, status);

    CREATE TRIGGER IF NOT EXISTS trg_carts_updated_at
      AFTER UPDATE ON carts FOR EACH ROW
      BEGIN
        UPDATE carts SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- cart_items
    -- =========================================================
    CREATE TABLE IF NOT EXISTS cart_items (
      id                   TEXT    NOT NULL,
      cart_id              TEXT    NOT NULL,
      book_id              TEXT    NOT NULL,
      quantity             INTEGER NOT NULL,
      unit_price_snapshot  REAL    NOT NULL,
      created_at           TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_at           TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (id),
      UNIQUE (cart_id, book_id),
      CHECK (quantity >= 1),
      FOREIGN KEY (cart_id) REFERENCES carts (id) ON DELETE CASCADE,
      FOREIGN KEY (book_id) REFERENCES books (id)
    );
    CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON cart_items (cart_id);

    CREATE TRIGGER IF NOT EXISTS trg_cart_items_updated_at
      AFTER UPDATE ON cart_items FOR EACH ROW
      BEGIN
        UPDATE cart_items SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- orders
    -- =========================================================
    CREATE TABLE IF NOT EXISTS orders (
      id                    TEXT    NOT NULL,
      order_number          TEXT    NOT NULL,
      user_id               TEXT    NOT NULL,
      status                TEXT    NOT NULL DEFAULT 'PENDING_PAYMENT',
      address_id            TEXT,
      address_snapshot      TEXT    NOT NULL DEFAULT '{}',
      subtotal              REAL    NOT NULL,
      shipping_fee          REAL    NOT NULL DEFAULT 0,
      gift_points_discount  REAL    NOT NULL DEFAULT 0,
      total_amount          REAL    NOT NULL,
      gift_points_redeemed  INTEGER NOT NULL DEFAULT 0,
      gift_points_earned    INTEGER NOT NULL DEFAULT 0,
      payment_method        TEXT,
      placed_at             TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      confirmed_at          TEXT,
      cancelled_at          TEXT,
      is_deleted            INTEGER NOT NULL DEFAULT 0,
      version               INTEGER NOT NULL DEFAULT 1,
      created_at            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by            TEXT,
      updated_at            TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by            TEXT,
      PRIMARY KEY (id),
      UNIQUE (order_number),
      CHECK (status IN ('PENDING_PAYMENT','CONFIRMED','PROCESSING','SHIPPED','DELIVERED','CANCELLED','PAYMENT_FAILED')),
      CHECK (payment_method IS NULL OR payment_method IN ('CREDIT_CARD','DEBIT_CARD','UPI','WALLET')),
      CHECK (gift_points_redeemed >= 0),
      CHECK (gift_points_earned >= 0),
      FOREIGN KEY (user_id)    REFERENCES users     (id),
      FOREIGN KEY (address_id) REFERENCES addresses (id)
    );
    CREATE INDEX IF NOT EXISTS idx_orders_user_id   ON orders (user_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status    ON orders (status);
    CREATE INDEX IF NOT EXISTS idx_orders_placed_at ON orders (placed_at DESC);

    CREATE TRIGGER IF NOT EXISTS trg_orders_updated_at
      AFTER UPDATE ON orders FOR EACH ROW
      BEGIN
        UPDATE orders SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- order_items
    -- =========================================================
    CREATE TABLE IF NOT EXISTS order_items (
      id                   TEXT    NOT NULL,
      order_id             TEXT    NOT NULL,
      book_id              TEXT    NOT NULL,
      book_title_snapshot  TEXT    NOT NULL,
      quantity             INTEGER NOT NULL,
      unit_price           REAL    NOT NULL,
      created_at           TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (id),
      CHECK (quantity >= 1),
      FOREIGN KEY (order_id) REFERENCES orders (id),
      FOREIGN KEY (book_id)  REFERENCES books  (id)
    );
    CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);
    CREATE INDEX IF NOT EXISTS idx_order_items_book_id  ON order_items (book_id);

    -- =========================================================
    -- order_status_history
    -- =========================================================
    CREATE TABLE IF NOT EXISTS order_status_history (
      id          TEXT    NOT NULL,
      order_id    TEXT    NOT NULL,
      status      TEXT    NOT NULL,
      changed_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      changed_by  TEXT,
      note        TEXT,
      PRIMARY KEY (id),
      FOREIGN KEY (order_id)   REFERENCES orders (id),
      FOREIGN KEY (changed_by) REFERENCES users  (id)
    );
    CREATE INDEX IF NOT EXISTS idx_osh_order_id ON order_status_history (order_id);

    -- =========================================================
    -- payments
    -- =========================================================
    CREATE TABLE IF NOT EXISTS payments (
      id               TEXT    NOT NULL,
      order_id         TEXT    NOT NULL,
      method           TEXT    NOT NULL,
      status           TEXT    NOT NULL DEFAULT 'PENDING',
      amount           REAL    NOT NULL,
      gateway_txn_id   TEXT,
      masked_account   TEXT,
      initiated_at     TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      confirmed_at     TEXT,
      version          INTEGER NOT NULL DEFAULT 1,
      created_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by       TEXT,
      updated_at       TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by       TEXT,
      PRIMARY KEY (id),
      UNIQUE (order_id),
      UNIQUE (gateway_txn_id),
      CHECK (method IN ('CREDIT_CARD','DEBIT_CARD','UPI','WALLET')),
      CHECK (status IN ('PENDING','SUCCESS','FAILED','REFUNDED')),
      CHECK (amount > 0),
      FOREIGN KEY (order_id) REFERENCES orders (id)
    );
    CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payments (order_id);

    CREATE TRIGGER IF NOT EXISTS trg_payments_updated_at
      AFTER UPDATE ON payments FOR EACH ROW
      BEGIN
        UPDATE payments SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- gift_point_ledger
    -- =========================================================
    CREATE TABLE IF NOT EXISTS gift_point_ledger (
      id            TEXT    NOT NULL,
      user_id       TEXT    NOT NULL,
      delta         INTEGER NOT NULL,
      balance_after INTEGER NOT NULL,
      reason        TEXT    NOT NULL,
      order_id      TEXT,
      created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by    TEXT,
      PRIMARY KEY (id),
      CHECK (reason IN ('ORDER_EARN','ORDER_REDEEM','CANCEL_REFUND','ADMIN_ADJUST')),
      CHECK (balance_after >= 0),
      FOREIGN KEY (user_id)  REFERENCES users  (id),
      FOREIGN KEY (order_id) REFERENCES orders (id)
    );
    CREATE INDEX IF NOT EXISTS idx_gpl_user_id ON gift_point_ledger (user_id);

    -- =========================================================
    -- wishlists
    -- =========================================================
    CREATE TABLE IF NOT EXISTS wishlists (
      id          TEXT    NOT NULL,
      user_id     TEXT    NOT NULL,
      name        TEXT    NOT NULL DEFAULT 'My Wishlist',
      is_deleted  INTEGER NOT NULL DEFAULT 0,
      version     INTEGER NOT NULL DEFAULT 1,
      created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by  TEXT,
      updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by  TEXT,
      PRIMARY KEY (id),
      FOREIGN KEY (user_id) REFERENCES users (id)
    );
    CREATE INDEX IF NOT EXISTS idx_wishlists_user_id ON wishlists (user_id);

    CREATE TRIGGER IF NOT EXISTS trg_wishlists_updated_at
      AFTER UPDATE ON wishlists FOR EACH ROW
      BEGIN
        UPDATE wishlists SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
        WHERE id = NEW.id;
      END;

    -- =========================================================
    -- wishlist_items
    -- =========================================================
    CREATE TABLE IF NOT EXISTS wishlist_items (
      id           TEXT NOT NULL,
      wishlist_id  TEXT NOT NULL,
      book_id      TEXT NOT NULL,
      added_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      PRIMARY KEY (id),
      UNIQUE (wishlist_id, book_id),
      FOREIGN KEY (wishlist_id) REFERENCES wishlists (id) ON DELETE CASCADE,
      FOREIGN KEY (book_id)     REFERENCES books     (id)
    );
    CREATE INDEX IF NOT EXISTS idx_wishlist_items_wishlist_id ON wishlist_items (wishlist_id);

    -- =========================================================
    -- reviews
    -- =========================================================
    CREATE TABLE IF NOT EXISTS reviews (
      id            TEXT    NOT NULL,
      book_id       TEXT    NOT NULL,
      user_id       TEXT    NOT NULL,
      order_id      TEXT    NOT NULL,
      rating        INTEGER NOT NULL,
      title         TEXT,
      body          TEXT,
      status        TEXT    NOT NULL DEFAULT 'PENDING',
      moderated_at  TEXT,
      moderated_by  TEXT,
      is_deleted    INTEGER NOT NULL DEFAULT 0,
      version       INTEGER NOT NULL DEFAULT 1,
      created_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      created_by    TEXT,
      updated_at    TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      updated_by    TEXT,
      PRIMARY KEY (id),
      CHECK (rating BETWEEN 1 AND 5),
      CHECK (status IN ('PENDING','APPROVED','REJECTED')),
      FOREIGN KEY (book_id)  REFERENCES books  (id),
      FOREIGN KEY (user_id)  REFERENCES users  (id),
      FOREIGN KEY (order_id) REFERENCES orders (id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_book_user
      ON reviews (book_id, user_id) WHERE is_deleted = 0;
    CREATE INDEX IF NOT EXISTS idx_reviews_book_id ON reviews (book_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_status  ON reviews (status);
  `);
}
