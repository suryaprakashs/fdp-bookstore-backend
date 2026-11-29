import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { BookRepository } from '../books/books.repository.js';
import { NotFoundError, ConflictError, ForbiddenError, UnprocessableEntityError } from '../../utils/errors.js';
import { authenticate, optionalAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { paginate, offset } from '../../utils/pagination.js';

interface ReviewRow { id: string; book_id: string; user_id: string; order_id: string; rating: number; title: string | null; body: string | null; status: string; moderated_at: string | null; moderated_by: string | null; is_deleted: number; version: number; created_at: string; updated_at: string; }

function toDto(r: ReviewRow) { return { id: r.id, bookId: r.book_id, userId: r.user_id, orderId: r.order_id, rating: r.rating, title: r.title, body: r.body, status: r.status, moderatedAt: r.moderated_at, createdAt: r.created_at, updatedAt: r.updated_at }; }

const ListQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), sortBy: z.enum(['createdAt','rating']).default('createdAt'), sortOrder: z.enum(['asc','desc']).default('desc') });
const CreateSchema = z.object({ orderId: z.string().uuid().optional(), rating: z.number().int().min(1).max(5), title: z.string().max(200).nullable().optional(), body: z.string().nullable().optional() });
const UpdateSchema = z.object({ rating: z.number().int().min(1).max(5).optional(), title: z.string().max(200).nullable().optional(), body: z.string().nullable().optional() });
const ModerateSchema = z.object({ status: z.enum(['APPROVED','REJECTED']) });

