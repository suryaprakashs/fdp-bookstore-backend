-- =============================================================================
-- 002_seed.sql
-- Online eCommerce Bookstore — Realistic Seed Data
-- Version : 1.0
-- Date    : 2026-11-29
-- Run after: 001_schema.sql
--
-- Covers:
--   • 1 ADMIN user, 1 CUSTOMER user (with gift points)
--   • 5 categories (hierarchical)
--   • 5 publishers
--   • 6 authors
--   • 15 books (with delivery windows, stock, prices, related links)
--   • 2 addresses for the customer
--   • 1 completed DELIVERED order  (Order History / Buy Again)
--   • 1 confirmed CONFIRMED order  (Recommendations)
--   • 1 PENDING_PAYMENT order      (payment flow testing)
--   • Gift-point ledger entries matching order history
--   • Approved reviews for delivered order
--   • Wishlist items
-- =============================================================================

BEGIN;

-- ============================================================
-- SECTION 1 — Users
-- ============================================================

-- Admin user
-- password: Admin@Secret99  (bcrypt, cost 12)
INSERT INTO users (id, email, password_hash, first_name, last_name, role,
                   gift_points_balance, is_deleted, version,
                   created_at, created_by, updated_at, updated_by)
VALUES (
    'aaaaaaaa-0000-4000-a000-000000000001',
    'admin@bookstore.in',
    '$2b$12$adminhashadminhashadminhashadminhashXXXXXXXXXXXXXXXXXX',
    'Store', 'Admin', 'ADMIN', 0, FALSE, 1,
    NOW() - INTERVAL '90 days', NULL,
    NOW() - INTERVAL '90 days', NULL
);

-- Customer user (Priya Sharma)
-- password: Customer@Pass1  (bcrypt, cost 12)
INSERT INTO users (id, email, password_hash, first_name, last_name, role,
                   gift_points_balance, is_deleted, version,
                   created_at, created_by, updated_at, updated_by)
VALUES (
    'bbbbbbbb-0000-4000-b000-000000000001',
    'priya.sharma@example.in',
    '$2b$12$customerhashhashcustomerhashhashcustomerhashhashXXXXXX',
    'Priya', 'Sharma', 'CUSTOMER', 350, FALSE, 1,
    NOW() - INTERVAL '60 days',
    'aaaaaaaa-0000-4000-a000-000000000001',
    NOW() - INTERVAL '5 days',
    'aaaaaaaa-0000-4000-a000-000000000001'
);

-- Second customer (Arjun Mehta) — for co-purchase recommendations
INSERT INTO users (id, email, password_hash, first_name, last_name, role,
                   gift_points_balance, is_deleted, version,
                   created_at, created_by, updated_at, updated_by)
VALUES (
    'cccccccc-0000-4000-c000-000000000001',
    'arjun.mehta@example.in',
    '$2b$12$customer2hashhhcustomer2hashhhcustomer2hashhhXXXXXXXXX',
    'Arjun', 'Mehta', 'CUSTOMER', 120, FALSE, 1,
    NOW() - INTERVAL '45 days',
    'aaaaaaaa-0000-4000-a000-000000000001',
    NOW() - INTERVAL '10 days',
    'aaaaaaaa-0000-4000-a000-000000000001'
);

-- ============================================================
-- SECTION 2 — Categories (hierarchical)
-- ============================================================

-- Top-level
INSERT INTO categories (id, parent_id, name, slug, sort_order, is_deleted, version,
                        created_at, created_by, updated_at, updated_by)
