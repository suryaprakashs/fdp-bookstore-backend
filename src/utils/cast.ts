/**
 * Type-cast helpers for node:sqlite result rows and Express query params.
 * node:sqlite returns `Record<string, SQLOutputValue>` from .all()/.get().
 * We double-cast via `unknown` to our typed interfaces.
 */
export function rows<T>(result: unknown): T[] {
  return result as T[];
}

export function row<T>(result: unknown): T | undefined {
  return result as T | undefined;
}

export function qp<T>(query: unknown): T {
  return query as T;
}
