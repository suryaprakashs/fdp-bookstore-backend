import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { BookRepository } from './books.repository.js';
import { BookService } from './books.service.js';
import { validate } from '../../middleware/validate.js';
import { authenticate, optionalAuth, requireRole } from '../../middleware/auth.js';
import { BooksListQuerySchema, BookCreateSchema, BookUpdateSchema } from './books.schemas.js';

export function createBooksRouter(db: DatabaseSync): Router {
  const repo = new BookRepository(db);
  const svc = new BookService(repo);
  const r = Router();

  r.get('/', validate(BooksListQuerySchema, 'query'), (req: Request, res: Response, next: NextFunction) => {
    try { res.json(svc.list(req.query as unknown as Parameters<typeof svc.list>[0])); } catch(e) { next(e); }
  });

  r.post('/', authenticate, requireRole('ADMIN'), validate(BookCreateSchema), (req: Request, res: Response, next: NextFunction) => {
    try { res.status(201).json(svc.create(req.body, req.user!.sub)); } catch(e) { next(e); }
  });

  r.get('/:bookId', optionalAuth, (req: Request, res: Response, next: NextFunction) => {
    try { res.json(svc.getById(req.params['bookId']!)); } catch(e) { next(e); }
  });

  r.patch('/:bookId', authenticate, requireRole('ADMIN'), validate(BookUpdateSchema), (req: Request, res: Response, next: NextFunction) => {
    try { res.json(svc.update(req.params['bookId']!, req.body, req.user!.sub)); } catch(e) { next(e); }
  });

  r.delete('/:bookId', authenticate, requireRole('ADMIN'), (req: Request, res: Response, next: NextFunction) => {
    try { svc.softDelete(req.params['bookId']!); res.status(204).send(); } catch(e) { next(e); }
  });

  r.get('/:bookId/related', (req: Request, res: Response, next: NextFunction) => {
    try { res.json(svc.getRelated(req.params['bookId']!)); } catch(e) { next(e); }
  });

  return r;
}
