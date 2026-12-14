import { describe, expect, it } from 'vitest';
import { generateOpaqueToken, hashOpaqueToken } from '../../../src/common/security/opaque-token.js';

describe('opaque refresh token', () => {
  it('generates 32 random bytes encoded as 43 base64url characters', () => {
    const token = generateOpaqueToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  });

  it('never repeats a token', () => {
    const tokens = new Set(Array.from({ length: 1000 }, generateOpaqueToken));
    expect(tokens.size).toBe(1000);
  });

  it('hashes to a deterministic 32-byte SHA-256 digest (matches refresh_tokens CHECK)', () => {
    const token = generateOpaqueToken();
    const hash = hashOpaqueToken(token);
    expect(hash).toHaveLength(32);
    expect(hashOpaqueToken(token).equals(hash)).toBe(true);
    expect(hashOpaqueToken(generateOpaqueToken()).equals(hash)).toBe(false);
  });

  it('matches the known SHA-256 test vector', () => {
    expect(hashOpaqueToken('abc').toString('hex')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
