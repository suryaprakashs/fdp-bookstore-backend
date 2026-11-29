import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

type Target = 'body' | 'query' | 'params';

/**
 * Returns an Express middleware that validates `req[target]` against the
 * provided Zod schema.  Passes a ZodError to `next()` on failure so the
 * global error handler converts it to a 422 ProblemDetails response.
 */
export function validate(schema: ZodSchema, target: Target = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      next(result.error);
      return;
    }
    // Replace with parsed (coerced/stripped) value
    (req as unknown as Record<string, unknown>)[target] = result.data;
    next();
  };
}
