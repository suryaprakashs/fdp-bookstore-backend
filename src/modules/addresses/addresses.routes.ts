import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { NotFoundError, ForbiddenError, UnprocessableEntityError } from '../../utils/errors.js';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';

interface AddressRow { id: string; user_id: string; recipient_name: string; line1: string; line2: string | null; city: string; state: string; country: string; postal_code: string; phone: string; is_default: number; is_deleted: number; version: number; created_at: string; updated_at: string; }

function toDto(r: AddressRow) { return { id: r.id, recipientName: r.recipient_name, line1: r.line1, line2: r.line2, city: r.city, state: r.state, country: r.country, postalCode: r.postal_code, phone: r.phone, isDefault: r.is_default === 1, createdAt: r.created_at, updatedAt: r.updated_at }; }

const WriteSchema = z.object({
  recipientName: z.string().min(1).max(200),
  line1: z.string().min(1).max(300),
  line2: z.string().max(300).nullable().optional(),
  city: z.string().min(1).max(100),
  state: z.string().min(1).max(100),
  country: z.string().length(2).default('IN'),
  postalCode: z.string().min(1).max(20),
  phone: z.string().min(1).max(20),
  isDefault: z.boolean().default(false),
});

export function createAddressesRouter(db: DatabaseSync): Router {
  const r = Router();
  r.use(authenticate);

  const findById = (id: string, userId: string) => db.prepare(`SELECT * FROM addresses WHERE id=? AND user_id=? AND is_deleted=0`).get(id, userId) as unknown as AddressRow | undefined;
  const countActive = (userId: string): number => (db.prepare(`SELECT COUNT(*) as cnt FROM addresses WHERE user_id=? AND is_deleted=0`).get(userId) as unknown as { cnt: number }).cnt;

  r.get('/', (req: Request, res: Response, next: NextFunction) => {
    try {
      const rows = db.prepare(`SELECT * FROM addresses WHERE user_id=? AND is_deleted=0 ORDER BY is_default DESC, created_at DESC`).all(req.user!.sub) as unknown as AddressRow[];
      res.json({ data: rows.map(toDto) });
    } catch(e) { next(e); }
  });

  r.post('/', validate(WriteSchema), (req: Request, res: Response, next: NextFunction) => {
    try {
      if (countActive(req.user!.sub) >= 5) throw new UnprocessableEntityError('Maximum of 5 addresses per user. Please delete an existing address first.');
      const id = randomUUID();
      const b = req.body as z.infer<typeof WriteSchema>;
      if (b.isDefault) db.prepare(`UPDATE addresses SET is_default=0 WHERE user_id=? AND is_deleted=0`).run(req.user!.sub);
      db.prepare(`INSERT INTO addresses (id, user_id, recipient_name, line1, line2, city, state, country, postal_code, phone, is_default, created_by, updated_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, req.user!.sub, b.recipientName, b.line1, b.line2 ?? null, b.city, b.state, b.country, b.postalCode, b.phone, b.isDefault ? 1 : 0, req.user!.sub, req.user!.sub);
      res.status(201).json(toDto(findById(id, req.user!.sub)!));
    } catch(e) { next(e); }
  });

  r.get('/:addressId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const addr = findById(req.params['addressId']!, req.user!.sub);
      if (!addr) throw new NotFoundError('Address');
      res.json(toDto(addr));
    } catch(e) { next(e); }
  });

  r.patch('/:addressId', validate(WriteSchema.partial()), (req: Request, res: Response, next: NextFunction) => {
    try {
      const addr = findById(req.params['addressId']!, req.user!.sub);
      if (!addr) throw new NotFoundError('Address');
      const b = req.body as Partial<z.infer<typeof WriteSchema>>;
      const fields: string[] = [], vals: unknown[] = [];
      const map: Record<string,string> = { recipientName:'recipient_name', line1:'line1', line2:'line2', city:'city', state:'state', country:'country', postalCode:'postal_code', phone:'phone' };
      for (const [k, col] of Object.entries(map)) { if (k in b) { fields.push(`${col}=?`); vals.push((b as Record<string,unknown>)[k] ?? null); } }
      if (b.isDefault !== undefined) { fields.push('is_default=?'); vals.push(b.isDefault ? 1 : 0); if (b.isDefault) db.prepare(`UPDATE addresses SET is_default=0 WHERE user_id=? AND is_deleted=0`).run(req.user!.sub); }
      if (fields.length) { fields.push('version=version+1', 'updated_by=?'); vals.push(req.user!.sub, req.params['addressId']); db.prepare(`UPDATE addresses SET ${fields.join(',')} WHERE id=?`).run(...(vals as Parameters<typeof db.prepare>)); }
      res.json(toDto(findById(req.params['addressId']!, req.user!.sub)!));
    } catch(e) { next(e); }
  });

  r.delete('/:addressId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const addr = findById(req.params['addressId']!, req.user!.sub);
      if (!addr) throw new NotFoundError('Address');
      db.prepare(`UPDATE addresses SET is_deleted=1, version=version+1 WHERE id=?`).run(req.params['addressId']);
      res.status(204).send();
    } catch(e) { next(e); }
  });

  r.post('/:addressId/set-default', (req: Request, res: Response, next: NextFunction) => {
    try {
      const addr = findById(req.params['addressId']!, req.user!.sub);
      if (!addr) throw new NotFoundError('Address');
      db.prepare(`UPDATE addresses SET is_default=0 WHERE user_id=? AND is_deleted=0`).run(req.user!.sub);
      db.prepare(`UPDATE addresses SET is_default=1, version=version+1 WHERE id=?`).run(req.params['addressId']);
      res.json(toDto(findById(req.params['addressId']!, req.user!.sub)!));
    } catch(e) { next(e); }
  });

  return r;
}
