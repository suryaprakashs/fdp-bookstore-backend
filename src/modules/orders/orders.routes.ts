import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { BookRepository } from '../books/books.repository.js';
import { NotFoundError, ConflictError, UnprocessableEntityError, ForbiddenError } from '../../utils/errors.js';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { paginate, offset } from '../../utils/pagination.js';

interface OrderRow { id: string; order_number: string; user_id: string; status: string; address_id: string | null; address_snapshot: string; subtotal: number; shipping_fee: number; gift_points_discount: number; total_amount: number; gift_points_redeemed: number; gift_points_earned: number; payment_method: string | null; placed_at: string; confirmed_at: string | null; cancelled_at: string | null; is_deleted: number; version: number; created_at: string; updated_at: string; }
interface OrderItemRow { id: string; order_id: string; book_id: string; book_title_snapshot: string; quantity: number; unit_price: number; created_at: string; }
interface OSHRow { id: string; order_id: string; status: string; changed_at: string; changed_by: string | null; note: string | null; }
interface CartRow { id: string; user_id: string; status: string; version: number; }
interface CartItemRow { id: string; cart_id: string; book_id: string; quantity: number; unit_price_snapshot: number; }
interface UserRow { gift_points_balance: number; }

const CheckoutSchema = z.object({
  addressId: z.string().uuid(),
  paymentMethod: z.enum(['CREDIT_CARD','DEBIT_CARD','UPI','WALLET']),
  giftPointsToRedeem: z.number().int().min(0).default(0),
});
const ListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['PENDING_PAYMENT','CONFIRMED','PROCESSING','SHIPPED','DELIVERED','CANCELLED','PAYMENT_FAILED']).optional(),
  userId: z.string().uuid().optional(),
});
const CancelSchema = z.object({ reason: z.string().max(500).optional() });

function toOrderDto(order: OrderRow, items: OrderItemRow[], history: OSHRow[], payment: { status: string; method: string } | null) {
  const placedMs = new Date(order.placed_at).getTime();
  const canCancel = ['CONFIRMED','PROCESSING'].includes(order.status) && (Date.now() - placedMs) < 48 * 3600 * 1000;
  return {
    id: order.id, orderNumber: order.order_number, status: order.status,
    subtotal: order.subtotal, shippingFee: order.shipping_fee,
    giftPointsDiscount: order.gift_points_discount, totalAmount: order.total_amount,
    giftPointsRedeemed: order.gift_points_redeemed, giftPointsEarned: order.gift_points_earned,
    paymentMethod: order.payment_method, placedAt: order.placed_at,
    confirmedAt: order.confirmed_at, cancelledAt: order.cancelled_at,
    addressSnapshot: JSON.parse(order.address_snapshot),
    items: items.map(i => ({ id: i.id, bookId: i.book_id, bookTitleSnapshot: i.book_title_snapshot, quantity: i.quantity, unitPrice: i.unit_price, lineTotal: +(i.unit_price * i.quantity).toFixed(2) })),
    statusHistory: history.map(h => ({ id: h.id, status: h.status, changedAt: h.changed_at, changedBy: h.changed_by, note: h.note })),
    payment, version: order.version, canCancel, itemCount: items.length,
  };
}

function toOrderSummaryDto(order: OrderRow, itemCount: number) {
  const placedMs = new Date(order.placed_at).getTime();
  const canCancel = ['CONFIRMED','PROCESSING'].includes(order.status) && (Date.now() - placedMs) < 48 * 3600 * 1000;
  return {
    id: order.id, orderNumber: order.order_number, status: order.status,
    subtotal: order.subtotal, shippingFee: order.shipping_fee,
    giftPointsDiscount: order.gift_points_discount, totalAmount: order.total_amount,
    giftPointsRedeemed: order.gift_points_redeemed, giftPointsEarned: order.gift_points_earned,
    paymentMethod: order.payment_method, placedAt: order.placed_at,
    confirmedAt: order.confirmed_at, cancelledAt: order.cancelled_at,
    itemCount, canCancel,
  };
}

let orderCounter = 0;
function nextOrderNumber(db: DatabaseSync): string {
  const y = new Date().getFullYear();
  const count = (db.prepare(`SELECT COUNT(*) as cnt FROM orders`).get() as unknown as { cnt: number }).cnt;
  return `ORD-${y}${String(count + 1 + orderCounter++).padStart(4,'0')}`;
}

