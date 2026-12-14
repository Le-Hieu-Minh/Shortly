import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError } from '../../src/common/errors/app-error.js';
import { ErrorCode } from '../../src/common/errors/error-codes.js';
import { errorHandler, notFoundHandler } from '../../src/common/middleware/error-handler.js';
import { httpLogger } from '../../src/common/middleware/http-logger.js';
import { validate } from '../../src/common/middleware/validate.js';

function buildApp() {
  const app = express();
  app.use(httpLogger);
  app.use(express.json({ limit: '100kb' }));
  app.post(
    '/items/:id',
    validate({
      params: z.object({ id: z.uuid() }).strict(),
      query: z.object({ page: z.coerce.number().int().min(1).default(1) }).strict(),
      body: z.object({ title: z.string().min(1) }).strict(),
    }),
    (req, res) => {
      res.json({ data: { params: req.params, query: req.query, body: req.body as unknown } });
    },
  );
  app.get('/conflict', () => {
    throw new AppError(ErrorCode.SlugTaken, 409, 'Slug already taken');
  });
  app.get('/boom', () => {
    throw new Error('connect ECONNREFUSED SELECT * FROM users');
  });
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

const itemId = '0193a8f2-7c1e-7d3a-9b2f-1a2b3c4d5e6f';

describe('validate + errorHandler', () => {
  it('passes parsed values to the handler', async () => {
    const res = await request(buildApp()).post(`/items/${itemId}?page=2`).send({ title: 'Hello' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: { params: { id: itemId }, query: { page: 2 }, body: { title: 'Hello' } },
    });
  });

  it.each(['not-a-uuid', '123', '0193a8f2-7c1e-7d3a-9b2f-1a2b3c4d5e6'])(
    'returns 404 NOT_FOUND (not 400) when :id is not a UUID (%s)',
    async (id) => {
      const res = await request(buildApp()).post(`/items/${id}`).send({ title: 'Hello' });
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', message: 'Resource not found' });
      expect(res.body.error.details).toBeUndefined();
    },
  );

  it('returns 400 VALIDATION_ERROR with details and requestId for unknown fields', async () => {
    const res = await request(buildApp())
      .post(`/items/${itemId}`)
      .send({ title: 'Hello', userId: 'x' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: [expect.objectContaining({ code: 'unrecognized_keys' })],
    });
    expect(res.body.error.requestId).toBe(res.headers['x-request-id']);
  });

  it('maps AppError to its status and code', async () => {
    const res = await request(buildApp()).get('/conflict');
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'SLUG_TAKEN', message: 'Slug already taken' });
  });

  it('hides internal error details behind 500 INTERNAL_ERROR', async () => {
    const res = await request(buildApp()).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toMatch(/ECONNREFUSED|SELECT|stack/);
  });

  it('returns 400 for malformed JSON and 413 for oversized bodies', async () => {
    const malformed = await request(buildApp())
      .post(`/items/${itemId}`)
      .set('Content-Type', 'application/json')
      .send('{"title":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');

    const oversized = await request(buildApp())
      .post(`/items/${itemId}`)
      .send({ title: 'x'.repeat(110 * 1024) });
    expect(oversized.status).toBe(413);
  });

  it('returns 404 NOT_FOUND for unknown routes', async () => {
    const res = await request(buildApp()).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('reuses a well-formed X-Request-Id and replaces a malformed one', async () => {
    const reused = await request(buildApp()).get('/nope').set('X-Request-Id', 'abc12345-proxy');
    expect(reused.body.error.requestId).toBe('abc12345-proxy');

    const replaced = await request(buildApp()).get('/nope').set('X-Request-Id', 'bad id<script>');
    expect(replaced.body.error.requestId).not.toBe('bad id<script>');
  });
});