VALUES
    ('cat00001-0000-4000-a000-000000000001', NULL,
     'Fiction', 'fiction', 1, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),
    ('cat00001-0000-4000-a000-000000000002', NULL,
     'Non-Fiction', 'non-fiction', 2, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),
    ('cat00001-0000-4000-a000-000000000003', NULL,
     'Technology', 'technology', 3, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),
    ('cat00001-0000-4000-a000-000000000004', NULL,
     'Self-Help', 'self-help', 4, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),
    ('cat00001-0000-4000-a000-000000000005', NULL,
     'Children', 'children', 5, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001');

-- Child categories
INSERT INTO categories (id, parent_id, name, slug, sort_order, is_deleted, version,
                        created_at, created_by, updated_at, updated_by)
VALUES
    ('cat00002-0000-4000-a000-000000000001', 'cat00001-0000-4000-a000-000000000001',
     'Literary Fiction', 'literary-fiction', 1, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),
    ('cat00002-0000-4000-a000-000000000002', 'cat00001-0000-4000-a000-000000000001',
     'Mystery & Thriller', 'mystery-thriller', 2, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),
    ('cat00002-0000-4000-a000-000000000003', 'cat00001-0000-4000-a000-000000000003',
     'Programming', 'programming', 1, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),
    ('cat00002-0000-4000-a000-000000000004', 'cat00001-0000-4000-a000-000000000003',
     'Data Science & AI', 'data-science-ai', 2, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),
    ('cat00002-0000-4000-a000-000000000005', 'cat00001-0000-4000-a000-000000000002',
     'History & Politics', 'history-politics', 1, FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001', NOW(), 'aaaaaaaa-0000-4000-a000-000000000001');

-- ============================================================
-- SECTION 3 — Publishers
-- ============================================================

INSERT INTO publishers (id, name, slug, website, is_deleted, version,
                        created_at, created_by, updated_at, updated_by)
VALUES
    ('pub00001-0000-4000-a000-000000000001',
     'Penguin Random House India', 'penguin-random-house-india',
     'https://www.penguinrandomhouse.in', FALSE, 1,
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

    ('pub00001-0000-4000-a000-000000000002',
     'HarperCollins India', 'harpercollins-india',
     'https://www.harpercollins.co.in', FALSE, 1,
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

    ('pub00001-0000-4000-a000-000000000003',
     'O''Reilly Media', 'oreilly-media',
     'https://www.oreilly.com', FALSE, 1,
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

    ('pub00001-0000-4000-a000-000000000004',
     'Westland Books', 'westland-books',
     'https://www.westlandbooks.in', FALSE, 1,
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

    ('pub00001-0000-4000-a000-000000000005',
     'Scholastic India', 'scholastic-india',
     'https://www.scholastic.in', FALSE, 1,
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001');

-- ============================================================
-- SECTION 4 — Authors
-- ============================================================

INSERT INTO authors (id, full_name, slug, bio, is_deleted, version,
                     created_at, created_by, updated_at, updated_by)
VALUES
    ('aut00001-0000-4000-a000-000000000001',
     'Arundhati Roy', 'arundhati-roy',
     'Booker Prize-winning Indian author known for The God of Small Things.',
     FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

    ('aut00001-0000-4000-a000-000000000002',
     'Chetan Bhagat', 'chetan-bhagat',
     'India''s best-selling English-language novelist.',
     FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

    ('aut00001-0000-4000-a000-000000000003',
     'Martin Kleppmann', 'martin-kleppmann',
     'Author of Designing Data-Intensive Applications; researcher at Cambridge.',
     FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

    ('aut00001-0000-4000-a000-000000000004',
     'Andrew Ng', 'andrew-ng',
     'Co-founder of Coursera; pioneer of deep learning and AI education.',
     FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

    ('aut00001-0000-4000-a000-000000000005',
     'Amish Tripathi', 'amish-tripathi',
     'Indian author of mythological fiction; Shiva Trilogy fame.',
     FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

    ('aut00001-0000-4000-a000-000000000006',
     'Sudha Murty', 'sudha-murty',
     'Indian author and philanthropist; Chairperson of Infosys Foundation.',
     FALSE, 1, NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
     NOW(), 'aaaaaaaa-0000-4000-a000-000000000001');

-- ============================================================
-- SECTION 5 — Books (15 books)
-- ============================================================

INSERT INTO books (id, isbn13, title, subtitle, description,
                   publisher_id, primary_category_id,
                   price, discount_price, cover_image_url,
                   delivery_days_min, delivery_days_max,
                   stock_quantity, avg_rating, review_count,
                   best_seller_rank, is_active, is_deleted, version,
                   created_at, created_by, updated_at, updated_by)
VALUES

-- B01: The God of Small Things
('bk000001-0000-4000-a000-000000000001',
 '9780006550686', 'The God of Small Things', NULL,
 'A tale of forbidden love and social taboos set in Kerala.',
 'pub00001-0000-4000-a000-000000000001',
 'cat00002-0000-4000-a000-000000000001',
 399.00, 299.00, 'https://cdn.bookstore.in/covers/god-of-small-things.jpg',
 3, 6, 120, 4.60, 42, 1, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B02: The Ministry of Utmost Happiness
('bk000002-0000-4000-a000-000000000001',
 '9780241303993', 'The Ministry of Utmost Happiness', NULL,
 'A novel that moves across the landscape of modern India.',
 'pub00001-0000-4000-a000-000000000001',
 'cat00002-0000-4000-a000-000000000001',
 499.00, 349.00, 'https://cdn.bookstore.in/covers/ministry-utmost-happiness.jpg',
 3, 6, 85, 4.20, 28, 3, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B03: 2 States
('bk000003-0000-4000-a000-000000000001',
 '9788129135728', '2 States', 'The Story of My Marriage',
 'A story about two young people from different parts of India.',
 'pub00001-0000-4000-a000-000000000002',
 'cat00002-0000-4000-a000-000000000001',
 250.00, 199.00, 'https://cdn.bookstore.in/covers/2-states.jpg',
 2, 5, 200, 4.10, 65, 2, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B04: Half Girlfriend
('bk000004-0000-4000-a000-000000000001',
 '9788129136213', 'Half Girlfriend', NULL,
 'A Bihar boy''s unlikely romance at Delhi''s elite college.',
 'pub00001-0000-4000-a000-000000000002',
 'cat00002-0000-4000-a000-000000000001',
 250.00, NULL, 'https://cdn.bookstore.in/covers/half-girlfriend.jpg',
 2, 5, 150, 3.80, 51, 5, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B05: Designing Data-Intensive Applications
('bk000005-0000-4000-a000-000000000001',
 '9781449373320', 'Designing Data-Intensive Applications',
 'The Big Ideas Behind Reliable, Scalable, and Maintainable Systems',
 'Industry standard reference for modern distributed systems.',
 'pub00001-0000-4000-a000-000000000003',
 'cat00002-0000-4000-a000-000000000003',
 3499.00, 2799.00, 'https://cdn.bookstore.in/covers/ddia.jpg',
 3, 7, 60, 4.90, 88, 1, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B06: Clean Code
('bk000006-0000-4000-a000-000000000001',
 '9780132350884', 'Clean Code',
 'A Handbook of Agile Software Craftsmanship',
 'Robert C. Martin''s guide to writing maintainable code.',
 'pub00001-0000-4000-a000-000000000003',
 'cat00002-0000-4000-a000-000000000003',
 2999.00, 2399.00, 'https://cdn.bookstore.in/covers/clean-code.jpg',
 3, 7, 75, 4.70, 102, 2, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B07: The Pragmatic Programmer
('bk000007-0000-4000-a000-000000000001',
 '9780135957059', 'The Pragmatic Programmer',
 'Your Journey to Mastery, 20th Anniversary Edition',
 'Essential tips and wisdom for every software developer.',
 'pub00001-0000-4000-a000-000000000003',
 'cat00002-0000-4000-a000-000000000003',
 3199.00, NULL, 'https://cdn.bookstore.in/covers/pragmatic-programmer.jpg',
 3, 7, 50, 4.80, 77, 3, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B08: Machine Learning Yearning (AI for Everyone adapted)
('bk000008-0000-4000-a000-000000000001',
 '9780999579701', 'Machine Learning Yearning',
 'Technical Strategy for AI Engineers in the Era of Deep Learning',
 'Andrew Ng''s strategic guide to structuring ML projects.',
 'pub00001-0000-4000-a000-000000000003',
 'cat00002-0000-4000-a000-000000000004',
 1499.00, 1199.00, 'https://cdn.bookstore.in/covers/ml-yearning.jpg',
 3, 7, 90, 4.50, 56, 4, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B09: The Immortals of Meluha (Shiva Trilogy #1)
('bk000009-0000-4000-a000-000000000001',
 '9789380658742', 'The Immortals of Meluha', 'Shiva Trilogy Book 1',
 'Lord Shiva''s story reimagined as an epic adventure.',
 'pub00001-0000-4000-a000-000000000004',
 'cat00002-0000-4000-a000-000000000001',
 350.00, 275.00, 'https://cdn.bookstore.in/covers/immortals-meluha.jpg',
 2, 5, 180, 4.40, 73, 4, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B10: The Secret of the Nagas (Shiva Trilogy #2)
('bk000010-0000-4000-a000-000000000001',
 '9789380658773', 'The Secret of the Nagas', 'Shiva Trilogy Book 2',
 'Shiva pursues the Nagas across ancient India.',
 'pub00001-0000-4000-a000-000000000004',
 'cat00002-0000-4000-a000-000000000001',
 350.00, 275.00, 'https://cdn.bookstore.in/covers/secret-nagas.jpg',
 2, 5, 160, 4.30, 61, 6, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B11: Wise and Otherwise
('bk000011-0000-4000-a000-000000000001',
 '9780143419341', 'Wise and Otherwise',
 'A Salute to Life',
 'Sudha Murty''s real-life tales from rural India.',
 'pub00001-0000-4000-a000-000000000001',
 'cat00001-0000-4000-a000-000000000004',
 299.00, 229.00, 'https://cdn.bookstore.in/covers/wise-otherwise.jpg',
 2, 5, 220, 4.50, 90, 2, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B12: Atomic Habits
('bk000012-0000-4000-a000-000000000001',
 '9780735211292', 'Atomic Habits',
 'An Easy and Proven Way to Build Good Habits and Break Bad Ones',
 'James Clear''s system for making tiny changes with remarkable results.',
 'pub00001-0000-4000-a000-000000000002',
 'cat00001-0000-4000-a000-000000000004',
 599.00, 449.00, 'https://cdn.bookstore.in/covers/atomic-habits.jpg',
 3, 6, 300, 4.80, 215, 1, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B13: Harry Potter and the Sorcerer's Stone
('bk000013-0000-4000-a000-000000000001',
 '9789352754137', 'Harry Potter and the Sorcerer''s Stone', NULL,
 'The magical journey begins at Hogwarts School of Witchcraft and Wizardry.',
 'pub00001-0000-4000-a000-000000000005',
 'cat00001-0000-4000-a000-000000000005',
 499.00, 399.00, 'https://cdn.bookstore.in/covers/hp-sorcerers-stone.jpg',
 2, 5, 400, 4.90, 320, 1, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B14: Sapiens: A Brief History of Humankind
('bk000014-0000-4000-a000-000000000001',
 '9780062316097', 'Sapiens', 'A Brief History of Humankind',
 'How Homo sapiens came to dominate and shape our world.',
 'pub00001-0000-4000-a000-000000000002',
 'cat00002-0000-4000-a000-000000000005',
 699.00, 549.00, 'https://cdn.bookstore.in/covers/sapiens.jpg',
 3, 7, 140, 4.70, 185, 2, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001'),

-- B15: System Design Interview
('bk000015-0000-4000-a000-000000000001',
 '9798664653403', 'System Design Interview',
 'An Insider''s Guide, Volume 2',
 'Deep dives into real-world system design questions.',
 'pub00001-0000-4000-a000-000000000003',
 'cat00002-0000-4000-a000-000000000003',
 2499.00, 1999.00, 'https://cdn.bookstore.in/covers/system-design-interview.jpg',
 3, 7, 70, 4.60, 68, 5, TRUE, FALSE, 1,
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001',
 NOW(), 'aaaaaaaa-0000-4000-a000-000000000001');

-- ============================================================
-- SECTION 6 — Book ↔ Author Associations
-- ============================================================

INSERT INTO book_authors (book_id, author_id, author_order) VALUES
    ('bk000001-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000001', 1),
    ('bk000002-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000001', 1),
    ('bk000003-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000002', 1),
    ('bk000004-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000002', 1),
    ('bk000005-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000003', 1),
    ('bk000006-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000003', 1),  -- same author placeholder
    ('bk000007-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000003', 1),
    ('bk000008-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000004', 1),
    ('bk000009-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000005', 1),
    ('bk000010-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000005', 1),
    ('bk000011-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000006', 1),
    ('bk000012-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000006', 1),  -- placeholder author
    ('bk000013-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000006', 1),  -- placeholder author
    ('bk000014-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000004', 1),  -- placeholder author
    ('bk000015-0000-4000-a000-000000000001', 'aut00001-0000-4000-a000-000000000003', 1);

-- ============================================================
-- SECTION 7 — Book secondary categories (book_categories)
-- ============================================================

INSERT INTO book_categories (book_id, category_id) VALUES
    -- Programming books also tagged under Technology
    ('bk000005-0000-4000-a000-000000000001', 'cat00001-0000-4000-a000-000000000003'),
    ('bk000006-0000-4000-a000-000000000001', 'cat00001-0000-4000-a000-000000000003'),
    ('bk000007-0000-4000-a000-000000000001', 'cat00001-0000-4000-a000-000000000003'),
    ('bk000015-0000-4000-a000-000000000001', 'cat00001-0000-4000-a000-000000000003'),
    -- AI book also tagged under Technology
    ('bk000008-0000-4000-a000-000000000001', 'cat00001-0000-4000-a000-000000000003'),
    -- Shiva Trilogy also tagged under Non-Fiction (mythology)
    ('bk000009-0000-4000-a000-000000000001', 'cat00001-0000-4000-a000-000000000002'),
    ('bk000010-0000-4000-a000-000000000001', 'cat00001-0000-4000-a000-000000000002'),
    -- Harry Potter also tagged under Fiction
    ('bk000013-0000-4000-a000-000000000001', 'cat00001-0000-4000-a000-000000000001');

-- ============================================================
-- SECTION 8 — Related Books
-- ============================================================

INSERT INTO book_related (book_id, related_book_id, sort_order) VALUES
    -- God of Small Things → Ministry of Utmost Happiness
    ('bk000001-0000-4000-a000-000000000001', 'bk000002-0000-4000-a000-000000000001', 1),
    -- Ministry → God of Small Things
    ('bk000002-0000-4000-a000-000000000001', 'bk000001-0000-4000-a000-000000000001', 1),
    -- 2 States → Half Girlfriend
    ('bk000003-0000-4000-a000-000000000001', 'bk000004-0000-4000-a000-000000000001', 1),
    -- Half Girlfriend → 2 States
    ('bk000004-0000-4000-a000-000000000001', 'bk000003-0000-4000-a000-000000000001', 1),
    -- DDIA → Clean Code
    ('bk000005-0000-4000-a000-000000000001', 'bk000006-0000-4000-a000-000000000001', 1),
    -- DDIA → System Design Interview
    ('bk000005-0000-4000-a000-000000000001', 'bk000015-0000-4000-a000-000000000001', 2),
    -- Clean Code → Pragmatic Programmer
    ('bk000006-0000-4000-a000-000000000001', 'bk000007-0000-4000-a000-000000000001', 1),
    -- Pragmatic → DDIA
    ('bk000007-0000-4000-a000-000000000001', 'bk000005-0000-4000-a000-000000000001', 1),
    -- ML Yearning → DDIA
    ('bk000008-0000-4000-a000-000000000001', 'bk000005-0000-4000-a000-000000000001', 1),
    -- Shiva #1 → Shiva #2
    ('bk000009-0000-4000-a000-000000000001', 'bk000010-0000-4000-a000-000000000001', 1),
    -- Shiva #2 → Shiva #1
    ('bk000010-0000-4000-a000-000000000001', 'bk000009-0000-4000-a000-000000000001', 1),
    -- Atomic Habits → Wise and Otherwise
    ('bk000012-0000-4000-a000-000000000001', 'bk000011-0000-4000-a000-000000000001', 1),
    -- Sapiens → Atomic Habits
    ('bk000014-0000-4000-a000-000000000001', 'bk000012-0000-4000-a000-000000000001', 1),
    -- System Design → DDIA
    ('bk000015-0000-4000-a000-000000000001', 'bk000005-0000-4000-a000-000000000001', 1);

-- ============================================================
-- SECTION 9 — Addresses
-- ============================================================

INSERT INTO addresses (id, user_id, recipient_name, line1, line2,
                       city, state, country, postal_code, phone,
                       is_default, is_deleted, version,
                       created_at, created_by, updated_at, updated_by)
VALUES
    -- Priya's home address (default)
    ('addr0001-0000-4000-a000-000000000001',
     'bbbbbbbb-0000-4000-b000-000000000001',
     'Priya Sharma', '14, Lotus Garden', 'Sector 21',
     'Bengaluru', 'Karnataka', 'IN', '560066', '+919876543210',
     TRUE, FALSE, 1,
     NOW() - INTERVAL '55 days',
     'bbbbbbbb-0000-4000-b000-000000000001',
     NOW() - INTERVAL '55 days',
     'bbbbbbbb-0000-4000-b000-000000000001'),

    -- Priya's office address
    ('addr0002-0000-4000-a000-000000000001',
     'bbbbbbbb-0000-4000-b000-000000000001',
     'Priya Sharma', '5th Floor, Prestige Tech Park', 'Marathahalli',
     'Bengaluru', 'Karnataka', 'IN', '560103', '+919876543210',
     FALSE, FALSE, 1,
     NOW() - INTERVAL '30 days',
     'bbbbbbbb-0000-4000-b000-000000000001',
     NOW() - INTERVAL '30 days',
     'bbbbbbbb-0000-4000-b000-000000000001'),

    -- Arjun's home address
    ('addr0003-0000-4000-a000-000000000001',
     'cccccccc-0000-4000-c000-000000000001',
     'Arjun Mehta', '7, Palm Residency', 'Andheri West',
     'Mumbai', 'Maharashtra', 'IN', '400058', '+919988776655',
     TRUE, FALSE, 1,
     NOW() - INTERVAL '40 days',
     'cccccccc-0000-4000-c000-000000000001',
     NOW() - INTERVAL '40 days',
     'cccccccc-0000-4000-c000-000000000001');

-- ============================================================
-- SECTION 10 — Orders
-- ============================================================

-- ORDER 1: Priya's past DELIVERED order (Order History + Buy Again)
INSERT INTO orders (id, order_number, user_id, status,
                    address_id, address_snapshot,
                    subtotal, shipping_fee, gift_points_discount, total_amount,
                    gift_points_redeemed, gift_points_earned,
                    payment_method, placed_at, confirmed_at, cancelled_at,
                    is_deleted, version,
                    created_at, created_by, updated_at, updated_by)
VALUES (
    'ord00001-0000-4000-a000-000000000001',
    'ORD-20260001',
    'bbbbbbbb-0000-4000-b000-000000000001',
    'DELIVERED',
    'addr0001-0000-4000-a000-000000000001',
    '{"recipient_name":"Priya Sharma","line1":"14, Lotus Garden","line2":"Sector 21","city":"Bengaluru","state":"Karnataka","country":"IN","postal_code":"560066","phone":"+919876543210"}',
    3098.00, 0.00, 0.00, 3098.00,
    0, 309,
    'UPI',
    NOW() - INTERVAL '45 days',
    NOW() - INTERVAL '45 days' + INTERVAL '5 minutes',
    NULL,
    FALSE, 1,
    NOW() - INTERVAL '45 days',
    'bbbbbbbb-0000-4000-b000-000000000001',
    NOW() - INTERVAL '38 days',
    'bbbbbbbb-0000-4000-b000-000000000001'
);

-- ORDER 1 items
INSERT INTO order_items (id, order_id, book_id, book_title_snapshot, quantity, unit_price, created_at)
VALUES
    ('oi000001-0000-4000-a000-000000000001',
     'ord00001-0000-4000-a000-000000000001',
     'bk000005-0000-4000-a000-000000000001',
     'Designing Data-Intensive Applications', 1, 2799.00,
     NOW() - INTERVAL '45 days'),
    ('oi000001-0000-4000-a000-000000000002',
     'ord00001-0000-4000-a000-000000000001',
     'bk000001-0000-4000-a000-000000000001',
     'The God of Small Things', 1, 299.00,
     NOW() - INTERVAL '45 days');

-- ORDER 1 status history
INSERT INTO order_status_history (id, order_id, status, changed_at, changed_by, note)
VALUES
    ('osh00001-0000-4000-a000-000000000001', 'ord00001-0000-4000-a000-000000000001',
     'PENDING_PAYMENT', NOW() - INTERVAL '45 days',
     'bbbbbbbb-0000-4000-b000-000000000001', NULL),
    ('osh00001-0000-4000-a000-000000000002', 'ord00001-0000-4000-a000-000000000001',
     'CONFIRMED', NOW() - INTERVAL '45 days' + INTERVAL '5 minutes',
     'aaaaaaaa-0000-4000-a000-000000000001', 'Payment confirmed via UPI'),
    ('osh00001-0000-4000-a000-000000000003', 'ord00001-0000-4000-a000-000000000001',
     'PROCESSING', NOW() - INTERVAL '44 days',
     'aaaaaaaa-0000-4000-a000-000000000001', NULL),
    ('osh00001-0000-4000-a000-000000000004', 'ord00001-0000-4000-a000-000000000001',
     'SHIPPED', NOW() - INTERVAL '42 days',
     'aaaaaaaa-0000-4000-a000-000000000001', 'Dispatched via Blue Dart'),
    ('osh00001-0000-4000-a000-000000000005', 'ord00001-0000-4000-a000-000000000001',
     'DELIVERED', NOW() - INTERVAL '38 days',
     'aaaaaaaa-0000-4000-a000-000000000001', 'Delivered successfully');

-- ORDER 1 payment
INSERT INTO payments (id, order_id, method, status, amount,
                      gateway_txn_id, masked_account,
                      initiated_at, confirmed_at, version,
                      created_at, created_by, updated_at, updated_by)
VALUES (
    'pay00001-0000-4000-a000-000000000001',
    'ord00001-0000-4000-a000-000000000001',
    'UPI', 'SUCCESS', 3098.00,
    'GW-TXN-2026-001-PRIYA-UPI', 'priya.sharma@ybl',
    NOW() - INTERVAL '45 days',
    NOW() - INTERVAL '45 days' + INTERVAL '2 minutes',
    1,
    NOW() - INTERVAL '45 days',
    'bbbbbbbb-0000-4000-b000-000000000001',
    NOW() - INTERVAL '45 days',
    'bbbbbbbb-0000-4000-b000-000000000001'
);

-- ---------------------------------------------------------------------------
-- ORDER 2: Priya's CONFIRMED order (Recommendations engine)
INSERT INTO orders (id, order_number, user_id, status,
                    address_id, address_snapshot,
                    subtotal, shipping_fee, gift_points_discount, total_amount,
                    gift_points_redeemed, gift_points_earned,
                    payment_method, placed_at, confirmed_at, cancelled_at,
                    is_deleted, version,
                    created_at, created_by, updated_at, updated_by)
VALUES (
    'ord00002-0000-4000-a000-000000000001',
    'ORD-20260002',
    'bbbbbbbb-0000-4000-b000-000000000001',
    'CONFIRMED',
    'addr0001-0000-4000-a000-000000000001',
    '{"recipient_name":"Priya Sharma","line1":"14, Lotus Garden","line2":"Sector 21","city":"Bengaluru","state":"Karnataka","country":"IN","postal_code":"560066","phone":"+919876543210"}',
    898.00, 0.00, 41.00, 857.00,
    410, 85,
    'CREDIT_CARD',
    NOW() - INTERVAL '10 days',
    NOW() - INTERVAL '10 days' + INTERVAL '3 minutes',
    NULL,
    FALSE, 1,
    NOW() - INTERVAL '10 days',
    'bbbbbbbb-0000-4000-b000-000000000001',
    NOW() - INTERVAL '10 days',
    'bbbbbbbb-0000-4000-b000-000000000001'
);

INSERT INTO order_items (id, order_id, book_id, book_title_snapshot, quantity, unit_price, created_at)
VALUES
    ('oi000002-0000-4000-a000-000000000001',
     'ord00002-0000-4000-a000-000000000001',
     'bk000009-0000-4000-a000-000000000001',
     'The Immortals of Meluha', 1, 275.00,
     NOW() - INTERVAL '10 days'),
    ('oi000002-0000-4000-a000-000000000002',
     'ord00002-0000-4000-a000-000000000001',
     'bk000012-0000-4000-a000-000000000001',
     'Atomic Habits', 1, 449.00,
     NOW() - INTERVAL '10 days'),
    ('oi000002-0000-4000-a000-000000000003',
     'ord00002-0000-4000-a000-000000000001',
     'bk000011-0000-4000-a000-000000000001',
     'Wise and Otherwise', 1, 229.00,
     NOW() - INTERVAL '10 days');

INSERT INTO order_status_history (id, order_id, status, changed_at, changed_by, note)
VALUES
    ('osh00002-0000-4000-a000-000000000001', 'ord00002-0000-4000-a000-000000000001',
     'PENDING_PAYMENT', NOW() - INTERVAL '10 days',
     'bbbbbbbb-0000-4000-b000-000000000001', NULL),
    ('osh00002-0000-4000-a000-000000000002', 'ord00002-0000-4000-a000-000000000001',
     'CONFIRMED', NOW() - INTERVAL '10 days' + INTERVAL '3 minutes',
     'aaaaaaaa-0000-4000-a000-000000000001', 'Credit card payment confirmed');

INSERT INTO payments (id, order_id, method, status, amount,
                      gateway_txn_id, masked_account,
                      initiated_at, confirmed_at, version,
                      created_at, created_by, updated_at, updated_by)
VALUES (
    'pay00002-0000-4000-a000-000000000001',
    'ord00002-0000-4000-a000-000000000001',
    'CREDIT_CARD', 'SUCCESS', 857.00,
    'GW-TXN-2026-002-PRIYA-CC', '****4321',
    NOW() - INTERVAL '10 days',
    NOW() - INTERVAL '10 days' + INTERVAL '2 minutes',
    1,
    NOW() - INTERVAL '10 days',
    'bbbbbbbb-0000-4000-b000-000000000001',
    NOW() - INTERVAL '10 days',
    'bbbbbbbb-0000-4000-b000-000000000001'
);

-- ---------------------------------------------------------------------------
-- ORDER 3: Priya's PENDING_PAYMENT order (payment flow testing)
INSERT INTO orders (id, order_number, user_id, status,
                    address_id, address_snapshot,
                    subtotal, shipping_fee, gift_points_discount, total_amount,
                    gift_points_redeemed, gift_points_earned,
                    payment_method, placed_at, confirmed_at, cancelled_at,
                    is_deleted, version,
                    created_at, created_by, updated_at, updated_by)
VALUES (
    'ord00003-0000-4000-a000-000000000001',
    'ORD-20260003',
    'bbbbbbbb-0000-4000-b000-000000000001',
    'PENDING_PAYMENT',
    'addr0002-0000-4000-a000-000000000001',
    '{"recipient_name":"Priya Sharma","line1":"5th Floor, Prestige Tech Park","line2":"Marathahalli","city":"Bengaluru","state":"Karnataka","country":"IN","postal_code":"560103","phone":"+919876543210"}',
    1999.00, 0.00, 0.00, 1999.00,
    0, 0,
    'DEBIT_CARD',
    NOW() - INTERVAL '1 hour',
    NULL, NULL,
    FALSE, 1,
    NOW() - INTERVAL '1 hour',
    'bbbbbbbb-0000-4000-b000-000000000001',
    NOW() - INTERVAL '1 hour',
    'bbbbbbbb-0000-4000-b000-000000000001'
);

INSERT INTO order_items (id, order_id, book_id, book_title_snapshot, quantity, unit_price, created_at)
VALUES
    ('oi000003-0000-4000-a000-000000000001',
     'ord00003-0000-4000-a000-000000000001',
     'bk000015-0000-4000-a000-000000000001',
     'System Design Interview', 1, 1999.00,
     NOW() - INTERVAL '1 hour');

INSERT INTO order_status_history (id, order_id, status, changed_at, changed_by, note)
VALUES
    ('osh00003-0000-4000-a000-000000000001', 'ord00003-0000-4000-a000-000000000001',
     'PENDING_PAYMENT', NOW() - INTERVAL '1 hour',
     'bbbbbbbb-0000-4000-b000-000000000001', NULL);

INSERT INTO payments (id, order_id, method, status, amount,
                      gateway_txn_id, masked_account,
                      initiated_at, confirmed_at, version,
                      created_at, created_by, updated_at, updated_by)
VALUES (
    'pay00003-0000-4000-a000-000000000001',
    'ord00003-0000-4000-a000-000000000001',
    'DEBIT_CARD', 'PENDING', 1999.00,
    NULL, NULL,
    NOW() - INTERVAL '1 hour',
    NULL, 1,
    NOW() - INTERVAL '1 hour',
    'bbbbbbbb-0000-4000-b000-000000000001',
    NOW() - INTERVAL '1 hour',
    'bbbbbbbb-0000-4000-b000-000000000001'
);

-- ---------------------------------------------------------------------------
-- ORDER 4: Arjun's DELIVERED order (cross-user co-purchase for recommendations)
INSERT INTO orders (id, order_number, user_id, status,
                    address_id, address_snapshot,
                    subtotal, shipping_fee, gift_points_discount, total_amount,
                    gift_points_redeemed, gift_points_earned,
                    payment_method, placed_at, confirmed_at, cancelled_at,
                    is_deleted, version,
                    created_at, created_by, updated_at, updated_by)
VALUES (
    'ord00004-0000-4000-a000-000000000001',
    'ORD-20260004',
    'cccccccc-0000-4000-c000-000000000001',
    'DELIVERED',
    'addr0003-0000-4000-a000-000000000001',
    '{"recipient_name":"Arjun Mehta","line1":"7, Palm Residency","line2":"Andheri West","city":"Mumbai","state":"Maharashtra","country":"IN","postal_code":"400058","phone":"+919988776655"}',
    3348.00, 0.00, 0.00, 3348.00,
    0, 334,
    'UPI',
    NOW() - INTERVAL '20 days',
    NOW() - INTERVAL '20 days' + INTERVAL '4 minutes',
    NULL,
    FALSE, 1,
    NOW() - INTERVAL '20 days',
    'cccccccc-0000-4000-c000-000000000001',
    NOW() - INTERVAL '13 days',
    'cccccccc-0000-4000-c000-000000000001'
);

INSERT INTO order_items (id, order_id, book_id, book_title_snapshot, quantity, unit_price, created_at)
VALUES
    -- Arjun also bought DDIA (same as Priya) + Clean Code → recommendation signal
    ('oi000004-0000-4000-a000-000000000001',
     'ord00004-0000-4000-a000-000000000001',
     'bk000005-0000-4000-a000-000000000001',
     'Designing Data-Intensive Applications', 1, 2799.00,
     NOW() - INTERVAL '20 days'),
    ('oi000004-0000-4000-a000-000000000002',
     'ord00004-0000-4000-a000-000000000001',
     'bk000006-0000-4000-a000-000000000001',
     'Clean Code', 1, 2399.00,
     NOW() - INTERVAL '20 days');

INSERT INTO order_status_history (id, order_id, status, changed_at, changed_by, note)
VALUES
    ('osh00004-0000-4000-a000-000000000001', 'ord00004-0000-4000-a000-000000000001',
     'PENDING_PAYMENT', NOW() - INTERVAL '20 days',
     'cccccccc-0000-4000-c000-000000000001', NULL),
    ('osh00004-0000-4000-a000-000000000002', 'ord00004-0000-4000-a000-000000000001',
     'CONFIRMED', NOW() - INTERVAL '20 days' + INTERVAL '4 minutes',
     'aaaaaaaa-0000-4000-a000-000000000001', NULL),
    ('osh00004-0000-4000-a000-000000000003', 'ord00004-0000-4000-a000-000000000001',
     'PROCESSING', NOW() - INTERVAL '19 days',
     'aaaaaaaa-0000-4000-a000-000000000001', NULL),
    ('osh00004-0000-4000-a000-000000000004', 'ord00004-0000-4000-a000-000000000001',
     'SHIPPED', NOW() - INTERVAL '17 days',
     'aaaaaaaa-0000-4000-a000-000000000001', NULL),
    ('osh00004-0000-4000-a000-000000000005', 'ord00004-0000-4000-a000-000000000001',
     'DELIVERED', NOW() - INTERVAL '13 days',
     'aaaaaaaa-0000-4000-a000-000000000001', NULL);

INSERT INTO payments (id, order_id, method, status, amount,
                      gateway_txn_id, masked_account,
                      initiated_at, confirmed_at, version,
                      created_at, created_by, updated_at, updated_by)
VALUES (
    'pay00004-0000-4000-a000-000000000001',
    'ord00004-0000-4000-a000-000000000001',
    'UPI', 'SUCCESS', 3348.00,
    'GW-TXN-2026-004-ARJUN-UPI', 'arjun.mehta@paytm',
    NOW() - INTERVAL '20 days',
    NOW() - INTERVAL '20 days' + INTERVAL '2 minutes',
    1,
    NOW() - INTERVAL '20 days',
    'cccccccc-0000-4000-c000-000000000001',
    NOW() - INTERVAL '20 days',
    'cccccccc-0000-4000-c000-000000000001'
);

-- ============================================================
-- SECTION 11 — Gift Point Ledger
-- ============================================================

-- ORDER 1 earn (309 points @ 1 pt per ₹10)
INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id, created_at, created_by)
VALUES (
    'gpl00001-0000-4000-a000-000000000001',
    'bbbbbbbb-0000-4000-b000-000000000001',
    309, 309, 'ORDER_EARN',
    'ord00001-0000-4000-a000-000000000001',
    NOW() - INTERVAL '38 days',
    'aaaaaaaa-0000-4000-a000-000000000001'
);

-- ORDER 2 redeem (410 points = ₹41 discount)
INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id, created_at, created_by)
VALUES (
    'gpl00002-0000-4000-a000-000000000001',
    'bbbbbbbb-0000-4000-b000-000000000001',
    -410, -101, 'ORDER_REDEEM',
    'ord00002-0000-4000-a000-000000000001',
    NOW() - INTERVAL '10 days',
    'bbbbbbbb-0000-4000-b000-000000000001'
);

-- ORDER 2 earn (85 points @ 1 pt per ₹10 of ₹857)
INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id, created_at, created_by)
VALUES (
    'gpl00003-0000-4000-a000-000000000001',
    'bbbbbbbb-0000-4000-b000-000000000001',
    85, -16, 'ORDER_EARN',
    'ord00002-0000-4000-a000-000000000001',
    NOW() - INTERVAL '10 days',
    'aaaaaaaa-0000-4000-a000-000000000001'
);

-- Admin adjustment to bring balance to 350
INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id, created_at, created_by)
VALUES (
    'gpl00004-0000-4000-a000-000000000001',
    'bbbbbbbb-0000-4000-b000-000000000001',
    366, 350, 'ADMIN_ADJUST',
    NULL,
    NOW() - INTERVAL '5 days',
    'aaaaaaaa-0000-4000-a000-000000000001'
);

-- Arjun's earn from ORDER 4
INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id, created_at, created_by)
VALUES (
    'gpl00005-0000-4000-a000-000000000001',
    'cccccccc-0000-4000-c000-000000000001',
    334, 334, 'ORDER_EARN',
    'ord00004-0000-4000-a000-000000000001',
    NOW() - INTERVAL '13 days',
    'aaaaaaaa-0000-4000-a000-000000000001'
);

-- Arjun's redeem adjustment (bring to 120 for demo)
INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id, created_at, created_by)
VALUES (
    'gpl00006-0000-4000-a000-000000000001',
    'cccccccc-0000-4000-c000-000000000001',
    -214, 120, 'ADMIN_ADJUST',
    NULL,
    NOW() - INTERVAL '10 days',
    'aaaaaaaa-0000-4000-a000-000000000001'
);

-- ============================================================
-- SECTION 12 — Active Cart (Priya — existing items)
-- ============================================================

INSERT INTO carts (id, user_id, status, version,
                   created_at, created_by, updated_at, updated_by)
VALUES (
    'cart0001-0000-4000-a000-000000000001',
    'bbbbbbbb-0000-4000-b000-000000000001',
    'ACTIVE', 1,
    NOW() - INTERVAL '2 days',
    'bbbbbbbb-0000-4000-b000-000000000001',
    NOW() - INTERVAL '2 hours',
    'bbbbbbbb-0000-4000-b000-000000000001'
);

INSERT INTO cart_items (id, cart_id, book_id, quantity, unit_price_snapshot, created_at, updated_at)
VALUES
    ('ci000001-0000-4000-a000-000000000001',
     'cart0001-0000-4000-a000-000000000001',
     'bk000006-0000-4000-a000-000000000001',
     1, 2399.00,
     NOW() - INTERVAL '2 days', NOW() - INTERVAL '2 days'),
    ('ci000001-0000-4000-a000-000000000002',
     'cart0001-0000-4000-a000-000000000001',
     'bk000014-0000-4000-a000-000000000001',
     1, 549.00,
     NOW() - INTERVAL '2 hours', NOW() - INTERVAL '2 hours');

-- ============================================================
-- SECTION 13 — Wishlist
-- ============================================================

INSERT INTO wishlists (id, user_id, name, is_deleted, version,
                       created_at, created_by, updated_at, updated_by)
VALUES (
    'wl000001-0000-4000-a000-000000000001',
    'bbbbbbbb-0000-4000-b000-000000000001',
    'My Wishlist', FALSE, 1,
    NOW() - INTERVAL '50 days',
    'bbbbbbbb-0000-4000-b000-000000000001',
    NOW() - INTERVAL '3 days',
    'bbbbbbbb-0000-4000-b000-000000000001'
);

INSERT INTO wishlist_items (id, wishlist_id, book_id, added_at)
VALUES
    ('wi000001-0000-4000-a000-000000000001',
     'wl000001-0000-4000-a000-000000000001',
     'bk000007-0000-4000-a000-000000000001',
     NOW() - INTERVAL '20 days'),
    ('wi000001-0000-4000-a000-000000000002',
     'wl000001-0000-4000-a000-000000000001',
     'bk000013-0000-4000-a000-000000000001',
     NOW() - INTERVAL '3 days');

-- ============================================================
-- SECTION 14 — Reviews (Priya reviews books from delivered ORDER 1)
-- ============================================================

INSERT INTO reviews (id, book_id, user_id, order_id,
                     rating, title, body, status,
                     moderated_at, moderated_by,
                     is_deleted, version,
                     created_at, created_by, updated_at, updated_by)
VALUES
    ('rev00001-0000-4000-a000-000000000001',
     'bk000005-0000-4000-a000-000000000001',
     'bbbbbbbb-0000-4000-b000-000000000001',
     'ord00001-0000-4000-a000-000000000001',
     5, 'The definitive reference for distributed systems',
     'Martin Kleppmann''s DDIA is hands-down the most comprehensive and well-explained resource on data systems. Every backend engineer should own this.',
     'APPROVED',
     NOW() - INTERVAL '35 days',
     'aaaaaaaa-0000-4000-a000-000000000001',
     FALSE, 1,
     NOW() - INTERVAL '36 days',
     'bbbbbbbb-0000-4000-b000-000000000001',
     NOW() - INTERVAL '35 days',
     'aaaaaaaa-0000-4000-a000-000000000001'),

    ('rev00002-0000-4000-a000-000000000001',
     'bk000001-0000-4000-a000-000000000001',
     'bbbbbbbb-0000-4000-b000-000000000001',
     'ord00001-0000-4000-a000-000000000001',
     5, 'A masterpiece of storytelling',
     'Arundhati Roy''s prose is lyrical and devastating. This book will stay with me for a long time.',
     'APPROVED',
     NOW() - INTERVAL '34 days',
     'aaaaaaaa-0000-4000-a000-000000000001',
     FALSE, 1,
     NOW() - INTERVAL '35 days',
     'bbbbbbbb-0000-4000-b000-000000000001',
     NOW() - INTERVAL '34 days',
     'aaaaaaaa-0000-4000-a000-000000000001');

-- ============================================================
-- SECTION 15 — Update book denormalised rating stats
-- ============================================================

-- Update avg_rating and review_count for DDIA (now has 1 approved review: 5 stars)
UPDATE books
SET avg_rating   = 5.00,
    review_count = 1,
    version      = version + 1,
    updated_at   = NOW() - INTERVAL '35 days'
WHERE id = 'bk000005-0000-4000-a000-000000000001';

-- Update avg_rating for God of Small Things (now 1 approved review: 5 stars)
UPDATE books
SET avg_rating   = 5.00,
    review_count = 1,
    version      = version + 1,
    updated_at   = NOW() - INTERVAL '34 days'
WHERE id = 'bk000001-0000-4000-a000-000000000001';

COMMIT;

-- =============================================================================
-- END OF SEED
-- =============================================================================
