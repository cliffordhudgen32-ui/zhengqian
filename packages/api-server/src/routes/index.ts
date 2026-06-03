import { FastifyInstance } from 'fastify';
import { authRoutes } from './auth';
import { demandRoutes } from './demands';
import { offerRoutes } from './offers';
import { projectRoutes } from './projects';
import { clientRoutes } from './clients';
import { analyticsRoutes } from './analytics';
import { agentRoutes } from './agents';
import { webhookRoutes } from './webhooks';

export async function registerRoutes(server: FastifyInstance): Promise<void> {
  // Health check
  server.get('/api/v1/health', async () => ({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  }));

  // Register route modules
  await server.register(authRoutes, { prefix: '/api/v1/auth' });
  await server.register(demandRoutes, { prefix: '/api/v1/demands' });
  await server.register(offerRoutes, { prefix: '/api/v1/offers' });
  await server.register(projectRoutes, { prefix: '/api/v1/projects' });
  await server.register(clientRoutes, { prefix: '/api/v1/clients' });
  await server.register(analyticsRoutes, { prefix: '/api/v1/analytics' });
  await server.register(agentRoutes, { prefix: '/api/v1/agents' });
  await server.register(webhookRoutes, { prefix: '/api/v1/webhooks' });
}
