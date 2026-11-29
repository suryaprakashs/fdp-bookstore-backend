import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { BookRepository } from '../books/books.repository.js';
import { NotFoundError, ConflictError } from '../../utils/errors.js';
import { paginate, offset } from '../../utils/pagination.js';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

interface PubRow { id: string; name: string; slug: string; website: string | null; is_deleted: number; version: number; created_at: string; updated_at: string; }

const ListQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), sortBy: z.enum(['name']).default('name'), sortOrder: z.enum(['asc','desc']).default('asc') });
const WriteSchema = z.object({ name: z.string().min(1).max(200), slug: z.string().min(1).max(220), website: z.string().url().nullable().optional() });
const BooksQuery = z.object({ page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(20), sortBy: z.enum(['price','avgRating','title']).default('title'), sortOrder: z.enum(['asc','desc']).default('asc') });

function toDto(r: PubRow) { return { id: r.id, name: r.name, slug: r.slug, website: r.website, createdAt: r.created_at, updatedAt: r.updated_at }; }

export function createPublishersRouter(db: DatabaseSync): Router {
  const bookRepo = new BookRepository(db);
  const r = Router();

  const findAll = (sortOrder: string) => db.prepare(`SELECT * FROM publishers WHERE is_deleted=0 ORDER BY name ${sortOrder === 'desc' ? 'DESC' : 'ASC'}`).all() as unknown as PubRow[];
  const findById = (id: string) => db.prepare(`SELECT * FROM publishers WHERE id=? AND is_deleted=0`).get(id) as unknown as PubRow | undefined;
  const findBySlug = (slug: string) => db.prepare(`SELECT * FROM publishers WHERE slug=? AND is_deleted=0`).get(slug) as unknown as PubRow | undefined;

  r.get('/', validate(ListQuery, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof ListQuery>;
      const all = findAll(q.sortOrder);
      const p = q.page, l = q.limit, off = offset(p, l);
      res.json({ data: all.slice(off, off + l).map(toDto), meta: paginate(all.length, p, l) });
    } catch(e) { next(e); }
  });

  r.post('/', authenticate, requireRole('ADMIN'), validate(WriteSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      if (findBySlug(req.body.slug)) throw new ConflictError(`Publisher with slug '${req.body.slug}' already exists.`);
      const id = randomUUID();
      db.prepare(`INSERT INTO publishers (id, name, slug, website, created_by, updated_by) VALUES (?,?,?,?,?,?)`).run(id, req.body.name, req.body.slug, req.body.website ?? null, req.user!.sub, req.user!.sub);
      res.status(201).json(toDto(findById(id)!));
    } catch(e) { next(e); }
  });

  r.get('/:publisherId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const pub = findById(req.params['publisherId']!);
      if (!pub) throw new NotFoundError('Publisher');
      res.json(toDto(pub));
    } catch(e) { next(e); }
  });

  r.patch('/:publisherId', authenticate, requireRole('ADMIN'), validate(WriteSchema.partial()), (req: Request, res: Response, next: NextFunction) => {
    try {
      const pub = findById(req.params['publisherId']!);
      if (!pub) throw new NotFoundError('Publisher');
      if (req.body.slug && req.body.slug !== pub.slug && findBySlug(req.body.slug)) throw new ConflictError(`Publisher with slug '${req.body.slug}' exists.`);
      const fields: string[] = [], vals: unknown[] = [];
      if (req.body.name) { fields.push('name=?'); vals.push(req.body.name); }
      if (req.body.slug) { fields.push('slug=?'); vals.push(req.body.slug); }
      if ('website' in req.body) { fields.push('website=?'); vals.push(req.body.website ?? null); }
      if (fields.length) { fields.push('version=version+1', 'updated_by=?'); vals.push(req.user!.sub, req.params['publisherId']); db.prepare(`UPDATE publishers SET ${fields.join(',')} WHERE id=?`).run(...(vals as Parameters<typeof db.prepare>)); }
      res.json(toDto(findById(req.params['publisherId']!)!));
    } catch(e) { next(e); }
  });

  r.get('/:publisherId/books', validate(BooksQuery, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try {
      const pub = findById(req.params['publisherId']!);
      if (!pub) throw new NotFoundError('Publisher');
      const q = req.query as unknown as z.infer<typeof BooksQuery>;
      const sortMap: Record<string,string> = { price: 'b.price', avgRating: 'b.avg_rating', title: 'b.title' };
      const col = sortMap[q.sortBy] ?? 'b.title';
      const dir = q.sortOrder === 'desc' ? 'DESC' : 'ASC';
      const off = offset(q.page, q.limit);
      const total = (db.prepare(`SELECT COUNT(*) as cnt FROM books b WHERE b.publisher_id=? AND b.is_active=1 AND b.is_deleted=0`).get(req.params['publisherId']) as unknown as { cnt: number }).cnt;
      const rows = db.prepare(`SELECT * FROM books b WHERE b.publisher_id=? AND b.is_active=1 AND b.is_deleted=0 ORDER BY ${col} ${dir} LIMIT ? OFFSET ?`).all(req.params['publisherId'], q.limit, off) as unknown as Parameters<typeof bookRepo.toSummaryDto>[0][];
      res.json({ data: rows.map(r => bookRepo.toSummaryDto(r)), meta: paginate(total, q.page, q.limit) });
    } catch(e) { next(e); }
  });

  return r;
}
