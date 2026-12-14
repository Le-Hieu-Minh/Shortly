import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../../src/common/security/password.js';

describe('password hashing (Argon2id)', () => {
  it('hashes with Argon2id using the OWASP parameters from SECURITY.md', async () => {
    const hash = await hashPassword('correct horse battery');
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
  });

  it('produces a different hash for the same password (random salt)', async () => {
    const [a, b] = await Promise.all([
      hashPassword('same-password'),
      hashPassword('same-password'),
    ]);
    expect(a).not.toBe(b);
  });

  it('verifies the correct password and rejects a wrong one', async () => {
    const hash = await hashPassword('correct horse battery');
    expect(await verifyPassword(hash, 'correct horse battery')).toBe(true);
    expect(await verifyPassword(hash, 'Correct horse battery')).toBe(false);
  });

  it('returns false for a missing hash (unknown email or Google-only account)', async () => {
    expect(await verifyPassword(null, 'anything')).toBe(false);
  });

  it('returns false instead of throwing when the stored hash is malformed', async () => {
    expect(await verifyPassword('not-an-argon2-hash', 'anything')).toBe(false);
  });
});
