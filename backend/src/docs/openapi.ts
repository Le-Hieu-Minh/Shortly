import {
  extendZodWithOpenApi,
  OpenApiGeneratorV31,
  OpenAPIRegistry,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

extendZodWithOpenApi(z);

/** Mọi route đăng ký schema request/response vào đây (rule backend/api-design). */
export const openApiRegistry = new OpenAPIRegistry();

/** Endpoint có `security: [{ [bearerAuth.name]: [] }]` yêu cầu access token (docs/API.md §1). */
export const bearerAuth = openApiRegistry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
});

const dependencyStatus = z.enum(['up', 'down']);
const healthResponse = z
  .object({
    status: z.enum(['ok', 'degraded', 'unavailable']),
    checks: z.object({ database: dependencyStatus, redis: dependencyStatus }),
  })
  .openapi('HealthResponse');

openApiRegistry.registerPath({
  method: 'get',
  path: '/health',
  tags: ['Health'],
  summary: 'Liveness: 200 when the database is up (Redis down → degraded), 503 otherwise',
  responses: {
    200: { description: 'Up', content: { 'application/json': { schema: healthResponse } } },
    503: {
      description: 'Database down',
      content: { 'application/json': { schema: healthResponse } },
    },
  },
});

openApiRegistry.registerPath({
  method: 'get',
  path: '/health/ready',
  tags: ['Health'],
  summary: 'Readiness: 503 when the database or Redis is down',
  responses: {
    200: { description: 'Ready', content: { 'application/json': { schema: healthResponse } } },
    503: { description: 'Not ready', content: { 'application/json': { schema: healthResponse } } },
  },
});

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV31(openApiRegistry.definitions).generateDocument({
    openapi: '3.1.0',
    info: { title: 'Short Link API', version: '1.0.0' },
    servers: [{ url: '/' }],
  });
}
