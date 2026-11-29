/**
 * Idempotent seed script.
 * Run standalone: npm run seed
 * Also called from server startup in development.
 *
 * Demo credentials:
 *   Customer: customer@bookstore.com / Password123!
 *   Admin:    admin@bookstore.com    / Admin123!
 */

import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';

// ── IDs (stable so seed is idempotent — all valid UUID v4 format) ────────────
const ADMIN_ID     = 'a0000001-0000-4000-8000-000000000001';
const CUSTOMER_ID  = 'b0000001-0000-4000-8000-000000000001';
const CUSTOMER2_ID = 'c0000001-0000-4000-8000-000000000001';

// Categories
const CAT_FICTION    = 'd0000001-0000-4000-8000-000000000001';
const CAT_NONFICTION = 'd0000001-0000-4000-8000-000000000002';
const CAT_TECH       = 'd0000001-0000-4000-8000-000000000003';
const CAT_SELFHELP   = 'd0000001-0000-4000-8000-000000000004';
const CAT_CHILDREN   = 'd0000001-0000-4000-8000-000000000005';
const CAT_LIT_FIC    = 'd0000002-0000-4000-8000-000000000001';
const CAT_MYSTERY    = 'd0000002-0000-4000-8000-000000000002';
const CAT_PROG       = 'd0000002-0000-4000-8000-000000000003';
const CAT_DATASCI    = 'd0000002-0000-4000-8000-000000000004';
const CAT_HIST       = 'd0000002-0000-4000-8000-000000000005';

// Publishers
const PUB_PENGUIN    = 'e0000001-0000-4000-8000-000000000001';
const PUB_HARPER     = 'e0000001-0000-4000-8000-000000000002';
const PUB_OREILLY    = 'e0000001-0000-4000-8000-000000000003';
const PUB_WESTLAND   = 'e0000001-0000-4000-8000-000000000004';
const PUB_SCHOLASTIC = 'e0000001-0000-4000-8000-000000000005';

// Authors
const AUT_ROY    = 'f0000001-0000-4000-8000-000000000001';
const AUT_BHAGAT = 'f0000001-0000-4000-8000-000000000002';
const AUT_KLEPP  = 'f0000001-0000-4000-8000-000000000003';
const AUT_NG     = 'f0000001-0000-4000-8000-000000000004';
const AUT_AMISH  = 'f0000001-0000-4000-8000-000000000005';
const AUT_SUDHA  = 'f0000001-0000-4000-8000-000000000006';

// Books (valid UUIDs — hex digits only)
const BK = {
  b01: 'b0010001-0000-4000-8000-000000000001',
  b02: 'b0020001-0000-4000-8000-000000000001',
  b03: 'b0030001-0000-4000-8000-000000000001',
  b04: 'b0040001-0000-4000-8000-000000000001',
  b05: 'b0050001-0000-4000-8000-000000000001',
  b06: 'b0060001-0000-4000-8000-000000000001',
  b07: 'b0070001-0000-4000-8000-000000000001',
  b08: 'b0080001-0000-4000-8000-000000000001',
  b09: 'b0090001-0000-4000-8000-000000000001',
  b10: 'b0100001-0000-4000-8000-000000000001',
  b11: 'b0110001-0000-4000-8000-000000000001',
  b12: 'b0120001-0000-4000-8000-000000000001',
  b13: 'b0130001-0000-4000-8000-000000000001',
  b14: 'b0140001-0000-4000-8000-000000000001',
  b15: 'b0150001-0000-4000-8000-000000000001',
};

// Addresses
const ADDR1 = 'aa000001-0000-4000-8000-000000000001';
const ADDR2 = 'aa000002-0000-4000-8000-000000000001';

// Orders
const ORD1 = 'ab000001-0000-4000-8000-000000000001';
const ORD2 = 'ab000002-0000-4000-8000-000000000001';

