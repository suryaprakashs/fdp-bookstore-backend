import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, ProblemDetails } from '../utils/errors.js';
import { env } from '../config/env.js';

/**
 * Global Express error handler.
 * Converts AppError, ZodError, SyntaxError (invalid JSON), and unknown
 * errors into RFC 7807 ProblemDetails responses.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const instance = req.originalUrl;

  // ── AppError (our own hierarchy) ─────────────────────────────────────────
  if (err instanceof AppError) {
    res
      .status(err.statusCode)
      .contentType('application/problem+json')
      .json(err.toProblemDetails(instance));
    return;
  }

  // ── ZodError → 422 ──────────────────────────────────────────────────────
  if (err instanceof ZodError) {
    const fieldErrors = err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message,
    }));
    const pd: ProblemDetails = {
      type: 'https://bookstore.in/problems/validation-error',
      title: 'Validation Error',
      status: 422,
      detail: 'One or more fields failed validation.',
      instance,
      errors: fieldErrors,
    };
    res.status(422).contentType('application/problem+json').json(pd);
    return;
  }

  // ── SyntaxError from JSON.parse (invalid request body) ──────────────────
  if (err instanceof SyntaxError && 'body' in err) {
    const pd: ProblemDetails = {
      type: 'https://bookstore.in/problems/bad-request',
      title: 'Bad Request',
      status: 400,
      detail: 'Request body contains invalid JSON.',
      instance,
    };
    res.status(400).contentType('application/problem+json').json(pd);
    return;
  }

  // ── Unexpected / unknown error ───────────────────────────────────────────
  if (env.NODE_ENV !== 'production' && err instanceof Error) {
    console.error('[error]', err.stack);
  } else {
    console.error('[error] Unhandled exception');
  }

  const pd: ProblemDetails = {
    type: 'https://bookstore.in/problems/internal-error',
    title: 'Internal Server Error',
    status: 500,
    detail: env.NODE_ENV === 'production'
      ? 'An unexpected error occurred. Please retry.'
      : (err instanceof Error ? err.message : String(err)),
    instance,
  };
  res.status(500).contentType('application/problem+json').json(pd);
}

/**
 * 404 handler — must be registered after all routes.
 */
export function notFoundHandler(req: Request, res: Response): void {
  const pd: ProblemDetails = {
    type: 'https://bookstore.in/problems/not-found',
    title: 'Not Found',
    status: 404,
    detail: `The route ${req.method} ${req.originalUrl} does not exist.`,
    instance: req.originalUrl,
  };
  res.status(404).contentType('application/problem+json').json(pd);
}
