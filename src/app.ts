import express, { Application } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { DatabaseSync } from 'node:sqlite';

import { env } from './config/env.js';
import { getDatabase } from './db/database.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

// Modules
import { createHealthRouter }          from './modules/health/health.routes.js';
import { createAuthRouter }            from './modules/auth/auth.routes.js';
import { createCategoriesRouter }      from './modules/categories/categories.routes.js';
import { createPublishersRouter }      from './modules/publishers/publishers.routes.js';
import { createAuthorsRouter }         from './modules/authors/authors.routes.js';
import { createBooksRouter }           from './modules/books/books.routes.js';
import { createCartRouter }            from './modules/cart/cart.routes.js';
import { createAddressesRouter }       from './modules/addresses/addresses.routes.js';
import { createGiftPointsRouter }      from './modules/gift-points/gift-points.routes.js';
import { createRecommendationsRouter } from './modules/recommendations/recommendations.routes.js';
import { createWishlistRouter }        from './modules/wishlist/wishlist.routes.js';
import { createReviewsRouter }         from './modules/reviews/reviews.routes.js';
import { createOrdersRouter }          from './modules/orders/orders.routes.js';
import { createPaymentsRouter }        from './modules/payments/payments.routes.js';

export function createApp(db?: DatabaseSync): Application {
  const database = db ?? getDatabase();
  const app = express();

  // ── Security / utility middleware ────────────────────────────────────────
  // Disable CSP so Swagger UI assets load in-browser without issues
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }));
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(express.json());
  app.use(cookieParser());

  // ── Swagger UI at /api-docs ──────────────────────────────────────────────
  const openapiPath = resolve(process.cwd(), 'api', 'openapi.yaml');
  let openapiDoc: object;
  try {
    const raw = readFileSync(openapiPath, 'utf8');
    openapiDoc = parseYaml(raw) as object;
  } catch {
    console.warn('[app] Could not load api/openapi.yaml for Swagger UI');
    openapiDoc = {};
  }
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openapiDoc));

  // ── Routes ───────────────────────────────────────────────────────────────
  app.use('/health',                      createHealthRouter(database));

  // Auth
  app.use('/api/v1/auth',                 createAuthRouter(database));

  // Catalogue (GUEST read, ADMIN write)
  app.use('/api/v1/categories',           createCategoriesRouter(database));
  app.use('/api/v1/publishers',           createPublishersRouter(database));
  app.use('/api/v1/authors',              createAuthorsRouter(database));

  // Books with nested reviews route (reviews must be mounted on books router path)
  const booksRouter = createBooksRouter(database);
  booksRouter.use('/:bookId/reviews', createReviewsRouter(database));
  app.use('/api/v1/books',                booksRouter);

  // Customer modules
  app.use('/api/v1/cart',                 createCartRouter(database));
  app.use('/api/v1/addresses',            createAddressesRouter(database));
  app.use('/api/v1/gift-points',          createGiftPointsRouter(database));
  app.use('/api/v1/recommendations',      createRecommendationsRouter(database));
  app.use('/api/v1/wishlist',             createWishlistRouter(database));

  // Transactional
  app.use('/api/v1/orders',               createOrdersRouter(database));
  app.use('/api/v1/payments',             createPaymentsRouter(database));

  // ── 404 and global error handler ─────────────────────────────────────────
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
