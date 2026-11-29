import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { BookRepository, BookRow } from '../books/books.repository.js';
import { NotFoundError, UnprocessableEntityError } from '../../utils/errors.js';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

interface CartRow  { id: string; user_id: string; status: string; version: number; created_at: string; updated_at: string; }
interface CartItemRow { id: string; cart_id: string; book_id: string; quantity: number; unit_price_snapshot: number; created_at: string; updated_at: string; }

const AddItemSchema = z.object({ bookId: z.string().uuid(), quantity: z.number().int().min(1).default(1) });
const UpdateItemSchema = z.object({ quantity: z.number().int().min(0) });

function buildCartResponse(db: DatabaseSync, bookRepo: BookRepository, cart: CartRow, userId: string) {
  const items = db.prepare(`SELECT * FROM cart_items WHERE cart_id=?`).all(cart.id) as unknown as CartItemRow[];
  const enriched = items.map(ci => {
    const book = bookRepo.findById(ci.book_id);
    return {
      id: ci.id,
      book: book ? bookRepo.toSummaryDto(book) : null,
      quantity: ci.quantity,
      unitPriceSnapshot: ci.unit_price_snapshot,
      lineTotal: +(ci.unit_price_snapshot * ci.quantity).toFixed(2),
    };
  });
  const subtotal = +enriched.reduce((s, i) => s + i.lineTotal, 0).toFixed(2);
  const shippingFee = subtotal >= 499 ? 0 : 49;
  const user = db.prepare(`SELECT gift_points_balance FROM users WHERE id=?`).get(userId) as unknown as { gift_points_balance: number } | undefined;
  const pointsBalance = user?.gift_points_balance ?? 0;
  const giftPointsPreviewDiscount = +Math.min(pointsBalance * 0.10, subtotal).toFixed(2);
  return {
    id: cart.id, status: cart.status, items: enriched,
    subtotal, shippingFee, giftPointsPreviewDiscount,
    estimatedTotal: +(subtotal + shippingFee).toFixed(2),
    version: cart.version,
  };
}

function getOrCreateCart(db: DatabaseSync, userId: string): CartRow {
  const existing = db.prepare(`SELECT * FROM carts WHERE user_id=? AND status='ACTIVE'`).get(userId) as unknown as CartRow | undefined;
  if (existing) return existing;
  const id = randomUUID();
  db.prepare(`INSERT INTO carts (id, user_id, status, created_by, updated_by) VALUES (?,?,?,?,?)`).run(id, userId, 'ACTIVE', userId, userId);
  return db.prepare(`SELECT * FROM carts WHERE id=?`).get(id) as unknown as CartRow;
}

export function createCartRouter(db: DatabaseSync): Router {
  const bookRepo = new BookRepository(db);
  const r = Router();
  r.use(authenticate);

  r.get('/', (req: Request, res: Response, next: NextFunction) => {
    try {
      const cart = getOrCreateCart(db, req.user!.sub);
      res.json(buildCartResponse(db, bookRepo, cart, req.user!.sub));
    } catch(e) { next(e); }
  });

  r.delete('/', (req: Request, res: Response, next: NextFunction) => {
    try {
      const cart = getOrCreateCart(db, req.user!.sub);
      db.prepare(`DELETE FROM cart_items WHERE cart_id=?`).run(cart.id);
      res.status(204).send();
    } catch(e) { next(e); }
  });

  r.post('/items', validate(AddItemSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      const { bookId, quantity } = req.body as z.infer<typeof AddItemSchema>;
      const book = bookRepo.findById(bookId) as BookRow | undefined;
      if (!book) throw new NotFoundError('Book');
      const cart = getOrCreateCart(db, req.user!.sub);
      const existing = db.prepare(`SELECT * FROM cart_items WHERE cart_id=? AND book_id=?`).get(cart.id, bookId) as unknown as CartItemRow | undefined;
      const price = book.discount_price ?? book.price;
      if (existing) {
        db.prepare(`UPDATE cart_items SET quantity=quantity+?, unit_price_snapshot=?, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).run(quantity, price, existing.id);
      } else {
        db.prepare(`INSERT INTO cart_items (id, cart_id, book_id, quantity, unit_price_snapshot) VALUES (?,?,?,?,?)`).run(randomUUID(), cart.id, bookId, quantity, price);
      }
      res.json(buildCartResponse(db, bookRepo, getOrCreateCart(db, req.user!.sub), req.user!.sub));
    } catch(e) { next(e); }
  });

  r.patch('/items/:bookId', validate(UpdateItemSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      const { quantity } = req.body as z.infer<typeof UpdateItemSchema>;
      const cart = getOrCreateCart(db, req.user!.sub);
      const item = db.prepare(`SELECT * FROM cart_items WHERE cart_id=? AND book_id=?`).get(cart.id, req.params['bookId']) as unknown as CartItemRow | undefined;
      if (!item) throw new NotFoundError('Cart item');
      if (quantity === 0) {
        db.prepare(`DELETE FROM cart_items WHERE id=?`).run(item.id);
      } else {
        db.prepare(`UPDATE cart_items SET quantity=?, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`).run(quantity, item.id);
      }
      res.json(buildCartResponse(db, bookRepo, getOrCreateCart(db, req.user!.sub), req.user!.sub));
    } catch(e) { next(e); }
  });

  r.delete('/items/:bookId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const cart = getOrCreateCart(db, req.user!.sub);
      const item = db.prepare(`SELECT * FROM cart_items WHERE cart_id=? AND book_id=?`).get(cart.id, req.params['bookId']) as unknown as CartItemRow | undefined;
      if (!item) throw new NotFoundError('Cart item');
      db.prepare(`DELETE FROM cart_items WHERE id=?`).run(item.id);
      res.json(buildCartResponse(db, bookRepo, getOrCreateCart(db, req.user!.sub), req.user!.sub));
    } catch(e) { next(e); }
  });

  return r;
}
