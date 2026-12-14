import type { ErrorCode } from './error-codes.js';

export interface ErrorDetail {
  path: string;
  code: string;
  message: string;
}

/** Lỗi nghiệp vụ; error handler chuyển thành `{ error: { code, message, details?, requestId } }`. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly status: number,
    message: string,
    readonly details?: ErrorDetail[],
    /** `cause` giữ lỗi gốc để log; không bao giờ được trả về client. */
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'AppError';
  }
}
