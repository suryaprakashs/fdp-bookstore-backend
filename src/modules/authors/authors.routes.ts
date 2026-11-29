import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { BookRepository } from '../books/books.repository.js';
import { NotFoundError, ConflictError } from '../../utils/errors.js';
import { paginate, offset } from '../../utils/pagination.js';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

interface AuthorRow { id: string; full_name: string; slug: string; bio: string | null; is_deleted: number; version: number; created_at: string; updated_at: string; }

const ListQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), sortBy: z.enum(['fullName']).default('fullName'), sortOrder: z.enum(['asc','desc']).default('asc'), q: z.string().optional() });
const WriteSchema = z.object({ fullName: z.string().min(1).max(200), slug: z.string().min(1).max(220), bio: z.string().nullable().optional() });
const BooksQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), sortBy: z.enum(['price','avgRating','title']).default('title'), sortOrder: z.enum(['asc','desc']).default('asc') });

function toDto(r: AuthorRow) { return { id: r.id, fullName: r.full_name, slug: r.slug, bio: r.bio, createdAt: r.created_at, updatedAt: r.updated_at }; }

export function createAuthorsRouter(db: DatabaseSync): Router {
  const bookRepo = new BookRepository(db);
  const r = Router();

  const findById = (id: string) => db.prepare(`SELECT * FROM authors WHERE id=? AND is_deleted=0`).get(id) as unknown as AuthorRow | undefined;
  const findBySlug = (slug: string) => db.prepare(`SELECT * FROM authors WHERE slug=? AND is_deleted=0`).get(slug) as unknown as AuthorRow | undefined;

  r.get('/', validate(ListQuery, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof ListQuery>;
      const dir = q.sortOrder === 'desc' ? 'DESC' : 'ASC';
      let all: AuthorRow[];
      if (q.q) {
        all = db.prepare(`SELECT * FROM authors WHERE is_deleted=0 AND full_name LIKE ? ORDER BY full_name ${dir}`).all(`%${q.q}%`) as unknown as AuthorRow[];
      } else {
        all = db.prepare(`SELECT * FROM authors WHERE is_deleted=0 ORDER BY full_name ${dir}`).all() as unknown as AuthorRow[];
      }
      const off = offset(q.page, q.limit);
      res.json({ data: all.slice(off, off + q.limit).map(toDto), meta: paginate(all.length, q.page, q.limit) });
    } catch(e) { next(e); }
  });

  r.post('/', authenticate, requireRole('ADMIN'), validate(WriteSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      if (findBySlug(req.body.slug)) throw new ConflictError(`Author with slug '${req.body.slug}' already exists.`);
      const id = randomUUID();
      db.prepare(`INSERT INTO authors (id, full_name, slug, bio, created_by, updated_by) VALUES (?,?,?,?,?,?)`).run(id, req.body.fullName, req.body.slug, req.body.bio ?? null, req.user!.sub, req.user!.sub);
      res.status(201).json(toDto(findById(id)!));
    } catch(e) { next(e); }
  });

  r.get('/:authorId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const aut = findById(req.params['authorId']!);
      if (!aut) throw new NotFoundError('Author');
      res.json(toDto(aut));
    } catch(e) { next(e); }
  });

  r.patch('/:authorId', authenticate, requireRole('ADMIN'), validate(WriteSchema.partial()), (req: Request, res: Response, next: NextFunction) => {
    try {
      const aut = findById(req.params['authorId']!);
      if (!aut) throw new NotFoundError('Author');
      if (req.body.slug && req.body.slug !== aut.slug && findBySlug(req.body.slug)) throw new ConflictError(`Author with slug '${req.body.slug}' exists.`);
      const fields: string[] = [], vals: unknown[] = [];
      if (req.body.fullName) { fields.push('full_name=?'); vals.push(req.body.fullName); }
      if (req.body.slug)     { fields.push('slug=?');      vals.push(req.body.slug); }
      if ('bio' in req.body) { fields.push('bio=?');       vals.push(req.body.bio ?? null); }
      if (fields.length) { fields.push('version=version+1', 'updated_by=?'); vals.push(req.user!.sub, req.params['authorId']); db.prepare(`UPDATE authors SET ${fields.join(',')} WHERE id=?`).run(...(vals as Parameters<typeof db.prepare>)); }
      res.json(toDto(findById(req.params['authorId']!)!));
    } catch(e) { next(e); }
  });

  r.get('/:authorId/books', validate(BooksQuery, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try {
      const aut = findById(req.params['authorId']!);
      if (!aut) throw new NotFoundError('Author');
      const q = req.query as unknown as z.infer<typeof BooksQuery>;
      const sortMap: Record<string,string> = { price: 'b.price', avgRating: 'b.avg_rating', title: 'b.title' };
      const col = sortMap[q.sortBy] ?? 'b.title';
      const dir = q.sortOrder === 'desc' ? 'DESC' : 'ASC';
      const off = offset(q.page, q.limit);
      const total = (db.prepare(`SELECT COUNT(*) as cnt FROM books b JOIN book_authors ba ON ba.book_id=b.id WHERE ba.author_id=? AND b.is_active=1 AND b.is_deleted=0`).get(req.params['authorId']) as unknown as { cnt: number }).cnt;
      const rows = db.prepare(`SELECT b.* FROM books b JOIN book_authors ba ON ba.book_id=b.id WHERE ba.author_id=? AND b.is_active=1 AND b.is_deleted=0 ORDER BY ${col} ${dir} LIMIT ? OFFSET ?`).all(req.params['authorId'], q.limit, off) as unknown as Parameters<typeof bookRepo.toSummaryDto>[0][];
      res.json({ data: rows.map(r => bookRepo.toSummaryDto(r)), meta: paginate(total, q.page, q.limit) });
    } catch(e) { next(e); }
  });

  return r;
}