export async function seed(db: DatabaseSync): Promise<void> {
  // Check if already seeded
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (existing.cnt > 0) {
    console.log('[seed] Database already seeded, skipping.');
    return;
  }

  console.log('[seed] Seeding database...');

  const customerHash = await bcrypt.hash('Password123!', 12);
  const adminHash    = await bcrypt.hash('Admin123!', 12);
  const customer2Hash = await bcrypt.hash('Password123!', 12);

  const now = new Date().toISOString();
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();

  // ── Users ────────────────────────────────────────────────────────────────
  const insertUser = db.prepare(`
    INSERT INTO users (id, email, password_hash, first_name, last_name, role, gift_points_balance, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertUser.run(ADMIN_ID,     'admin@bookstore.com',    adminHash,     'Store',  'Admin',  'ADMIN',    0,   now, now);
  insertUser.run(CUSTOMER_ID,  'customer@bookstore.com', customerHash,  'Priya',  'Sharma', 'CUSTOMER', 350, daysAgo(60), daysAgo(5));
  insertUser.run(CUSTOMER2_ID, 'arjun@bookstore.com',    customer2Hash, 'Arjun',  'Mehta',  'CUSTOMER', 120, daysAgo(45), daysAgo(10));

  // ── Categories ───────────────────────────────────────────────────────────
  const insertCat = db.prepare(`
    INSERT INTO categories (id, parent_id, name, slug, sort_order, created_at, updated_at, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  // Root
  insertCat.run(CAT_FICTION,    null,        'Fiction',           'fiction',         1, now, now, ADMIN_ID);
  insertCat.run(CAT_NONFICTION, null,        'Non-Fiction',       'non-fiction',     2, now, now, ADMIN_ID);
  insertCat.run(CAT_TECH,       null,        'Technology',        'technology',      3, now, now, ADMIN_ID);
  insertCat.run(CAT_SELFHELP,   null,        'Self-Help',         'self-help',       4, now, now, ADMIN_ID);
  insertCat.run(CAT_CHILDREN,   null,        'Children',          'children',        5, now, now, ADMIN_ID);
  // Children
  insertCat.run(CAT_LIT_FIC,  CAT_FICTION,    'Literary Fiction',  'literary-fiction',  1, now, now, ADMIN_ID);
  insertCat.run(CAT_MYSTERY,  CAT_FICTION,    'Mystery & Thriller','mystery-thriller',  2, now, now, ADMIN_ID);
  insertCat.run(CAT_PROG,     CAT_TECH,       'Programming',       'programming',       1, now, now, ADMIN_ID);
  insertCat.run(CAT_DATASCI,  CAT_TECH,       'Data Science & AI', 'data-science-ai',   2, now, now, ADMIN_ID);
  insertCat.run(CAT_HIST,     CAT_NONFICTION, 'History & Politics','history-politics',  1, now, now, ADMIN_ID);

  // ── Publishers ──────────────────────────────────────────────────────────
  const insertPub = db.prepare(`
    INSERT INTO publishers (id, name, slug, website, created_at, updated_at, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertPub.run(PUB_PENGUIN,    "Penguin Random House India", 'penguin-random-house-india', 'https://www.penguinrandomhouse.in', now, now, ADMIN_ID);
  insertPub.run(PUB_HARPER,     "HarperCollins India",        'harpercollins-india',         'https://www.harpercollins.co.in',   now, now, ADMIN_ID);
  insertPub.run(PUB_OREILLY,    "O'Reilly Media",             'oreilly-media',               'https://www.oreilly.com',           now, now, ADMIN_ID);
  insertPub.run(PUB_WESTLAND,   "Westland Books",             'westland-books',              'https://www.westlandbooks.in',      now, now, ADMIN_ID);
  insertPub.run(PUB_SCHOLASTIC, "Scholastic India",           'scholastic-india',            'https://www.scholastic.in',         now, now, ADMIN_ID);

  // ── Authors ──────────────────────────────────────────────────────────────
  const insertAut = db.prepare(`
    INSERT INTO authors (id, full_name, slug, bio, created_at, updated_at, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertAut.run(AUT_ROY,    'Arundhati Roy',   'arundhati-roy',   'Booker Prize-winning Indian author.',                     now, now, ADMIN_ID);
  insertAut.run(AUT_BHAGAT, 'Chetan Bhagat',   'chetan-bhagat',   "India's best-selling English-language novelist.",         now, now, ADMIN_ID);
  insertAut.run(AUT_KLEPP,  'Martin Kleppmann','martin-kleppmann','Author of DDIA; researcher at Cambridge.',                now, now, ADMIN_ID);
  insertAut.run(AUT_NG,     'Andrew Ng',       'andrew-ng',       'Co-founder of Coursera; pioneer of deep learning.',       now, now, ADMIN_ID);
  insertAut.run(AUT_AMISH,  'Amish Tripathi',  'amish-tripathi',  'Indian author of mythological fiction; Shiva Trilogy.',   now, now, ADMIN_ID);
  insertAut.run(AUT_SUDHA,  'Sudha Murty',     'sudha-murty',     'Indian author and philanthropist.',                       now, now, ADMIN_ID);

  // ── Books ────────────────────────────────────────────────────────────────
  const insertBook = db.prepare(`
    INSERT INTO books (
      id, isbn13, title, subtitle, description,
      publisher_id, primary_category_id,
      price, discount_price, cover_image_url,
      delivery_days_min, delivery_days_max,
      stock_quantity, avg_rating, review_count, best_seller_rank,
      is_active, is_deleted, version, created_at, updated_at, created_by
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,1,?,?,?)
  `);

  type BookRow = (string | number | null)[];
  const books: BookRow[] = [
    [BK.b01,'9780006550686','The God of Small Things',null,'A tale of forbidden love set in Kerala.',PUB_PENGUIN,CAT_LIT_FIC,399,299,'https://cdn.bookstore.in/covers/god-small-things.jpg',3,6,120,4.6,42,1,now,now,ADMIN_ID],
    [BK.b02,'9780241303993','The Ministry of Utmost Happiness',null,'A novel across modern India.',PUB_PENGUIN,CAT_LIT_FIC,499,349,'https://cdn.bookstore.in/covers/ministry-utmost-happiness.jpg',3,6,85,4.2,28,3,now,now,ADMIN_ID],
    [BK.b03,'9788129135728','2 States','The Story of My Marriage','Two young people from different parts of India.',PUB_HARPER,CAT_LIT_FIC,250,199,'https://cdn.bookstore.in/covers/2-states.jpg',2,5,200,4.1,65,2,now,now,ADMIN_ID],
    [BK.b04,'9788129136213','Half Girlfriend',null,"A Bihar boy's unlikely romance.",PUB_HARPER,CAT_LIT_FIC,250,null,'https://cdn.bookstore.in/covers/half-girlfriend.jpg',2,5,150,3.8,51,5,now,now,ADMIN_ID],
    [BK.b05,'9781449373320','Designing Data-Intensive Applications','The Big Ideas Behind Reliable, Scalable Systems','Industry standard reference for distributed systems.',PUB_OREILLY,CAT_PROG,3499,2799,'https://cdn.bookstore.in/covers/ddia.jpg',3,7,60,4.9,88,1,now,now,ADMIN_ID],
    [BK.b06,'9780132350884','Clean Code','A Handbook of Agile Software Craftsmanship',"Robert C. Martin's guide to maintainable code.",PUB_OREILLY,CAT_PROG,2999,2399,'https://cdn.bookstore.in/covers/clean-code.jpg',3,7,75,4.7,102,2,now,now,ADMIN_ID],
    [BK.b07,'9780135957059','The Pragmatic Programmer','Your Journey to Mastery','Essential tips for every software developer.',PUB_OREILLY,CAT_PROG,3199,null,'https://cdn.bookstore.in/covers/pragmatic-programmer.jpg',3,7,50,4.8,77,3,now,now,ADMIN_ID],
    [BK.b08,'9780999579701','Machine Learning Yearning','Technical Strategy for AI Engineers','Andrew Ng strategic guide to ML projects.',PUB_OREILLY,CAT_DATASCI,1499,1199,'https://cdn.bookstore.in/covers/ml-yearning.jpg',3,7,90,4.5,56,4,now,now,ADMIN_ID],
    [BK.b09,'9789380658742','The Immortals of Meluha','Shiva Trilogy Book 1',"Lord Shiva's story reimagined as an epic.",PUB_WESTLAND,CAT_LIT_FIC,350,275,'https://cdn.bookstore.in/covers/immortals-meluha.jpg',2,5,180,4.4,73,4,now,now,ADMIN_ID],
    [BK.b10,'9789380658773','The Secret of the Nagas','Shiva Trilogy Book 2','Shiva pursues the Nagas.',PUB_WESTLAND,CAT_LIT_FIC,350,275,'https://cdn.bookstore.in/covers/secret-nagas.jpg',2,5,160,4.3,61,6,now,now,ADMIN_ID],
    [BK.b11,'9780143419341','Wise and Otherwise','A Salute to Life',"Sudha Murty's real-life tales from rural India.",PUB_PENGUIN,CAT_SELFHELP,299,229,'https://cdn.bookstore.in/covers/wise-otherwise.jpg',2,5,220,4.5,90,2,now,now,ADMIN_ID],
    [BK.b12,'9780735211292','Atomic Habits','An Easy Way to Build Good Habits','James Clear system for tiny changes.',PUB_HARPER,CAT_SELFHELP,599,449,'https://cdn.bookstore.in/covers/atomic-habits.jpg',3,6,300,4.8,215,1,now,now,ADMIN_ID],
    [BK.b13,'9789352754137',"Harry Potter and the Sorcerer's Stone",null,'The magical journey begins at Hogwarts.',PUB_SCHOLASTIC,CAT_CHILDREN,499,399,'https://cdn.bookstore.in/covers/hp-sorcerers-stone.jpg',2,5,400,4.9,320,1,now,now,ADMIN_ID],
    [BK.b14,'9780062316097','Sapiens','A Brief History of Humankind','How Homo sapiens came to dominate.',PUB_HARPER,CAT_HIST,699,549,'https://cdn.bookstore.in/covers/sapiens.jpg',3,7,140,4.7,185,2,now,now,ADMIN_ID],
    [BK.b15,'9798664653403','System Design Interview','An Insider Guide Volume 2','Deep dives into real-world system design.',PUB_OREILLY,CAT_PROG,2499,1999,'https://cdn.bookstore.in/covers/system-design-interview.jpg',3,7,70,4.6,68,5,now,now,ADMIN_ID],
  ];
  for (const args of books) insertBook.run(...(args as Parameters<typeof insertBook.run>));

  // ── Book Authors ─────────────────────────────────────────────────────────
  const insertBA = db.prepare('INSERT INTO book_authors (book_id, author_id, author_order) VALUES (?,?,?)');
  const bookAuthors: [string, string, number][] = [
    [BK.b01,AUT_ROY,1],[BK.b02,AUT_ROY,1],
    [BK.b03,AUT_BHAGAT,1],[BK.b04,AUT_BHAGAT,1],
    [BK.b05,AUT_KLEPP,1],[BK.b06,AUT_KLEPP,1],[BK.b07,AUT_KLEPP,1],[BK.b15,AUT_KLEPP,1],
    [BK.b08,AUT_NG,1],[BK.b14,AUT_NG,1],
    [BK.b09,AUT_AMISH,1],[BK.b10,AUT_AMISH,1],
    [BK.b11,AUT_SUDHA,1],[BK.b12,AUT_SUDHA,1],[BK.b13,AUT_SUDHA,1],
  ];
  for (const [bid,aid,ord] of bookAuthors) insertBA.run(bid,aid,ord);

  // ── Related Books ────────────────────────────────────────────────────────
  const insertRel = db.prepare('INSERT INTO book_related (book_id, related_book_id, sort_order) VALUES (?,?,?)');
  const rels: [string,string,number][] = [
    [BK.b01,BK.b02,1],[BK.b02,BK.b01,1],
    [BK.b03,BK.b04,1],[BK.b04,BK.b03,1],
    [BK.b05,BK.b06,1],[BK.b05,BK.b15,2],
    [BK.b06,BK.b07,1],[BK.b07,BK.b05,1],
    [BK.b08,BK.b05,1],
    [BK.b09,BK.b10,1],[BK.b10,BK.b09,1],
    [BK.b12,BK.b11,1],[BK.b14,BK.b12,1],
    [BK.b15,BK.b05,1],
  ];
  for (const [a,b,s] of rels) insertRel.run(a,b,s);

  // ── Addresses ────────────────────────────────────────────────────────────
  const insertAddr = db.prepare(`
    INSERT INTO addresses (id, user_id, recipient_name, line1, line2, city, state, country, postal_code, phone, is_default, created_at, updated_at, created_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  insertAddr.run(ADDR1,CUSTOMER_ID,'Priya Sharma','14, Lotus Garden','Sector 21','Bengaluru','Karnataka','IN','560066','+919876543210',1,daysAgo(55),daysAgo(55),CUSTOMER_ID);
  insertAddr.run(ADDR2,CUSTOMER_ID,'Priya Sharma','5th Floor, Prestige Tech Park','Marathahalli','Bengaluru','Karnataka','IN','560103','+919876543210',0,daysAgo(30),daysAgo(30),CUSTOMER_ID);

  // ── Orders ───────────────────────────────────────────────────────────────
  const addrSnapshot1 = JSON.stringify({recipientName:'Priya Sharma',line1:'14, Lotus Garden',line2:'Sector 21',city:'Bengaluru',state:'Karnataka',country:'IN',postalCode:'560066',phone:'+919876543210'});

  const insertOrder = db.prepare(`
    INSERT INTO orders (id, order_number, user_id, status, address_id, address_snapshot, subtotal, shipping_fee, gift_points_discount, total_amount, gift_points_redeemed, gift_points_earned, payment_method, placed_at, confirmed_at, created_at, updated_at, created_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  // Order 1 — DELIVERED
  insertOrder.run(ORD1,'ORD-20260001',CUSTOMER_ID,'DELIVERED',ADDR1,addrSnapshot1,3098,0,0,3098,0,309,'UPI',daysAgo(45),daysAgo(45),daysAgo(45),daysAgo(38),CUSTOMER_ID);

  const insertOI = db.prepare(`
    INSERT INTO order_items (id, order_id, book_id, book_title_snapshot, quantity, unit_price, created_at)
    VALUES (?,?,?,?,?,?,?)
  `);
  insertOI.run(randomUUID(),ORD1,BK.b05,'Designing Data-Intensive Applications',1,2799,daysAgo(45));
  insertOI.run(randomUUID(),ORD1,BK.b01,'The God of Small Things',1,299,daysAgo(45));

  const insertOSH = db.prepare(`
    INSERT INTO order_status_history (id, order_id, status, changed_at, changed_by, note)
    VALUES (?,?,?,?,?,?)
  `);
  insertOSH.run(randomUUID(),ORD1,'PENDING_PAYMENT',daysAgo(45),CUSTOMER_ID,null);
  insertOSH.run(randomUUID(),ORD1,'CONFIRMED',daysAgo(45),ADMIN_ID,'UPI payment confirmed');
  insertOSH.run(randomUUID(),ORD1,'PROCESSING',daysAgo(44),ADMIN_ID,null);
  insertOSH.run(randomUUID(),ORD1,'SHIPPED',daysAgo(42),ADMIN_ID,'Dispatched via Blue Dart');
  insertOSH.run(randomUUID(),ORD1,'DELIVERED',daysAgo(38),ADMIN_ID,'Delivered successfully');

  const insertPay = db.prepare(`
    INSERT INTO payments (id, order_id, method, status, amount, gateway_txn_id, masked_account, initiated_at, confirmed_at, created_at, updated_at, created_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  insertPay.run(randomUUID(),ORD1,'UPI','SUCCESS',3098,'GW-TXN-2026-001-UPI','customer@ybl',daysAgo(45),daysAgo(45),daysAgo(45),daysAgo(45),CUSTOMER_ID);

  // Order 2 — CONFIRMED
  const ORD2_PLACED = daysAgo(10);
  // 200 points redeemed = ₹20 discount; subtotal 953, shipping 0, discount 20, total 933, earned 93
  insertOrder.run(ORD2,'ORD-20260002',CUSTOMER_ID,'CONFIRMED',ADDR1,addrSnapshot1,953,0,20,933,200,93,'CREDIT_CARD',ORD2_PLACED,ORD2_PLACED,ORD2_PLACED,ORD2_PLACED,CUSTOMER_ID);
  insertOI.run(randomUUID(),ORD2,BK.b09,'The Immortals of Meluha',1,275,ORD2_PLACED);
  insertOI.run(randomUUID(),ORD2,BK.b12,'Atomic Habits',1,449,ORD2_PLACED);
  insertOI.run(randomUUID(),ORD2,BK.b11,'Wise and Otherwise',1,229,ORD2_PLACED);
  insertOSH.run(randomUUID(),ORD2,'PENDING_PAYMENT',ORD2_PLACED,CUSTOMER_ID,null);
  insertOSH.run(randomUUID(),ORD2,'CONFIRMED',ORD2_PLACED,ADMIN_ID,'Credit card payment confirmed');
  insertPay.run(randomUUID(),ORD2,'CREDIT_CARD','SUCCESS',857,'GW-TXN-2026-002-CC','****4321',ORD2_PLACED,ORD2_PLACED,ORD2_PLACED,ORD2_PLACED,CUSTOMER_ID);

  // ── Gift Point Ledger ────────────────────────────────────────────────────
  const insertGPL = db.prepare(`
    INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id, created_at, created_by)
    VALUES (?,?,?,?,?,?,?,?)
  `);
  insertGPL.run(randomUUID(),CUSTOMER_ID,309,309,'ORDER_EARN',ORD1,daysAgo(38),ADMIN_ID);
  // Redeem 200 points (₹20 discount) on Order 2 — balance goes 309 → 109
  insertGPL.run(randomUUID(),CUSTOMER_ID,-200,109,'ORDER_REDEEM',ORD2,daysAgo(10),CUSTOMER_ID);
  // Earn 85 points from Order 2 — balance 109 → 194
  insertGPL.run(randomUUID(),CUSTOMER_ID,85,194,'ORDER_EARN',ORD2,daysAgo(10),ADMIN_ID);
  // Admin adjustment to bring balance to 350 — delta 156
  insertGPL.run(randomUUID(),CUSTOMER_ID,156,350,'ADMIN_ADJUST',null,daysAgo(5),ADMIN_ID);

  // ── Active Cart ──────────────────────────────────────────────────────────
  const CART_ID = randomUUID();
  db.prepare(`INSERT INTO carts (id, user_id, status, created_at, updated_at, created_by) VALUES (?,?,?,?,?,?)`).run(CART_ID,CUSTOMER_ID,'ACTIVE',daysAgo(2),daysAgo(2),CUSTOMER_ID);
  const insertCI = db.prepare(`INSERT INTO cart_items (id, cart_id, book_id, quantity, unit_price_snapshot, created_at, updated_at) VALUES (?,?,?,?,?,?,?)`);
  insertCI.run(randomUUID(),CART_ID,BK.b06,1,2399,daysAgo(2),daysAgo(2));
  insertCI.run(randomUUID(),CART_ID,BK.b14,1,549,daysAgo(0.1),daysAgo(0.1));

  // ── Wishlist ─────────────────────────────────────────────────────────────
  const WL_ID = randomUUID();
  db.prepare(`INSERT INTO wishlists (id, user_id, name, created_at, updated_at, created_by) VALUES (?,?,?,?,?,?)`).run(WL_ID,CUSTOMER_ID,'My Wishlist',daysAgo(50),daysAgo(3),CUSTOMER_ID);
  const insertWI = db.prepare(`INSERT INTO wishlist_items (id, wishlist_id, book_id, added_at) VALUES (?,?,?,?)`);
  insertWI.run(randomUUID(),WL_ID,BK.b07,daysAgo(20));
  insertWI.run(randomUUID(),WL_ID,BK.b13,daysAgo(3));

  // ── Reviews ──────────────────────────────────────────────────────────────
  const insertRev = db.prepare(`
    INSERT INTO reviews (id, book_id, user_id, order_id, rating, title, body, status, moderated_at, moderated_by, created_at, updated_at, created_by)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  insertRev.run(randomUUID(),BK.b05,CUSTOMER_ID,ORD1,5,'Definitive reference','DDIA is hands-down the best resource on data systems.','APPROVED',daysAgo(35),ADMIN_ID,daysAgo(36),daysAgo(35),CUSTOMER_ID);
  insertRev.run(randomUUID(),BK.b01,CUSTOMER_ID,ORD1,5,'A masterpiece','Arundhati Roy prose is lyrical and devastating.','APPROVED',daysAgo(34),ADMIN_ID,daysAgo(35),daysAgo(34),CUSTOMER_ID);

  // Update denormalised rating counters
  db.prepare(`UPDATE books SET avg_rating=5.0, review_count=1 WHERE id=?`).run(BK.b05);
  db.prepare(`UPDATE books SET avg_rating=5.0, review_count=1 WHERE id=?`).run(BK.b01);

  console.log('[seed] Done. Demo users:');
  console.log('  Customer: customer@bookstore.com / Password123!');
  console.log('  Admin:    admin@bookstore.com    / Admin123!');
}

// Allow running directly: npm run seed
if (require.main === module) {
  (async () => {
    const { getDatabase } = await import('./database.js');
    const { createSchema } = await import('./schema.js');
    const db = getDatabase();
    createSchema(db);
    await seed(db);
    db.close();
  })();
}
