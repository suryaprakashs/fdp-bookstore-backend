/**
 * Integration test suite — covers all 12 customer journeys.
 *
 * Uses an in-memory SQLite database (node:sqlite) + supertest.
 * Each describe block is self-contained; shared state (tokens, IDs)
 * is captured at the top of each block from prior step responses.
 *
 * Run: npm test
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../app.js';
import { createSchema } from '../db/schema.js';
import { seed } from '../db/seed.js';
import type { Application } from 'express';

// ── Test database + app setup ─────────────────────────────────────────────────
let app: Application;
let db: DatabaseSync;

beforeAll(async () => {
  db = new DatabaseSync(':memory:');
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  createSchema(db);
  await seed(db);
  app = createApp(db);
});

afterAll(() => {
  db.close();
});

// ── Shared state populated during tests ──────────────────────────────────────
let customerToken = '';
let adminToken = '';
let customerId = '';
let newAddressId = '';
let orderId = '';
let orderNumber = '';
let paymentId = '';

// ─────────────────────────────────────────────────────────────────────────────
// JOURNEY 1: Guest browsing (unauthenticated read-only access)
// ─────────────────────────────────────────────────────────────────────────────
describe('Journey 1 — Guest Browsing', () => {
  it('GET /health returns 200 with status ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.checks.database).toBe('ok');
  });

  it('GET /api/v1/categories returns 10 seeded categories', async () => {
    const res = await request(app).get('/api/v1/categories');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(10);
  });

  it('GET /api/v1/books returns paginated list (total=15)', async () => {
    const res = await request(app).get('/api/v1/books?limit=10');
    expect(res.status).toBe(200);
    expect(res.body.meta.total).toBe(15);
    expect(res.body.data.length).toBeLessThanOrEqual(10);
  });

  it('GET /api/v1/publishers returns 5 seeded publishers', async () => {
    const res = await request(app).get('/api/v1/publishers');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
  });

  it('GET /api/v1/authors returns 6 seeded authors', async () => {
    const res = await request(app).get('/api/v1/authors');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(6);
  });

  it('Protected routes return 401 without token', async () => {
    const res = await request(app).get('/api/v1/cart');
    expect(res.status).toBe(401);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOURNEY 2: User Registration & JWT Authentication
// ─────────────────────────────────────────────────────────────────────────────
describe('Journey 2 — Registration & Authentication', () => {
  it('POST /api/v1/auth/register creates a new CUSTOMER account', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'test.user@bookstore.com',
      password: 'Test1234!',
      firstName: 'Test',
      lastName: 'User',
    });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('CUSTOMER');
    expect(res.body.user.email).toBe('test.user@bookstore.com');
    expect(res.body.accessToken).toBeTruthy();
  });

  it('POST /api/v1/auth/register rejects duplicate email with 409', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: 'test.user@bookstore.com',
      password: 'Test1234!',
      firstName: 'Test',
      lastName: 'User',
    });
    expect(res.status).toBe(409);
  });

  it('POST /api/v1/auth/login succeeds for customer and returns JWT', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'customer@bookstore.com',
      password: 'Password123!',
    });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user.role).toBe('CUSTOMER');
    expect(res.body.user.giftPointsBalance).toBeGreaterThanOrEqual(0);
    customerToken = res.body.accessToken;
    customerId = res.body.user.id;
  });

  it('POST /api/v1/auth/login succeeds for admin', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@bookstore.com',
      password: 'Admin123!',
    });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('ADMIN');
    adminToken = res.body.accessToken;
  });

  it('POST /api/v1/auth/login rejects wrong password with 401', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'customer@bookstore.com',
      password: 'WrongPass!',
    });
    expect(res.status).toBe(401);
  });

  it('GET /api/v1/auth/me returns current user profile', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(customerId);
    expect(res.body.email).toBe('customer@bookstore.com');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOURNEY 3 & 4: Catalogue by Category, Search, Filter, Sort, Pagination
// ─────────────────────────────────────────────────────────────────────────────
describe('Journey 3 & 4 — Catalogue, Search, Filter, Sort, Pagination', () => {
  it('GET /api/v1/books?categoryId= filters by category', async () => {
    // Programming category
    const progCatId = 'd0000002-0000-4000-8000-000000000003';
    const res = await request(app).get(`/api/v1/books?categoryId=${progCatId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.every((b: { primaryCategory: { id: string } }) => b.primaryCategory.id === progCatId)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(3);
  });

  it('GET /api/v1/books?authorId= filters by author', async () => {
    const aruthdatiId = 'f0000001-0000-4000-8000-000000000001';
    const res = await request(app).get(`/api/v1/books?authorId=${aruthdatiId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('GET /api/v1/books?publisherId= filters by publisher', async () => {
    const oreillyId = 'e0000001-0000-4000-8000-000000000003';
    const res = await request(app).get(`/api/v1/books?publisherId=${oreillyId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(3);
  });

  it('GET /api/v1/books?q= full-text search', async () => {
    const res = await request(app).get('/api/v1/books?q=atomic');
    expect(res.status).toBe(200);
    expect(res.body.data[0].title).toMatch(/Atomic/i);
  });

  it('GET /api/v1/books?minPrice=&maxPrice= price range filter', async () => {
    const res = await request(app).get('/api/v1/books?minPrice=200&maxPrice=500');
    expect(res.status).toBe(200);
    expect(res.body.data.every((b: { price: number }) => b.price >= 200 && b.price <= 500)).toBe(true);
  });

  it('GET /api/v1/books?sortBy=price&sortOrder=asc sorts ascending', async () => {
    const res = await request(app).get('/api/v1/books?sortBy=price&sortOrder=asc&limit=15');
    expect(res.status).toBe(200);
    const prices = res.body.data.map((b: { price: number }) => b.price);
    expect(prices[0]).toBeLessThanOrEqual(prices[prices.length - 1]);
  });

  it('GET /api/v1/books?page=2&limit=5 returns second page', async () => {
    const res = await request(app).get('/api/v1/books?page=2&limit=5');
    expect(res.status).toBe(200);
    expect(res.body.meta.page).toBe(2);
    expect(res.body.data.length).toBeLessThanOrEqual(5);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOURNEY 5 & 6: Book Detail & Related Products
// ─────────────────────────────────────────────────────────────────────────────
describe('Journey 5 & 6 — Book Detail & Related Products', () => {
  const ddiaId = 'b0050001-0000-4000-8000-000000000001';

  it('GET /api/v1/books/:id returns full detail with delivery dates', async () => {
    const res = await request(app).get(`/api/v1/books/${ddiaId}`);
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Designing Data-Intensive Applications');
    expect(res.body.deliveryDaysMin).toBe(3);
    expect(res.body.deliveryDaysMax).toBe(7);
    expect(res.body.deliveryEarliestDate).toBeTruthy();
    expect(res.body.deliveryLatestDate).toBeTruthy();
  });

  it('GET /api/v1/books/:id returns author info', async () => {
    const res = await request(app).get(`/api/v1/books/${ddiaId}`);
    expect(res.body.authors).toHaveLength(1);
    expect(res.body.authors[0].fullName).toBe('Martin Kleppmann');
  });

  it('GET /api/v1/books/:id/related returns related books', async () => {
    const res = await request(app).get(`/api/v1/books/${ddiaId}/related`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('GET /api/v1/books/non-existent-id returns 404', async () => {
    const res = await request(app).get('/api/v1/books/00000000-0000-4000-8000-000000000099');
    expect(res.status).toBe(404);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOURNEY 7: Cart (Add / Update / Remove)
// ─────────────────────────────────────────────────────────────────────────────
describe('Journey 7 — Shopping Cart', () => {
  it('GET /api/v1/cart returns empty-or-existing cart for authenticated user', async () => {
    const res = await request(app)
      .get('/api/v1/cart')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('items');
    expect(res.body).toHaveProperty('subtotal');
    // Clear it for clean state
    await request(app)
      .delete('/api/v1/cart')
      .set('Authorization', `Bearer ${customerToken}`);
  });

  it('POST /api/v1/cart/items adds a book to the cart', async () => {
    const res = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ bookId: 'b0050001-0000-4000-8000-000000000001', quantity: 1 });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.subtotal).toBe(2799);
    expect(res.body.shippingFee).toBe(0); // subtotal >= 499 → free shipping
  });

  it('POST /api/v1/cart/items adds second book and updates subtotal', async () => {
    const res = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ bookId: 'b0120001-0000-4000-8000-000000000001', quantity: 1 });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.subtotal).toBeGreaterThan(2799);
  });

  it('POST /api/v1/cart/items on existing book increments quantity', async () => {
    const res = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ bookId: 'b0120001-0000-4000-8000-000000000001', quantity: 1 });
    expect(res.status).toBe(200);
    const atomicItem = res.body.items.find((i: { book: { id: string } }) => i.book.id === 'b0120001-0000-4000-8000-000000000001');
    expect(atomicItem.quantity).toBe(2);
  });

  it('PATCH /api/v1/cart/items/:bookId updates quantity', async () => {
    const res = await request(app)
      .patch('/api/v1/cart/items/b0120001-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ quantity: 1 });
    expect(res.status).toBe(200);
    const item = res.body.items.find((i: { book: { id: string } }) => i.book.id === 'b0120001-0000-4000-8000-000000000001');
    expect(item.quantity).toBe(1);
  });

  it('DELETE /api/v1/cart/items/:bookId removes an item', async () => {
    const res = await request(app)
      .delete('/api/v1/cart/items/b0120001-0000-4000-8000-000000000001')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
  });

  it('POST /api/v1/cart/items rejects non-existent bookId with 404', async () => {
    const res = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ bookId: '00000000-0000-4000-8000-000000000099', quantity: 1 });
    expect(res.status).toBe(404);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOURNEY 9: Manage Delivery Addresses
// ─────────────────────────────────────────────────────────────────────────────
describe('Journey 9 — Delivery Addresses', () => {
  it('GET /api/v1/addresses returns seeded addresses', async () => {
    const res = await request(app)
      .get('/api/v1/addresses')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('POST /api/v1/addresses creates a new address', async () => {
    const res = await request(app)
      .post('/api/v1/addresses')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        recipientName: 'Priya Sharma',
        line1: '301, Palm Springs',
        city: 'Mumbai',
        state: 'Maharashtra',
        country: 'IN',
        postalCode: '400001',
        phone: '+919876543210',
      });
    expect(res.status).toBe(201);
    expect(res.body.city).toBe('Mumbai');
    newAddressId = res.body.id;
  });

  it('PATCH /api/v1/addresses/:id updates address fields', async () => {
    const res = await request(app)
      .patch(`/api/v1/addresses/${newAddressId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ city: 'Pune' });
    expect(res.status).toBe(200);
    expect(res.body.city).toBe('Pune');
  });

  it('DELETE /api/v1/addresses/:id soft-deletes address', async () => {
    const res = await request(app)
      .delete(`/api/v1/addresses/${newAddressId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(204);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOURNEY 10: Gift Points
// ─────────────────────────────────────────────────────────────────────────────
describe('Journey 10 — Gift Points', () => {
  it('GET /api/v1/gift-points returns current balance', async () => {
    const res = await request(app)
      .get('/api/v1/gift-points')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.balance).toBeGreaterThanOrEqual(0);
    expect(res.body).toHaveProperty('equivalentDiscount');
  });

  it('GET /api/v1/gift-points/ledger returns transaction history', async () => {
    const res = await request(app)
      .get('/api/v1/gift-points/ledger')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toHaveProperty('total');
  });

  it('GET /api/v1/gift-points/preview returns max redeemable with cart', async () => {
    const res = await request(app)
      .get('/api/v1/gift-points/preview')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('pointsAvailable');
    expect(res.body).toHaveProperty('maxRedeemablePoints');
    expect(res.body).toHaveProperty('maxDiscount');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOURNEY 11 & 12: Order Placement + Payment + Confirmation + Cancel
// ─────────────────────────────────────────────────────────────────────────────
describe('Journey 11 & 12 — Order, Payment & Cancellation', () => {
  const addressId = 'aa000001-0000-4000-8000-000000000001'; // seeded default address

  beforeAll(async () => {
    // Ensure cart has exactly 1 DDIA
    await request(app)
      .delete('/api/v1/cart')
      .set('Authorization', `Bearer ${customerToken}`);
    await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ bookId: 'b0050001-0000-4000-8000-000000000001', quantity: 1 });
  });

  it('POST /api/v1/orders places an order from cart', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ addressId, giftPointsToRedeem: 50, paymentMethod: 'CREDIT_CARD' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING_PAYMENT');
    expect(res.body.paymentMethod).toBe('CREDIT_CARD');
    expect(res.body.giftPointsDiscount).toBe(5); // 50 pts × ₹0.10
    expect(res.body.items).toHaveLength(1);
    orderId = res.body.id;
    orderNumber = res.body.orderNumber;
  });

  it('GET /api/v1/orders/:id returns the placed order', async () => {
    const res = await request(app)
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.orderNumber).toBe(orderNumber);
    expect(res.body.status).toBe('PENDING_PAYMENT');
  });

  it('POST /api/v1/payments/orders/:orderId/initiate creates a PENDING payment', async () => {
    const res = await request(app)
      .post(`/api/v1/payments/orders/${orderId}/initiate`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ method: 'CREDIT_CARD' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING');
    expect(res.body.orderId).toBe(orderId);
    expect(res.body.clientToken).toBeTruthy();
    paymentId = res.body.paymentId;
  });

  it('POST /api/v1/payments/orders/:orderId/initiate rejects duplicate initiation', async () => {
    const res = await request(app)
      .post(`/api/v1/payments/orders/${orderId}/initiate`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ method: 'CREDIT_CARD' });
    expect(res.status).toBe(409);
  });

  it('POST /api/v1/payments/callback (SUCCESS) confirms order and awards points', async () => {
    const res = await request(app)
      .post('/api/v1/payments/callback')
      .send({ gatewayTxnId: paymentId, status: 'SUCCESS', maskedAccount: '****1234' });
    expect(res.status).toBe(200);
    expect(res.body.received).toBe(true);
  });

  it('Order status is CONFIRMED after successful payment callback', async () => {
    const res = await request(app)
      .get(`/api/v1/orders/${orderId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CONFIRMED');
    expect(res.body.confirmedAt).toBeTruthy();
    expect(res.body.giftPointsEarned).toBeGreaterThan(0);
    expect(res.body.canCancel).toBe(true); // within 48h
  });

  it('GET /api/v1/payments/orders/:orderId/status returns SUCCESS', async () => {
    const res = await request(app)
      .get(`/api/v1/payments/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('SUCCESS');
    expect(res.body.maskedAccount).toBe('****1234');
  });

  it('POST /api/v1/orders/:id/cancel cancels the order within 48 h', async () => {
    const res = await request(app)
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Changed my mind' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CANCELLED');
  });

  it('Cancelled order cannot be cancelled again', async () => {
    const res = await request(app)
      .post(`/api/v1/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Again' });
    expect(res.status).toBe(422);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// JOURNEY 8: Order History, Buy Again & Recommendations
// ─────────────────────────────────────────────────────────────────────────────
describe('Journey 8 — Order History & Recommendations', () => {
  it('GET /api/v1/orders returns paginated order history', async () => {
    const res = await request(app)
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2); // at least 2 seeded orders
    expect(res.body.meta.total).toBeGreaterThanOrEqual(2);
    // Each order should have itemCount
    expect(res.body.data[0]).toHaveProperty('itemCount');
  });

  it('GET /api/v1/recommendations returns personalised book recommendations', async () => {
    const res = await request(app)
      .get('/api/v1/recommendations')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// WISHLIST
// ─────────────────────────────────────────────────────────────────────────────
describe('Wishlist', () => {
  let wishlistItemId = '';

  it('GET /api/v1/wishlist returns the customer wishlist', async () => {
    const res = await request(app)
      .get('/api/v1/wishlist')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('id');
    expect(Array.isArray(res.body.items)).toBe(true);
  });

  it('POST /api/v1/wishlist/items adds a book', async () => {
    const res = await request(app)
      .post('/api/v1/wishlist/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ bookId: 'b0150001-0000-4000-8000-000000000001' }); // System Design Interview
    expect(res.status).toBe(201);
    expect(res.body.book.id).toBe('b0150001-0000-4000-8000-000000000001');
    wishlistItemId = res.body.id;
  });

  it('DELETE /api/v1/wishlist/items/:itemId removes an item', async () => {
    const res = await request(app)
      .delete(`/api/v1/wishlist/items/${wishlistItemId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(res.status).toBe(204);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// REVIEWS & RATINGS
// ─────────────────────────────────────────────────────────────────────────────
describe('Reviews & Ratings', () => {
  // Atomic Habits (b12) was purchased by customer in seeded ORD-20260002
  const atomicHabitsId = 'b0120001-0000-4000-8000-000000000001';
  let reviewId = '';

  it('GET /api/v1/books/:id/reviews returns approved reviews (unauthenticated)', async () => {
    const res = await request(app).get(`/api/v1/books/${atomicHabitsId}/reviews`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('POST /api/v1/books/:id/reviews creates a PENDING review (auto-detects order)', async () => {
    const res = await request(app)
      .post(`/api/v1/books/${atomicHabitsId}/reviews`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ rating: 4, title: 'Very good', body: 'Practical and actionable.' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING');
    expect(res.body.rating).toBe(4);
    reviewId = res.body.id;
  });

  it('POST duplicate review returns 409', async () => {
    const res = await request(app)
      .post(`/api/v1/books/${atomicHabitsId}/reviews`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ rating: 3, title: 'Again', body: 'Duplicate.' });
    expect(res.status).toBe(409);
  });

  it('POST /reviews/:id/moderate (ADMIN) approves the review', async () => {
    const res = await request(app)
      .post(`/api/v1/books/${atomicHabitsId}/reviews/${reviewId}/moderate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'APPROVED' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('APPROVED');
  });

  it('Approved review appears in public list', async () => {
    const res = await request(app).get(`/api/v1/books/${atomicHabitsId}/reviews`);
    expect(res.status).toBe(200);
    expect(res.body.data.some((r: { id: string }) => r.id === reviewId)).toBe(true);
  });

  it('Non-buyer cannot post a review (422)', async () => {
    // Atomic Habits was not purchased by test.user@bookstore.com
    const tok = (await request(app).post('/api/v1/auth/login').send({ email: 'test.user@bookstore.com', password: 'Test1234!' })).body.accessToken;
    const res = await request(app)
      .post(`/api/v1/books/${atomicHabitsId}/reviews`)
      .set('Authorization', `Bearer ${tok}`)
      .send({ rating: 3, title: 'Test', body: 'Should fail.' });
    expect(res.status).toBe(422);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// ADMIN OPERATIONS
// ─────────────────────────────────────────────────────────────────────────────
describe('Admin Operations', () => {
  let newBookId = '';

  it('POST /api/v1/books (ADMIN) creates a new book', async () => {
    const res = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        isbn13: '9781234567890',
        title: 'Test Book',
        publisherId: 'e0000001-0000-4000-8000-000000000001',
        primaryCategoryId: 'd0000002-0000-4000-8000-000000000003',
        price: 999,
        discountPrice: 799,
        deliveryDaysMin: 2,
        deliveryDaysMax: 5,
        stockQuantity: 50,
        authorIds: ['f0000001-0000-4000-8000-000000000001'],
      });
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Test Book');
    newBookId = res.body.id;
  });

  it('PATCH /api/v1/books/:id (ADMIN) updates book price', async () => {
    const res = await request(app)
      .patch(`/api/v1/books/${newBookId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ price: 1099, discountPrice: 899 });
    expect(res.status).toBe(200);
    expect(res.body.price).toBe(1099);
  });

  it('DELETE /api/v1/books/:id (ADMIN) soft-deletes a book', async () => {
    const res = await request(app)
      .delete(`/api/v1/books/${newBookId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(204);
  });

  it('Non-admin cannot create a book (403)', async () => {
    const res = await request(app)
      .post('/api/v1/books')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ isbn13: '9780000000001', title: 'Hack', publisherId: 'e0000001-0000-4000-8000-000000000001', primaryCategoryId: 'd0000002-0000-4000-8000-000000000003', price: 100, deliveryDaysMin: 1, deliveryDaysMax: 3, stockQuantity: 5, authorIds: [] });
    expect(res.status).toBe(403);
  });
});
