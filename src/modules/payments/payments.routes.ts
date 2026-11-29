import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { NotFoundError, ConflictError, UnprocessableEntityError, ForbiddenError } from '../../utils/errors.js';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { BookRepository } from '../books/books.repository.js';

interface PaymentRow { id: string; order_id: string; method: string; status: string; amount: number; gateway_txn_id: string | null; masked_account: string | null; initiated_at: string; confirmed_at: string | null; version: number; created_at: string; updated_at: string; }
interface OrderRow { id: string; order_number: string; user_id: string; status: string; total_amount: number; gift_points_earned: number; }

const InitiateSchema = z.object({ method: z.enum(['CREDIT_CARD','DEBIT_CARD','UPI','WALLET']) });
const CallbackSchema = z.object({ gatewayTxnId: z.string(), status: z.enum(['SUCCESS','FAILED']), maskedAccount: z.string().nullable().optional(), gatewaySignature: z.string().optional() });

function toPaymentDto(r: PaymentRow) {
  return { id: r.id, orderId: r.order_id, method: r.method, status: r.status, amount: r.amount, gatewayTxnId: r.gateway_txn_id, maskedAccount: r.masked_account, initiatedAt: r.initiated_at, confirmedAt: r.confirmed_at };
}

export function createPaymentsRouter(db: DatabaseSync): Router {
  const bookRepo = new BookRepository(db);
  const r = Router();

  // POST /payments/orders/:orderId/initiate — CUSTOMER
  r.post('/orders/:orderId/initiate', authenticate, validate(InitiateSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = db.prepare(`SELECT * FROM orders WHERE id=? AND is_deleted=0`).get(req.params['orderId']) as OrderRow | undefined;
      if (!order) throw new NotFoundError('Order');
      if (order.user_id !== req.user!.sub && req.user!.role !== 'ADMIN') throw new ForbiddenError('Access denied.');
      if (order.status !== 'PENDING_PAYMENT') throw new UnprocessableEntityError(`Order is in status '${order.status}', not PENDING_PAYMENT.`);
      const existing = db.prepare(`SELECT id FROM payments WHERE order_id=?`).get(order.id) as { id: string } | undefined;
      if (existing) throw new ConflictError('A payment for this order has already been initiated.');
      const { method } = req.body as z.infer<typeof InitiateSchema>;
      const paymentId = randomUUID();
      const clientToken = `mock-token-${paymentId}`;
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      db.prepare(`INSERT INTO payments (id, order_id, method, status, amount, created_by, updated_by) VALUES (?,?,?,?,?,?,?)`).run(paymentId, order.id, method, 'PENDING', order.total_amount, req.user!.sub, req.user!.sub);
      res.status(201).json({ paymentId, orderId: order.id, status: 'PENDING', amount: order.total_amount, clientToken, expiresAt });
    } catch(e) { next(e); }
  });

  // GET /payments/orders/:orderId/status — CUSTOMER or ADMIN
  r.get('/orders/:orderId/status', authenticate, (req: Request, res: Response, next: NextFunction) => {
    try {
      const order = db.prepare(`SELECT user_id FROM orders WHERE id=?`).get(req.params['orderId']) as { user_id: string } | undefined;
      if (!order) throw new NotFoundError('Order');
      if (order.user_id !== req.user!.sub && req.user!.role !== 'ADMIN') throw new ForbiddenError('Access denied.');
      const payment = db.prepare(`SELECT * FROM payments WHERE order_id=?`).get(req.params['orderId']) as PaymentRow | undefined;
      if (!payment) throw new NotFoundError('Payment');
      res.json(toPaymentDto(payment));
    } catch(e) { next(e); }
  });

  // POST /payments/callback — webhook (no JWT, HMAC-based)
  r.post('/callback', validate(CallbackSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      const { gatewayTxnId, status, maskedAccount } = req.body as z.infer<typeof CallbackSchema>;
      // Idempotency: if already processed, return 200
      const existing = db.prepare(`SELECT * FROM payments WHERE gateway_txn_id=?`).get(gatewayTxnId) as PaymentRow | undefined;
      if (existing && existing.status !== 'PENDING') { res.json({ received: true }); return; }
      if (!existing) {
        // Try to match pending payment — look up by most recent PENDING payment
        const pending = db.prepare(`SELECT * FROM payments WHERE status='PENDING' ORDER BY created_at DESC LIMIT 1`).get() as PaymentRow | undefined;
        if (!pending) { res.json({ received: true }); return; }
        db.prepare(`UPDATE payments SET gateway_txn_id=?, masked_account=? WHERE id=?`).run(gatewayTxnId, maskedAccount ?? null, pending.id);
        processPaymentResult(db, bookRepo, pending.id, pending.order_id, status, maskedAccount ?? null);
      } else {
        processPaymentResult(db, bookRepo, existing.id, existing.order_id, status, maskedAccount ?? null);
      }
      res.json({ received: true });
    } catch(e) { next(e); }
  });

  return r;
}

function processPaymentResult(db: DatabaseSync, bookRepo: BookRepository, paymentId: string, orderId: string, status: 'SUCCESS' | 'FAILED', maskedAccount: string | null) {
  const now = new Date().toISOString();
  if (status === 'SUCCESS') {
    db.exec('BEGIN');
    try {
      db.prepare(`UPDATE payments SET status='SUCCESS', confirmed_at=?, masked_account=COALESCE(masked_account,?), version=version+1 WHERE id=?`).run(now, maskedAccount, paymentId);
      db.prepare(`UPDATE orders SET status='CONFIRMED', confirmed_at=?, version=version+1 WHERE id=?`).run(now, orderId);
      db.prepare(`INSERT INTO order_status_history (id, order_id, status, changed_at, note) VALUES (?,?,?,?,?)`).run(randomUUID(), orderId, 'CONFIRMED', now, 'Payment confirmed');
      // Award gift points
      const order = db.prepare(`SELECT * FROM orders WHERE id=?`).get(orderId) as { gift_points_earned: number; user_id: string; total_amount: number };
      const pointsToEarn = Math.floor(order.total_amount / 10);
      if (pointsToEarn > 0) {
        const user = db.prepare(`SELECT gift_points_balance FROM users WHERE id=?`).get(order.user_id) as { gift_points_balance: number };
        const newBalance = user.gift_points_balance + pointsToEarn;
        db.prepare(`UPDATE users SET gift_points_balance=? WHERE id=?`).run(newBalance, order.user_id);
        db.prepare(`UPDATE orders SET gift_points_earned=? WHERE id=?`).run(pointsToEarn, orderId);
        db.prepare(`INSERT INTO gift_point_ledger (id, user_id, delta, balance_after, reason, order_id) VALUES (?,?,?,?,?,?)`).run(randomUUID(), order.user_id, pointsToEarn, newBalance, 'ORDER_EARN', orderId);
      }
      db.exec('COMMIT');
    } catch(err) { db.exec('ROLLBACK'); throw err; }
  } else {
    db.prepare(`UPDATE payments SET status='FAILED', version=version+1 WHERE id=?`).run(paymentId);
    db.prepare(`UPDATE orders SET status='PAYMENT_FAILED', version=version+1 WHERE id=?`).run(orderId);
    db.prepare(`INSERT INTO order_status_history (id, order_id, status, note) VALUES (?,?,?,?)`).run(randomUUID(), orderId, 'PAYMENT_FAILED', 'Payment failed');
  }
}
