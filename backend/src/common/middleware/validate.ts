import type { RequestHandler } from 'express';
import type { z } from 'zod';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

interface RequestSchemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

/**
 * Validate rồi thay body/query/params bằng giá trị đã parse.
 * - params sai (ví dụ `:id` không phải UUID) → `404 NOT_FOUND`: path không trỏ tới resource nào.
 * - body/query sai → ZodError, error handler chuyển thành `400 VALIDATION_ERROR`.
 */
export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, _res, next) => {
    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) throw new AppError(ErrorCode.NotFound, 404, 'Resource not found');
      req.params = result.data as typeof req.params;
    }
    if (schemas.body) req.body = schemas.body.parse(req.body);
    if (schemas.query) {
      // Express 5 khai báo req.query là getter nên phải ghi đè trên chính instance.
      Object.defineProperty(req, 'query', {
        value: schemas.query.parse(req.query),
        writable: true,
        configurable: true,
        enumerable: true,
      });
    }
    next();
  };
}