export function createOrdersRouter(db: DatabaseSync): Router {
  const bookRepo = new BookRepository(db);
  const r = Router();
  r.use(authenticate);

  function getOrderDetail(orderId: string) {
    const order = db.prepare(`SELECT * FROM orders WHERE id=? AND is_deleted=0`).get(orderId) as unknown as OrderRow | undefined;
    if (!order) return null;
    const items = db.prepare(`SELECT * FROM order_items WHERE order_id=?`).all(orderId) as unknown as OrderItemRow[];
    const history = db.prepare(`SELECT * FROM order_status_history WHERE order_id=? ORDER BY changed_at ASC`).all(orderId) as unknown as OSHRow[];
    const payment = db.prepare(`SELECT status, method FROM payments WHERE order_id=?`).get(orderId) as unknown as { status: string; method: string } | null;
    return toOrderDto(order, items, history, payment);
  }

  // POST /orders — Checkout
  r.post('/', validate(CheckoutSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      const b = req.body as z.infer<typeof CheckoutSchema>;
      const userId = req.user!.sub;

      // Validate address belongs to user
      const address = db.prepare(`SELECT * FROM addresses WHERE id=? AND user_id=? AND is_deleted=0`).get(b.addressId, userId) as unknown as { id: string; recipient_name: string; line1: string; line2: string | null; city: string; state: string; country: string; postal_code: string; phone: string } | undefined;
      if (!address) throw new NotFoundError('Address');

      // Get active cart
      const cart = db.prepare(`SELECT * FROM carts WHERE user_id=? AND status='ACTIVE'`).get(userId) as unknown as CartRow | undefined;
      if (!cart) throw new UnprocessableEntityError('Your cart is empty. Add items before checking out.');
      const cartItems = db.prepare(`SELECT * FROM cart_items WHERE cart_id=?`).all(cart.id) as unknown as CartItemRow[];
      if (!cartItems.length) throw new UnprocessableEntityError('Your cart is empty. Add items before checking out.');

      // Validate stock
      for (const ci of cartItems) {
        const book = bookRepo.findById(ci.book_id);
        if (!book || book.stock_quantity < ci.quantity) {
          throw new UnprocessableEntityError(`Insufficient stock for book: ${book?.title ?? ci.book_id}`);
        }
      }

      // Gift points validation
      const user = db.prepare(`SELECT gift_points_balance FROM users WHERE id=?`).get(userId) as unknown as UserRow;
      const subtotal = +cartItems.reduce((s, ci) => s + ci.unit_price_snapshot * ci.quantity, 0).toFixed(2);
      const shippingFee = subtotal >= 499 ? 0 : 49;
      const maxRedeemable = Math.min(user.gift_points_balance, Math.floor(subtotal / 0.10));
      if (b.giftPointsToRedeem > maxRedeemable) throw new UnprocessableEntityError(`Cannot redeem ${b.giftPointsToRedeem} points. Maximum redeemable: ${maxRedeemable}.`);
      const giftDiscount = +(b.giftPointsToRedeem * 0.10).toFixed(2);
      const totalAmount = +(subtotal + shippingFee - giftDiscount).toFixed(2);
      const pointsEarned = Math.floor(totalAmount / 10);

      const orderId = randomUUID();
      const orderNumber = nextOrderNumber(db);
      const addressSnapshot = JSON.stringify({ recipientName: address.recipient_name, line1: address.line1, line2: address.line2, city: address.city, state: address.state, country: address.country, postalCode: address.postal_code, phone: address.phone });

      // Atomic transaction
      db.exec('BEGIN');
      try {
        db.prepare(`INSERT INTO orders (id, order_number, user_id, status, address_id, address_snapshot, subtotal, shipping_fee, gift_points_discount, total_amount, gift_points_redeemed, gift_points_earned, payment_method, created_by, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(orderId, orderNumber, userId, 'PENDING_PAYMENT', b.addressId, addressSnapshot, subtotal, shippingFee, giftDiscount, totalAmount, b.giftPointsToRedeem, 0, b.paymentMethod, userId, userId);

        for (const ci of cartItems) {
          const book = bookRepo.findById(ci.book_id)!;
          db.prepare(`INSERT INTO order_items (id, order_id, book_id, book_title_snapshot, quantity, unit_price) VALUES (?,?,?,?,?,?)`).run(randomUUID(), orderId, ci.book_id, book.title, ci.quantity, ci.unit_price_snapshot);
          bookRepo.decrementStock(ci.book_id, ci.quantity);
        }

        db.prepare(`INSERT INTO order_status_history (id, order_id, status, changed_by) VALUES (?,?,?,?)`).run(randomUUID(), orderId, 'PENDING_PAYMENT', userId);

        if (b.giftPointsToRedeem > 0) {
          const newBalance = user.gift_points_balance - b.giftPointsToRedeem;
          db.prepare(`UPDATE users SET gift_points_balance=? WHERE id=?`).run(newBalance, userId);
          db.prepare(`INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id, created_by) VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), userId, -b.giftPointsToRedeem, newBalance, 'ORDER_REDEEM', orderId, userId);
        }

        db.prepare(`UPDATE carts SET status='CHECKED_OUT', version=version+1 WHERE id=?`).run(cart.id);
        db.exec('COMMIT');
      } catch(err) {
        db.exec('ROLLBACK');
        throw err;
      }

      res.status(201).json(getOrderDetail(orderId));
    } catch(e) { next(e); }
  });

  // GET /orders — List
  r.get('/', validate(ListQuery, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof ListQuery>;
      const userId = (req.user!.role === 'ADMIN' && q.userId) ? q.userId : req.user!.sub;
      const conditions: string[] = ['o.user_id=?', 'o.is_deleted=0'];
      const params: unknown[] = [userId];
      if (q.status) { conditions.push('o.status=?'); params.push(q.status); }
      const where = conditions.join(' AND ');
      const total = (db.prepare(`SELECT COUNT(*) as cnt FROM orders o WHERE ${where}`).get(...(params as Parameters<typeof db.prepare>)) as unknown as { cnt: number }).cnt;
      const off = offset(q.page, q.limit);
      const orders = db.prepare(`SELECT o.* FROM orders o WHERE ${where} ORDER BY o.placed_at DESC LIMIT ? OFFSET ?`).all(...(params as Parameters<typeof db.prepare>), q.limit, off) as unknown as OrderRow[];
      const data = orders.map(o => {
        const cnt = (db.prepare(`SELECT COUNT(*) as cnt FROM order_items WHERE order_id=?`).get(o.id) as unknown as { cnt: number }).cnt;
        return toOrderSummaryDto(o, cnt);
      });
      res.json({ data, meta: paginate(total, q.page, q.limit) });
    } catch(e) { next(e); }
  });

  // GET /orders/:orderId
  r.get('/:orderId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const detail = getOrderDetail(req.params['orderId']!);
      if (!detail) throw new NotFoundError('Order');
      if (detail.id && req.user!.role !== 'ADMIN') {
        const order = db.prepare(`SELECT user_id FROM orders WHERE id=?`).get(req.params['orderId']) as unknown as { user_id: string } | undefined;
        if (order?.user_id !== req.user!.sub) throw new ForbiddenError('Access denied.');
      }
      res.json(detail);
    } catch(e) { next(e); }
  });

  // POST /orders/:orderId/cancel
  r.post('/:orderId/cancel', validate(CancelSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = db.prepare(`SELECT * FROM orders WHERE id=? AND is_deleted=0`).get(req.params['orderId']) as unknown as OrderRow | undefined;
      if (!order) throw new NotFoundError('Order');
      if (order.user_id !== req.user!.sub && req.user!.role !== 'ADMIN') throw new ForbiddenError('Access denied.');

      if (['CANCELLED','DELIVERED','SHIPPED'].includes(order.status)) throw new UnprocessableEntityError(`Order cannot be cancelled in status: ${order.status}.`);

      if (req.user!.role !== 'ADMIN') {
        const ageMs = Date.now() - new Date(order.placed_at).getTime();
        if (ageMs > 48 * 3600 * 1000) throw new UnprocessableEntityError('Cancellation window of 48 hours has passed.');
        if (!['CONFIRMED','PROCESSING'].includes(order.status)) throw new UnprocessableEntityError(`Orders in status '${order.status}' cannot be cancelled.`);
      }

      db.exec('BEGIN');
      try {
        db.prepare(`UPDATE orders SET status='CANCELLED', cancelled_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), version=version+1 WHERE id=?`).run(order.id);
        db.prepare(`INSERT INTO order_status_history (id, order_id, status, changed_by, note) VALUES (?,?,?,?,?)`).run(randomUUID(), order.id, 'CANCELLED', req.user!.sub, req.body.reason ?? null);
        // Restore stock
        const items = db.prepare(`SELECT * FROM order_items WHERE order_id=?`).all(order.id) as unknown as OrderItemRow[];
        for (const item of items) bookRepo.incrementStock(item.book_id, item.quantity);
        // Refund gift points
        if (order.gift_points_redeemed > 0) {
          const user = db.prepare(`SELECT gift_points_balance FROM users WHERE id=?`).get(order.user_id) as unknown as UserRow;
          const newBalance = user.gift_points_balance + order.gift_points_redeemed;
          db.prepare(`UPDATE users SET gift_points_balance=? WHERE id=?`).run(newBalance, order.user_id);
          db.prepare(`INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id, created_by) VALUES (?,?,?,?,?,?,?)`).run(randomUUID(), order.user_id, order.gift_points_redeemed, newBalance, 'CANCEL_REFUND', order.id, req.user!.sub);
        }
        db.exec('COMMIT');
      } catch(err) { db.exec('ROLLBACK'); throw err; }

      res.json(getOrderDetail(order.id));
    } catch(e) { next(e); }
  });

  // POST /orders/:orderId/buy-again
  r.post('/:orderId/buy-again', (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = db.prepare(`SELECT * FROM orders WHERE id=? AND is_deleted=0`).get(req.params['orderId']) as unknown as OrderRow | undefined;
      if (!order) throw new NotFoundError('Order');
      if (order.user_id !== req.user!.sub) throw new ForbiddenError('Access denied.');

      let cart = db.prepare(`SELECT * FROM carts WHERE user_id=? AND status='ACTIVE'`).get(req.user!.sub) as unknown as CartRow | undefined;
      if (!cart) { const id = randomUUID(); db.prepare(`INSERT INTO carts (id, user_id, status, created_by, updated_by) VALUES (?,?,'ACTIVE',?,?)`).run(id, req.user!.sub, req.user!.sub, req.user!.sub); cart = db.prepare(`SELECT * FROM carts WHERE id=?`).get(id) as unknown as CartRow; }

      const orderItems = db.prepare(`SELECT * FROM order_items WHERE order_id=?`).all(order.id) as unknown as OrderItemRow[];
      const outOfStock: string[] = [];
      for (const item of orderItems) {
        const book = bookRepo.findById(item.book_id);
        if (!book || book.stock_quantity === 0) { outOfStock.push(item.book_title_snapshot); continue; }
        const price = book.discount_price ?? book.price;
        const existing = db.prepare(`SELECT * FROM cart_items WHERE cart_id=? AND book_id=?`).get(cart!.id, item.book_id) as unknown as { id: string; quantity: number } | undefined;
        if (existing) { db.prepare(`UPDATE cart_items SET quantity=quantity+? WHERE id=?`).run(item.quantity, existing.id); }
        else { db.prepare(`INSERT INTO cart_items (id, cart_id, book_id, quantity, unit_price_snapshot) VALUES (?,?,?,?,?)`).run(randomUUID(), cart!.id, item.book_id, item.quantity, price); }
      }

      const finalCart = db.prepare(`SELECT * FROM carts WHERE id=?`).get(cart!.id) as unknown as CartRow;
      const cartItems = db.prepare(`SELECT * FROM cart_items WHERE cart_id=?`).all(cart!.id) as unknown as CartItemRow[];
      const enriched = cartItems.map(ci => { const b = bookRepo.findById(ci.book_id); return { id: ci.id, book: b ? bookRepo.toSummaryDto(b) : null, quantity: ci.quantity, unitPriceSnapshot: ci.unit_price_snapshot, lineTotal: +(ci.unit_price_snapshot * ci.quantity).toFixed(2) }; });
      const subtotal = +enriched.reduce((s, i) => s + i.lineTotal, 0).toFixed(2);
      res.json({ id: finalCart.id, status: finalCart.status, items: enriched, subtotal, shippingFee: subtotal >= 499 ? 0 : 49, giftPointsPreviewDiscount: 0, estimatedTotal: subtotal + (subtotal >= 499 ? 0 : 49), version: finalCart.version, outOfStockItems: outOfStock });
    } catch(e) { next(e); }
  });

  return r;
}
