import { getDatabase } from './db/database.js';
import { createSchema } from './db/schema.js';
import { seed }        from './db/seed.js';
import { createApp }   from './app.js';
import { env }         from './config/env.js';

async function main(): Promise<void> {
  // Initialise database
  const db = getDatabase();
  createSchema(db);

  // Auto-seed in development / test
  if (env.NODE_ENV !== 'production') {
    await seed(db);
  }

  const app = createApp(db);

  app.listen(env.PORT, '127.0.0.1', () => {
    console.log(`[server] Bookstore API listening on http://127.0.0.1:${env.PORT}`);
    console.log(`[server] Swagger UI: http://127.0.0.1:${env.PORT}/api-docs`);
    console.log(`[server] Health:     http://127.0.0.1:${env.PORT}/health`);
  });
}

main().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
