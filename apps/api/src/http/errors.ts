import type { ErrorBody, ErrorCode } from "@roost/contracts";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { logger } from "./logger.ts";

const STATUS: Record<ErrorCode, ContentfulStatusCode> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  payload_too_large: 413,
  rate_limited: 429,
  internal: 500,
  unavailable: 503,
  upstream_error: 502,
};

/** Throw this from any handler; `onError` turns it into the standard error body. */
export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export function errorResponse(c: Context, code: ErrorCode, message: string) {
  const body: ErrorBody = { error: { code, message } };
  return c.json(body, STATUS[code]);
}

const BY_STATUS = new Map(Object.entries(STATUS).map(([code, status]) => [status as number, code as ErrorCode]));

/** The code and message to answer with, or null for a bug or an outage. */
function expected(err: Error): { code: ErrorCode; message: string } | null {
  if (err instanceof AppError) return { code: err.code, message: err.message };
  // Hono's own middleware (csrf, body limit…) throws these; keep their status instead of a 500.
  const known = err instanceof HTTPException && err.status < 500 ? BY_STATUS.get(err.status) : undefined;
  return known ? { code: known, message: err.message || "Request refused" } : null;
}

export function onError(err: Error, c: Context) {
  const answer = expected(err);
  if (answer) return errorResponse(c, answer.code, answer.message);
  logger.error({ err, requestId: c.get("requestId") }, "unhandled error");
  return errorResponse(c, "internal", "Something went wrong");
}

/**
 * For routes that handle emails or link tokens: a database error's message quotes the query's
 * values, so only the kind of error is logged.
 */
export function onPrivateError(err: Error, c: Context) {
  const answer = expected(err);
  if (answer) return errorResponse(c, answer.code, answer.message);
  logger.error({ err: err.name, requestId: c.get("requestId") }, "unhandled error");
  return errorResponse(c, "internal", "Something went wrong");
}