export function createReviewsRouter(db: DatabaseSync): Router {
  const bookRepo = new BookRepository(db);
  const r = Router({ mergeParams: true });

  function findReview(id: string) { return db.prepare(`SELECT * FROM reviews WHERE id=? AND is_deleted=0`).get(id) as unknown as ReviewRow | undefined; }

  function recomputeRating(bookId: string) {
    const result = db.prepare(`SELECT AVG(rating) as avg, COUNT(*) as cnt FROM reviews WHERE book_id=? AND status='APPROVED' AND is_deleted=0`).get(bookId) as unknown as { avg: number | null; cnt: number };
    bookRepo.updateRating(bookId, +(result.avg ?? 0).toFixed(2), result.cnt);
  }

  // GET /books/:bookId/reviews — GUEST
  r.get('/', optionalAuth, validate(ListQuery, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try {
      const { bookId } = req.params;
      if (!bookRepo.findById(bookId!)) throw new NotFoundError('Book');
      const q = req.query as unknown as z.infer<typeof ListQuery>;
      const sortCol = q.sortBy === 'rating' ? 'rating' : 'created_at';
      const dir = q.sortOrder === 'desc' ? 'DESC' : 'ASC';
      const total = (db.prepare(`SELECT COUNT(*) as cnt FROM reviews WHERE book_id=? AND status='APPROVED' AND is_deleted=0`).get(bookId) as unknown as { cnt: number }).cnt;
      const off = offset(q.page, q.limit);
      const rows = db.prepare(`SELECT * FROM reviews WHERE book_id=? AND status='APPROVED' AND is_deleted=0 ORDER BY ${sortCol} ${dir} LIMIT ? OFFSET ?`).all(bookId, q.limit, off) as unknown as ReviewRow[];
      res.json({ data: rows.map(toDto), meta: paginate(total, q.page, q.limit) });
    } catch(e) { next(e); }
  });

  // POST /books/:bookId/reviews — CUSTOMER
  r.post('/', authenticate, validate(CreateSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      const { bookId } = req.params;
      if (!bookRepo.findById(bookId!)) throw new NotFoundError('Book');
      const b = req.body as z.infer<typeof CreateSchema>;
      // Proof of purchase — if orderId not supplied, find the latest qualifying order automatically
      const purchaseQuery = b.orderId
        ? `SELECT oi.id, o.id as oid FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE oi.book_id=? AND o.user_id=? AND o.id=? AND o.status IN ('CONFIRMED','PROCESSING','SHIPPED','DELIVERED')`
        : `SELECT oi.id, o.id as oid FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE oi.book_id=? AND o.user_id=? AND o.status IN ('CONFIRMED','PROCESSING','SHIPPED','DELIVERED') ORDER BY o.placed_at DESC LIMIT 1`;
      const purchaseArgs = b.orderId ? [bookId, req.user!.sub, b.orderId] : [bookId, req.user!.sub];
      const orderItem = db.prepare(purchaseQuery).get(...(purchaseArgs as Parameters<typeof db.prepare>)) as unknown as { id: string; oid: string } | undefined;
      if (!orderItem) throw new UnprocessableEntityError('You must have purchased this book to review it.');
      const resolvedOrderId = b.orderId ?? orderItem.oid;
      const existing = db.prepare(`SELECT id FROM reviews WHERE book_id=? AND user_id=? AND is_deleted=0`).get(bookId, req.user!.sub) as unknown as { id: string } | undefined;
      if (existing) throw new ConflictError('You have already reviewed this book.');
      const id = randomUUID();
      db.prepare(`INSERT INTO reviews (id, book_id, user_id, order_id, rating, title, body, status, created_by, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?)`).run(id, bookId, req.user!.sub, resolvedOrderId, b.rating, b.title ?? null, b.body ?? null, 'PENDING', req.user!.sub, req.user!.sub);
      res.status(201).json(toDto(findReview(id)!));
    } catch(e) { next(e); }
  });

  // PATCH /books/:bookId/reviews/:reviewId — CUSTOMER
  r.patch('/:reviewId', authenticate, validate(UpdateSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      const review = findReview(req.params['reviewId']!);
      if (!review) throw new NotFoundError('Review');
      if (review.user_id !== req.user!.sub && req.user!.role !== 'ADMIN') throw new ForbiddenError('You can only edit your own reviews.');
      const b = req.body as z.infer<typeof UpdateSchema>;
      const fields: string[] = ['status=?', 'version=version+1', 'updated_by=?'];
      const vals: unknown[] = ['PENDING', req.user!.sub];
      if (b.rating !== undefined) { fields.unshift('rating=?'); vals.unshift(b.rating); }
      if ('title' in b) { fields.splice(fields.length - 2, 0, 'title=?'); vals.splice(vals.length - 2, 0, b.title ?? null); }
      if ('body' in b)  { fields.splice(fields.length - 2, 0, 'body=?');  vals.splice(vals.length - 2, 0, b.body  ?? null); }
      vals.push(review.id);
      db.prepare(`UPDATE reviews SET ${fields.join(',')} WHERE id=?`).run(...(vals as Parameters<typeof db.prepare>));
      res.json(toDto(findReview(review.id)!));
    } catch(e) { next(e); }
  });

  // DELETE /books/:bookId/reviews/:reviewId — CUSTOMER or ADMIN
  r.delete('/:reviewId', authenticate, (req: Request, res: Response, next: NextFunction) => {
    try {
      const review = findReview(req.params['reviewId']!);
      if (!review) throw new NotFoundError('Review');
      if (review.user_id !== req.user!.sub && req.user!.role !== 'ADMIN') throw new ForbiddenError('You can only delete your own reviews.');
      db.prepare(`UPDATE reviews SET is_deleted=1, version=version+1 WHERE id=?`).run(review.id);
      if (review.status === 'APPROVED') recomputeRating(review.book_id);
      res.status(204).send();
    } catch(e) { next(e); }
  });

  // POST /books/:bookId/reviews/:reviewId/moderate — ADMIN
  r.post('/:reviewId/moderate', authenticate, validate(ModerateSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.user!.role !== 'ADMIN') throw new ForbiddenError('ADMIN role required.');
      const review = findReview(req.params['reviewId']!);
      if (!review) throw new NotFoundError('Review');
      const { status } = req.body as z.infer<typeof ModerateSchema>;
      db.prepare(`UPDATE reviews SET status=?, moderated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), moderated_by=?, version=version+1 WHERE id=?`).run(status, req.user!.sub, review.id);
      if (status === 'APPROVED') recomputeRating(review.book_id);
      res.json(toDto(findReview(review.id)!));
    } catch(e) { next(e); }
  });

  return r;
}
