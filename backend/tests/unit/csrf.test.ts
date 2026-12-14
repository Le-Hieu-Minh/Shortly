import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { requireCsrfHeaders } from '../../src/common/middleware/csrf.js';
import { buildTestApp } from '../helpers/app.js';

// FRONTEND_URL trong vitest.config.ts là http://localhost:5173.
const appOrigin = 'http://localhost:5173';

const app = buildTestApp((a) => {
  a.post('/cookie-endpoint', requireCsrfHeaders, (_req, res) => {
    res.status(204).end();
  });
});

const post = (headers: Record<string, string>) => {
  const req = request(app).post('/cookie-endpoint');
  for (const [name, value] of Object.entries(headers)) req.set(name, value);
  return req;
};

describe('requireCsrfHeaders', () => {
  it('passes when Origin matches FRONTEND_URL and X-Requested-With is set', async () => {
    const res = await post({ Origin: appOrigin, 'X-Requested-With': 'XMLHttpRequest' });
    expect(res.status).toBe(204);
  });

  it.each([
    ['Origin is missing', { 'X-Requested-With': 'XMLHttpRequest' }],
    [
      'Origin is another site',
      { Origin: 'https://evil.example', 'X-Requested-With': 'XMLHttpRequest' },
    ],
    [
      'Origin differs only by port',
      { Origin: 'http://localhost:5174', 'X-Requested-With': 'XMLHttpRequest' },
    ],
    [
      'Origin is the literal "null" (sandboxed iframe)',
      { Origin: 'null', 'X-Requested-With': 'XMLHttpRequest' },
    ],
    ['X-Requested-With is missing', { Origin: appOrigin }],
    ['X-Requested-With has another value', { Origin: appOrigin, 'X-Requested-With': 'fetch' }],
  ])('returns 403 CSRF_REJECTED when %s', async (_case, headers) => {
    const res = await post(headers);
    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({ code: 'CSRF_REJECTED', requestId: expect.any(String) });
  });
});
