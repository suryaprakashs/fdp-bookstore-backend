import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { paginate, offset } from '../../utils/pagination.js';
import { authenticate } from '../../middleware/auth.js';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';

interface LedgerRow { id: string; user_id: string; delta: number; balance_after: number; reason: string; order_id: string | null; created_at: string; }
interface UserRow { gift_points_balance: number; }

const LedgerQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });

export function createGiftPointsRouter(db: DatabaseSync): Router {
  const r = Router();
  r.use(authenticate);

  r.get('/', (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = db.prepare(`SELECT gift_points_balance FROM users WHERE id=?`).get(req.user!.sub) as unknown as UserRow;
      const balance = user.gift_points_balance;
      res.json({ balance, equivalentDiscount: +(balance * 0.10).toFixed(2) });
    } catch(e) { next(e); }
  });

  r.get('/ledger', validate(LedgerQuery, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof LedgerQuery>;
      const total = (db.prepare(`SELECT COUNT(*) as cnt FROM gift_point_ledger WHERE user_id=?`).get(req.user!.sub) as unknown as { cnt: number }).cnt;
      const off = offset(q.page, q.limit);
      const rows = db.prepare(`SELECT * FROM gift_point_ledger WHERE user_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(req.user!.sub, q.limit, off) as unknown as LedgerRow[];
      const data = rows.map(r => ({ id: r.id, delta: r.delta, balanceAfter: r.balance_after, reason: r.reason, orderId: r.order_id, createdAt: r.created_at }));
      res.json({ data, meta: paginate(total, q.page, q.limit) });
    } catch(e) { next(e); }
  });

  r.get('/preview', (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = db.prepare(`SELECT gift_points_balance FROM users WHERE id=?`).get(req.user!.sub) as unknown as UserRow;
      const balance = user.gift_points_balance;
      // Get current cart subtotal
      const cart = db.prepare(`SELECT id FROM carts WHERE user_id=? AND status='ACTIVE'`).get(req.user!.sub) as unknown as { id: string } | undefined;
      let subtotal = 0;
      if (cart) {
        const r = db.prepare(`SELECT SUM(quantity * unit_price_snapshot) as total FROM cart_items WHERE cart_id=?`).get(cart.id) as unknown as { total: number | null };
        subtotal = r.total ?? 0;
      }
      const maxRedeemablePoints = Math.min(balance, Math.floor(subtotal / 0.10));
      res.json({ pointsAvailable: balance, maxRedeemablePoints, maxDiscount: +(maxRedeemablePoints * 0.10).toFixed(2) });
    } catch(e) { next(e); }
  });

  return r;
}
