import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { UnauthorizedError, ForbiddenError } from '../utils/errors.js';

export type UserRole = 'GUEST' | 'CUSTOMER' | 'ADMIN';

export interface JwtPayload {
  sub: string;      // user id
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

// Extend Express Request so downstream handlers can read req.user
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7);
}

function verifyToken(token: string): JwtPayload {
  try {
    return jwt.verify(token, env.JWT_SECRET) as JwtPayload;
  } catch {
    throw new UnauthorizedError('Access token is invalid or has expired.');
  }
}

/**
 * Requires a valid Bearer JWT.  Sets req.user on success.
 * Throws 401 if missing or invalid.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next(new UnauthorizedError('Authorization header with Bearer token is required.'));
    return;
  }
  try {
    req.user = verifyToken(token);
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Optionally parses a Bearer JWT if present, but does NOT fail for GUEST access.
 * Sets req.user if the token is valid.
 */
export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    req.user = verifyToken(token);
  } catch {
    // Invalid token on optional route — treat as guest, don't error
  }
  next();
}

/**
 * RBAC middleware.  Must be called after `authenticate`.
 * Usage: router.get('/admin-only', authenticate, requireRole('ADMIN'), handler)
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError(`Requires one of roles: ${roles.join(', ')}.`));
      return;
    }
    next();
  };
}
