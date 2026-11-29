import { DatabaseSync } from 'node:sqlite';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { env } from '../config/env.js';

let _instance: DatabaseSync | null = null;

/**
 * Returns the DatabaseSync singleton.
 * Pass `:memory:` for an in-memory test database.
 */
export function getDatabase(dbPath?: string): DatabaseSync {
  if (_instance) return _instance;
  _instance = createDatabase(dbPath ?? env.DB_PATH);
  return _instance;
}

export function createDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(dbPath);

  // Enable WAL mode for better concurrent read performance
  db.exec('PRAGMA journal_mode = WAL;');
  // Enforce foreign key constraints
  db.exec('PRAGMA foreign_keys = ON;');

  return db;
}

/** For tests only — reset the singleton so each test suite gets a fresh db */
export function resetDatabaseInstance(): void {
  if (_instance) {
    try { _instance.close(); } catch { /* ignore */ }
    _instance = null;
  }
}
