import Fastify, { FastifyInstance, FastifyServerOptions } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import { env } from '@autocash/config';
import { logger } from './logger';

export interface ServerOptions extends FastifyServerOptions {
  enableSwagger?: boolean;
  enableWebSocket?: boolean;
}

export async function createServer(options: ServerOptions = {}): Promise<FastifyInstance> {
  const {
    enableSwagger = env.NODE_ENV === 'development',
    enableWebSocket = true,
    ...fastifyOptions
  } = options;

  const server = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport: env.NODE_ENV === 'development' ? {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss' },
      } : undefined,
    },
    trustProxy: true,
    bodyLimit: 10 * 1024 * 1024, // 10MB
    ...fastifyOptions,
  });

  // Security
  await server.register(helmet, {
    contentSecurityPolicy: env.NODE_ENV === 'production',
  });

  // CORS
  await server.register(cors, {
    origin: [env.FRONTEND_URL, env.API_URL],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Id'],
  });

  // Rate limiting
  await server.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
    keyGenerator: (request) => {
      return request.headers['x-tenant-id'] as string || request.ip;
    },
  });

  // WebSocket
  if (enableWebSocket) {
    await server.register(websocket);
  }

  // Swagger
  if (enableSwagger) {
    const swagger = await import('@fastify/swagger');
    const swaggerUi = await import('@fastify/swagger-ui');
    await server.register(swagger.default, {
      openapi: {
        openapi: '3.0.0',
        info: {
          title: 'AutoCash OS API',
          description: 'AI-Powered Automated Business Empire System',
          version: '1.0.0',
        },
        servers: [
          { url: env.API_URL, description: 'API Server' },
        ],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: 'http',
              scheme: 'bearer',
              bearerFormat: 'JWT',
            },
          },
        },
      },
    });
    await server.register(swaggerUi.default, {
      routePrefix: '/docs',
    });
  }

  // Health check
  server.get('/health', async () => ({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  }));

  // API version prefix
  server.get('/api/v1', async () => ({
    name: 'AutoCash OS API',
    version: '1.0.0',
    description: 'AI-Powered Automated Business Empire System',
  }));

  return server;
}

export default createServer;
