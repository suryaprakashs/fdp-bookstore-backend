/**
 * RFC 7807 Problem Details error hierarchy.
 *
 * All errors extend AppError, which serialises to the ProblemDetails schema
 * defined in api/openapi.yaml#/components/schemas/ProblemDetails.
 */

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: Array<{ field: string; message: string }>;
}

const BASE_URI = 'https://bookstore.in/problems';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly type: string;
  public readonly title: string;
  public readonly detail?: string;
  public readonly errors?: Array<{ field: string; message: string }>;

  constructor(
    statusCode: number,
    slug: string,
    title: string,
    detail?: string,
    errors?: Array<{ field: string; message: string }>,
  ) {
    super(detail ?? title);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.type = `${BASE_URI}/${slug}`;
    this.title = title;
    this.detail = detail;
    this.errors = errors;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  toProblemDetails(instance?: string): ProblemDetails {
    const pd: ProblemDetails = {
      type: this.type,
      title: this.title,
      status: this.statusCode,
    };
    if (this.detail) pd.detail = this.detail;
    if (instance)   pd.instance = instance;
    if (this.errors?.length) pd.errors = this.errors;
    return pd;
  }
}

// ── 400 Bad Request ──────────────────────────────────────────────────────────
export class BadRequestError extends AppError {
  constructor(detail?: string, errors?: Array<{ field: string; message: string }>) {
    super(400, 'bad-request', 'Bad Request', detail ?? 'The request is malformed.', errors);
    this.name = 'BadRequestError';
  }
}

// ── 401 Unauthorized ─────────────────────────────────────────────────────────
export class UnauthorizedError extends AppError {
  constructor(detail = 'Access token is missing or has expired.') {
    super(401, 'unauthorized', 'Unauthorized', detail);
    this.name = 'UnauthorizedError';
  }
}

// ── 403 Forbidden ────────────────────────────────────────────────────────────
export class ForbiddenError extends AppError {
  constructor(detail = 'You do not have permission to perform this action.') {
    super(403, 'forbidden', 'Forbidden', detail);
    this.name = 'ForbiddenError';
  }
}

// ── 404 Not Found ────────────────────────────────────────────────────────────
export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(404, 'not-found', 'Not Found', `${resource} not found.`);
    this.name = 'NotFoundError';
  }
}

// ── 409 Conflict ─────────────────────────────────────────────────────────────
export class ConflictError extends AppError {
  constructor(detail = 'A conflict occurred with the current state of the resource.') {
    super(409, 'conflict', 'Conflict', detail);
    this.name = 'ConflictError';
  }
}

// ── 422 Unprocessable Entity ─────────────────────────────────────────────────
export class UnprocessableEntityError extends AppError {
  constructor(detail: string, errors?: Array<{ field: string; message: string }>) {
    super(422, 'validation-error', 'Validation Error', detail, errors);
    this.name = 'UnprocessableEntityError';
  }
}

// ── 500 Internal Server Error ────────────────────────────────────────────────
export class InternalServerError extends AppError {
  constructor(detail = 'An unexpected error occurred. Please retry.') {
    super(500, 'internal-error', 'Internal Server Error', detail);
    this.name = 'InternalServerError';
  }
}
