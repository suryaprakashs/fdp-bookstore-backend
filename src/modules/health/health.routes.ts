import { Router, Request, Response } from 'express';
import { DatabaseSync } from 'node:sqlite';

export function createHealthRouter(db: DatabaseSync): Router {
  const router = Router();

  /**
   * GET /health
   * Access: GUEST
   */
  router.get('/', (_req: Request, res: Response) => {
    let dbStatus = 'ok';
    try {
      db.prepare('SELECT 1').get();
    } catch {
      dbStatus = 'error';
    }

    const status = dbStatus === 'ok' ? 'ok' : 'degraded';
    res.status(status === 'ok' ? 200 : 503).json({
      status,
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      checks: {
        database: dbStatus,
      },
    });
  });

  return router;
}
