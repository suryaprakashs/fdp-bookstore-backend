import { Router } from 'express';
import { DatabaseSync } from 'node:sqlite';
import { AuthRepository } from './auth.repository.js';
import { AuthService }    from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { validate }       from '../../middleware/validate.js';
import { authenticate }   from '../../middleware/auth.js';
import { RegisterSchema, LoginSchema } from './auth.schemas.js';

export function createAuthRouter(db: DatabaseSync): Router {
  const repo       = new AuthRepository(db);
  const service    = new AuthService(repo);
  const controller = new AuthController(service);

  const router = Router();

  // POST /api/v1/auth/register  — GUEST
  router.post('/register', validate(RegisterSchema), controller.register);

  // POST /api/v1/auth/login     — GUEST
  router.post('/login', validate(LoginSchema), controller.login);

  // POST /api/v1/auth/refresh   — GUEST (cookie acts as credential)
  router.post('/refresh', controller.refresh);

  // POST /api/v1/auth/logout    — CUSTOMER
  router.post('/logout', authenticate, controller.logout);

  // GET  /api/v1/auth/me        — CUSTOMER
  router.get('/me', authenticate, controller.me);

  return router;
}
