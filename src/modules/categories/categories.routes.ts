import { Router } from 'express';
import { Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { CategoryRepository } from './categories.repository.js';
import { CategoryService } from './categories.service.js';
import { BookRepository } from '../books/books.repository.js';
import { validate } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { CategoryCreateSchema, CategoryUpdateSchema, CategoryBooksQuerySchema } from './categories.schemas.js';

export function createCategoriesRouter(db: DatabaseSync): Router {
  const repo = new CategoryRepository(db);
  const bookRepo = new BookRepository(db);
  const svc = new CategoryService(repo, bookRepo);
  const r = Router();

  r.get('/', (_req, res: Response, next: NextFunction) => {
    try { res.json({ data: svc.listAll() }); } catch(e) { next(e); }
  });

  r.get('/tree', (_req, res: Response, next: NextFunction) => {
    try { res.json({ data: svc.getTree() }); } catch(e) { next(e); }
  });

  r.get('/:categoryId', (req: Request, res: Response, next: NextFunction) => {
    try { res.json(svc.getById(req.params['categoryId']!)); } catch(e) { next(e); }
  });

  r.get('/:categoryId/books', validate(CategoryBooksQuerySchema, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = svc.listBooksByCategory(req.params['categoryId']!, req.query as unknown as Parameters<typeof svc.listBooksByCategory>[1]);
      res.json(result);
    } catch(e) { next(e); }
  });

  r.post('/', authenticate, requireRole('ADMIN'), validate(CategoryCreateSchema), (req: Request, res: Response, next: NextFunction) => {
    try { res.status(201).json(svc.create(req.body, req.user!.sub)); } catch(e) { next(e); }
  });

  r.patch('/:categoryId', authenticate, requireRole('ADMIN'), validate(CategoryUpdateSchema), (req: Request, res: Response, next: NextFunction) => {
    try { res.json(svc.update(req.params['categoryId']!, req.body, req.user!.sub)); } catch(e) { next(e); }
  });

  r.delete('/:categoryId', authenticate, requireRole('ADMIN'), (req: Request, res: Response, next: NextFunction) => {
    try { svc.softDelete(req.params['categoryId']!); res.status(204).send(); } catch(e) { next(e); }
  });

  return r;
}
