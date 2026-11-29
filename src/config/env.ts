import 'dotenv/config';

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required environment variable: ${key}`);
  return val;
}

function optional(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const env = {
  PORT: parseInt(optional('PORT', '3000'), 10),
  NODE_ENV: optional('NODE_ENV', 'development') as 'development' | 'production' | 'test',
  DB_PATH: optional('DB_PATH', './data/bookstore.db'),
  JWT_SECRET: optional('JWT_SECRET', 'dev-secret-change-in-production-must-be-long-enough'),
  JWT_REFRESH_SECRET: optional('JWT_REFRESH_SECRET', 'dev-refresh-secret-change-in-production-long'),
  JWT_EXPIRES_IN: optional('JWT_EXPIRES_IN', '15m'),
  JWT_REFRESH_EXPIRES_IN: optional('JWT_REFRESH_EXPIRES_IN', '7d'),
  CORS_ORIGIN: optional('CORS_ORIGIN', 'http://localhost:5173'),
} as const;

// In production, enforce actual secrets
if (env.NODE_ENV === 'production') {
  required('JWT_SECRET');
  required('JWT_REFRESH_SECRET');
}
