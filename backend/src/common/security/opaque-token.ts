import { createHash, randomBytes } from 'node:crypto';

const TOKEN_BYTES = 32;

/** Token ngẫu nhiên 32 byte dạng base64url (43 ký tự), dùng làm refresh token. */
export function generateOpaqueToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

/**
 * SHA-256 của token (32 byte) để lưu DB (`refresh_tokens.token_hash`); DB không bao giờ chứa
 * token gốc. Token đã có 256 bit entropy nên không cần salt hay hàm hash chậm.
 */
export function hashOpaqueToken(token: string): Buffer {
  return createHash('sha256').update(token, 'utf8').digest();
}
