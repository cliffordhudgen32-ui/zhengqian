import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, DemandStatus, DemandSource } from '@autocash/database';
import { NotFoundError, ValidationError } from '@autocash/core';
import { DemandHunter } from '@autocash/demand-hunter';

const querySchema = z.object({
  status: z.nativeEnum(DemandStatus).optional(),
  source: z.nativeEnum(DemandSource).optional(),
  minValueScore: z.coerce.number().optional(),
  limit: z.coerce.number().default(50),
  offset: z.coerce.number().default(0),
});

export async function demandRoutes(server: FastifyInstance): Promise<void> {
  // List demands
  server.get('/', async (request, reply) => {
    const query = querySchema.parse(request.query);
    const tenantId = (request.user as any)?.tenantId;

    const where: any = { tenantId };
    if (query.status) where.status = query.status;
    if (query.source) where.source = query.source;
    if (query.minValueScore) where.valueScore = { gte: query.minValueScore };

    const [demands, total] = await Promise.all([
      prisma.demand.findMany({
        where,
        orderBy: { valueScore: 'desc' },
        take: query.limit,
        skip: query.offset,
      }),
      prisma.demand.count({ where }),
    ]);

    return { demands, total, limit: query.limit, offset: query.offset };
  });

  // Get demand by ID
  server.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const demand = await prisma.demand.findUnique({
      where: { id },
      include: { offers: true },
    });

    if (!demand) {
      throw new NotFoundError('Demand', id);
    }

    return demand;
  });

  // Trigger manual scan
  server.post('/scan', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const { sources, keywords } = request.body as {
      sources?: DemandSource[];
      keywords?: string[];
    };

    const hunter = new DemandHunter({
      tenantId,
      scrapers: (sources || [DemandSource.REDDIT]).map((source) => ({
        source,
        enabled: true,
        interval: 300000,
        maxResults: 50,
        keywords: keywords || ['freelance', 'project', 'hire'],
      })),
      autoAnalyze: true,
      autoContact: false,
      minValueScore: 30,
      maxConcurrent: 5,
    });

    // Start scan in background
    hunter.start().catch(console.error);

    return { message: 'Scan started', sources: sources || [DemandSource.REDDIT] };
  });

  // Update demand status
  server.patch('/:id/status', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { status } = request.body as { status: DemandStatus };

    const demand = await prisma.demand.update({
      where: { id },
      data: { status },
    });

    return demand;
  });

  // Get demand stats
  server.get('/stats/overview', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;

    const stats = await prisma.demand.groupBy({
      by: ['status'],
      where: { tenantId },
      _count: true,
    });

    const totalValue = await prisma.demand.aggregate({
      where: { tenantId },
      _avg: { valueScore: true },
      _sum: { valueScore: true },
    });

    return {
      byStatus: stats.reduce((acc, s) => ({ ...acc, [s.status]: s._count }), {}),
      total: stats.reduce((sum, s) => sum + s._count, 0),
      avgValueScore: totalValue._avg.valueScore || 0,
    };
  });
}
