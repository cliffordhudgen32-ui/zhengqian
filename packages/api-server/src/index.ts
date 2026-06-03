import { createServer, errorHandler } from '@autocash/core';
import { loadEnv } from '@autocash/config';
import { connectDatabase } from '@autocash/database';
import { getRedisConnection } from '@autocash/queue';
import { logger } from '@autocash/core';
import { registerRoutes } from './routes';

async function bootstrap(): Promise<void> {
  // Load environment variables
  const env = loadEnv();

  // Connect to database
  await connectDatabase();

  // Connect to Redis
  getRedisConnection();

  // Create Fastify server
  const server = await createServer({
    enableSwagger: env.NODE_ENV === 'development',
    enableWebSocket: true,
  });

  // Register error handler
  server.setErrorHandler(errorHandler);

  // Register API routes
  await registerRoutes(server);

  // Start server
  try {
    await server.listen({ port: env.PORT, host: env.HOST });
    logger.info(`🚀 AutoCash OS API running on http://${env.HOST}:${env.PORT}`);
    logger.info(`📚 Swagger docs available at http://${env.HOST}:${env.PORT}/docs`);
  } catch (error) {
    logger.error(error, 'Failed to start server');
    process.exit(1);
  }

  // Graceful shutdown
  const shutdown = async () => {
    logger.info('Shutting down...');
    await server.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((error) => {
  logger.error(error, 'Fatal error during bootstrap');
  process.exit(1);
});
