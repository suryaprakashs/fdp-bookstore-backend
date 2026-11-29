import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { BookRepository } from '../books/books.repository.js';
import { NotFoundError } from '../../utils/errors.js';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

interface WishlistRow { id: string; user_id: string; name: string; is_deleted: number; version: number; created_at: string; updated_at: string; }
interface WishlistItemRow { id: string; wishlist_id: string; book_id: string; added_at: string; }

const AddItemSchema = z.object({ bookId: z.string().uuid() });

export function createWishlistRouter(db: DatabaseSync): Router {
  const bookRepo = new BookRepository(db);
  const r = Router();
  r.use(authenticate);

  function getOrCreateWishlist(userId: string): WishlistRow {
    const existing = db.prepare(`SELECT * FROM wishlists WHERE user_id=? AND is_deleted=0 LIMIT 1`).get(userId) as unknown as WishlistRow | undefined;
    if (existing) return existing;
    const id = randomUUID();
    db.prepare(`INSERT INTO wishlists (id, user_id, name, created_by, updated_by) VALUES (?,?,'My Wishlist',?,?)`).run(id, userId, userId, userId);
    return db.prepare(`SELECT * FROM wishlists WHERE id=?`).get(id) as unknown as WishlistRow;
  }

  function buildWishlistResponse(wl: WishlistRow) {
    const items = db.prepare(`SELECT * FROM wishlist_items WHERE wishlist_id=? ORDER BY added_at DESC`).all(wl.id) as unknown as WishlistItemRow[];
    return {
      id: wl.id, name: wl.name,
      items: items.map(i => {
        const book = bookRepo.findById(i.book_id);
        return { id: i.id, book: book ? bookRepo.toSummaryDto(book) : null, addedAt: i.added_at };
      }),
      createdAt: wl.created_at, updatedAt: wl.updated_at,
    };
  }

  r.get('/', (req: Request, res: Response, next: NextFunction) => {
    try { res.json(buildWishlistResponse(getOrCreateWishlist(req.user!.sub))); } catch(e) { next(e); }
  });

  r.post('/items', validate(AddItemSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      const { bookId } = req.body as z.infer<typeof AddItemSchema>;
      if (!bookRepo.findById(bookId)) throw new NotFoundError('Book');
      const wl = getOrCreateWishlist(req.user!.sub);
      const existing = db.prepare(`SELECT * FROM wishlist_items WHERE wishlist_id=? AND book_id=?`).get(wl.id, bookId) as unknown as WishlistItemRow | undefined;
      if (existing) { res.status(201).json({ id: existing.id, book: bookRepo.toSummaryDto(bookRepo.findById(bookId)!), addedAt: existing.added_at }); return; }
      const id = randomUUID();
      db.prepare(`INSERT INTO wishlist_items (id, wishlist_id, book_id) VALUES (?,?,?)`).run(id, wl.id, bookId);
      const item = db.prepare(`SELECT * FROM wishlist_items WHERE id=?`).get(id) as unknown as WishlistItemRow;
      res.status(201).json({ id: item.id, book: bookRepo.toSummaryDto(bookRepo.findById(bookId)!), addedAt: item.added_at });
    } catch(e) { next(e); }
  });

  r.delete('/items/:itemId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const wl = getOrCreateWishlist(req.user!.sub);
      const item = db.prepare(`SELECT * FROM wishlist_items WHERE id=? AND wishlist_id=?`).get(req.params['itemId'], wl.id) as unknown as WishlistItemRow | undefined;
      if (!item) throw new NotFoundError('Wishlist item');
      db.prepare(`DELETE FROM wishlist_items WHERE id=?`).run(item.id);
      res.status(204).send();
    } catch(e) { next(e); }
  });

  r.post('/items/:itemId/move-to-cart', (req: Request, res: Response, next: NextFunction) => {
    try {
      const wl = getOrCreateWishlist(req.user!.sub);
      const item = db.prepare(`SELECT * FROM wishlist_items WHERE id=? AND wishlist_id=?`).get(req.params['itemId'], wl.id) as unknown as WishlistItemRow | undefined;
      if (!item) throw new NotFoundError('Wishlist item');
      const book = bookRepo.findById(item.book_id);
      if (!book) throw new NotFoundError('Book');
      // Add to cart
      let cart = db.prepare(`SELECT * FROM carts WHERE user_id=? AND status='ACTIVE'`).get(req.user!.sub) as unknown as { id: string; user_id: string; status: string; version: number; created_at: string; updated_at: string; } | undefined;
      if (!cart) { const cartId = randomUUID(); db.prepare(`INSERT INTO carts (id, user_id, status, created_by, updated_by) VALUES (?,?,'ACTIVE',?,?)`).run(cartId, req.user!.sub, req.user!.sub, req.user!.sub); cart = db.prepare(`SELECT * FROM carts WHERE id=?`).get(cartId) as unknown as typeof cart; }
      const price = book.discount_price ?? book.price;
      const existing = db.prepare(`SELECT * FROM cart_items WHERE cart_id=? AND book_id=?`).get(cart!.id, item.book_id) as unknown as { id: string; quantity: number } | undefined;
      if (existing) { db.prepare(`UPDATE cart_items SET quantity=quantity+1 WHERE id=?`).run(existing.id); }
      else { db.prepare(`INSERT INTO cart_items (id, cart_id, book_id, quantity, unit_price_snapshot) VALUES (?,?,?,1,?)`).run(randomUUID(), cart!.id, item.book_id, price); }
      db.prepare(`DELETE FROM wishlist_items WHERE id=?`).run(item.id);
      // Return updated cart
      const items = db.prepare(`SELECT * FROM cart_items WHERE cart_id=?`).all(cart!.id) as unknown as { id: string; book_id: string; quantity: number; unit_price_snapshot: number }[];
      const enriched = items.map(ci => { const b = bookRepo.findById(ci.book_id); return { id: ci.id, book: b ? bookRepo.toSummaryDto(b) : null, quantity: ci.quantity, unitPriceSnapshot: ci.unit_price_snapshot, lineTotal: +(ci.unit_price_snapshot * ci.quantity).toFixed(2) }; });
      const subtotal = +enriched.reduce((s, i) => s + i.lineTotal, 0).toFixed(2);
      res.json({ id: cart!.id, status: cart!.status, items: enriched, subtotal, shippingFee: subtotal >= 499 ? 0 : 49, giftPointsPreviewDiscount: 0, estimatedTotal: subtotal + (subtotal >= 499 ? 0 : 49), version: cart!.version });
    } catch(e) { next(e); }
  });

  return r;
}
