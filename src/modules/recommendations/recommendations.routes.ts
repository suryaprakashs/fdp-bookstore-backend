import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { optionalAuth } from '../../middleware/auth.js';
import { BookRepository } from '../books/books.repository.js';
import { z } from 'zod';
import { validate } from '../../middleware/validate.js';

const QuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(20).default(10) });

export function createRecommendationsRouter(db: DatabaseSync): Router {
  const bookRepo = new BookRepository(db);
  const r = Router();

  r.get('/', optionalAuth, validate(QuerySchema, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try {
      const { limit } = req.query as unknown as z.infer<typeof QuerySchema>;
      let books: ReturnType<typeof bookRepo.toSummaryDto>[] = [];
      let reason: string = 'POPULAR_IN_CATEGORY';

      if (req.user) {
        // Find books frequently bought with items user already purchased
        const purchasedBookIds = (db.prepare(
          `SELECT DISTINCT oi.book_id FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
           WHERE o.user_id=? AND o.status IN ('CONFIRMED','PROCESSING','SHIPPED','DELIVERED')`
        ).all(req.user.sub) as unknown as { book_id: string }[]).map(r => r.book_id);

        if (purchasedBookIds.length > 0) {
          // Co-purchase: books that other users bought along with books the customer bought
          const placeholders = purchasedBookIds.map(() => '?').join(',');
          const rows = db.prepare(
            `SELECT DISTINCT oi2.book_id, COUNT(*) as freq
             FROM order_items oi2
             JOIN orders o2 ON o2.id = oi2.order_id
             WHERE oi2.book_id NOT IN (${placeholders})
               AND o2.id IN (
                 SELECT DISTINCT oi3.order_id FROM order_items oi3 WHERE oi3.book_id IN (${placeholders})
               )
               AND EXISTS (SELECT 1 FROM books b WHERE b.id=oi2.book_id AND b.is_active=1 AND b.is_deleted=0)
             GROUP BY oi2.book_id
             ORDER BY freq DESC
             LIMIT ?`
          ).all(...purchasedBookIds, ...purchasedBookIds, limit) as unknown as { book_id: string }[];

          books = rows.map(row => bookRepo.findById(row.book_id)).filter(Boolean).map(b => bookRepo.toSummaryDto(b!));
          reason = 'CO_PURCHASE';
        }
      }

      // Fallback: top-rated active books
      if (books.length < limit) {
        const existing = new Set(books.map(b => b.id));
        const fallback = db.prepare(
          `SELECT * FROM books WHERE is_active=1 AND is_deleted=0 ORDER BY avg_rating DESC, review_count DESC LIMIT ?`
        ).all(limit * 2) as unknown as Parameters<typeof bookRepo.toSummaryDto>[0][];
        for (const row of fallback) {
          if (!existing.has(row.id)) {
            books.push(bookRepo.toSummaryDto(row));
            existing.add(row.id);
          }
          if (books.length >= limit) break;
        }
      }

      res.json({ data: books.slice(0, limit).map(b => ({ book: b, reason: reason === 'CO_PURCHASE' ? 'CO_PURCHASE' : 'BESTSELLER' })) });
    } catch(e) { next(e); }
  });

  return r;
}
