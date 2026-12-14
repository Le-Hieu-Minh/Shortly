import type { AccessTokenClaims } from '../common/security/access-token.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Gắn bởi `requireAuth`; đọc qua `getAuth(req)` thay vì truy cập trực tiếp. */
    auth?: AccessTokenClaims;
  }
}
