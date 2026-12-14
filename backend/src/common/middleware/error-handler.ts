import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError, type ErrorDetail } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

export const notFoundHandler: RequestHandler = () => {
  throw new AppError(ErrorCode.NotFound, 404, 'Resource not found');
};

/** Lỗi của body-parser có `status` và `type` (ví dụ `entity.too.large`). */
function isClientHttpError(error: unknown): error is { status: number; type: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    'type' in error &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  );
}

/** Nơi duy nhất định dạng response lỗi (rule backend/error-handling). */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  let status: number;
  let code: string;
  let message: string;
  let details: ErrorDetail[] | undefined;

  if (error instanceof AppError) {
    ({ status, code, message, details } = error);
    if (status >= 500) req.log.error({ err: error }, message);
    else if (status === 429) req.log.warn({ code }, message);
  } else if (error instanceof ZodError) {
    status = 400;
    code = ErrorCode.ValidationError;
    message = 'Invalid request data';
    details = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      code: issue.code,
      message: issue.message,
    }));
  } else if (isClientHttpError(error)) {
    status = error.status;
    code = ErrorCode.ValidationError;
    message =
      error.type === 'entity.too.large' ? 'Request body too large' : 'Malformed request body';
    req.log.warn({ type: error.type }, message);
  } else {
    status = 500;
    code = ErrorCode.InternalError;
    message = 'An unexpected error occurred';
    req.log.error({ err: error }, 'unhandled error');
  }

  res.status(status).json({
    error: { code, message, ...(details ? { details } : {}), requestId: req.id },
  });
};
