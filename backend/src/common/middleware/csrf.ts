import type { RequestHandler } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

const allowedOrigin = new URL(env.FRONTEND_URL).origin;

/**
 * Chống CSRF cho endpoint xác thực bằng cookie (`/auth/refresh`, `/auth/logout`), docs/SECURITY.md §3:
 * `Origin` phải đúng origin của app **và** có `X-Requested-With: XMLHttpRequest`. Thiếu `Origin`
 * cũng bị từ chối: trình duyệt luôn gửi `Origin` với POST từ `fetch`/XHR.
 * Không dùng cho OAuth callback (điều hướng toàn trang từ Google): callback được bảo vệ bằng `state`.
 */
export const requireCsrfHeaders: RequestHandler = (req, _res, next) => {
  if (req.get('origin') !== allowedOrigin || req.get('x-requested-with') !== 'XMLHttpRequest') {
    throw new AppError(ErrorCode.CsrfRejected, 403, 'Request rejected');
  }
  next();
};
