import { FastifyInstance } from 'fastify';
import { GrowthEngine } from '@autocash/growth-engine';

export async function analyticsRoutes(server: FastifyInstance): Promise<void> {
  // Get dashboard data
  server.get('/dashboard', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const growth = new GrowthEngine(tenantId);
    return growth.getDashboardData();
  });

  // Get analytics metrics
  server.get('/metrics', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const growth = new GrowthEngine(tenantId);
    return growth.getAnalytics();
  });

  // Track conversion
  server.post('/conversions', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const { pagePath, conversionType } = request.body as {
      pagePath: string;
      conversionType: string;
    };

    const growth = new GrowthEngine(tenantId);
    await growth.trackConversion(pagePath, conversionType);

    return { success: true };
  });

  // Get content performance
  server.get('/content/performance', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const growth = new GrowthEngine(tenantId);
    return growth['analyticsTracker'].getContentPerformance();
  });
}
