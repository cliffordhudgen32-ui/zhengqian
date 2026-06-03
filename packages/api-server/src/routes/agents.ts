import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AgentOrchestrator } from '@autocash/ai';
import { prisma } from '@autocash/database';

const runAgentSchema = z.object({
  role: z.enum([
    'demand-hunter',
    'offer-generator',
    'content-writer',
    'client-handler',
    'delivery-agent',
    'growth-agent',
  ]),
  task: z.object({
    type: z.string(),
    input: z.record(z.unknown()),
    context: z.record(z.unknown()).optional(),
  }),
});

export async function agentRoutes(server: FastifyInstance): Promise<void> {
  // Run agent task
  server.post('/run', async (request, reply) => {
    const body = runAgentSchema.parse(request.body);
    const tenantId = (request.user as any)?.tenantId;

    const orchestrator = new AgentOrchestrator();
    const result = await orchestrator.executeTask(body.role as any, {
      id: `api-${Date.now()}`,
      ...body.task,
    });

    // Log the agent run
    await prisma.agentRun.create({
      data: {
        tenantId,
        agentType: body.role.toUpperCase().replace('-', '_') as any,
        status: result.status === 'success' ? 'COMPLETED' : 'FAILED',
        input: body.task as any,
        output: result.output as any,
        error: result.error,
        tokensUsed: result.metadata.tokensUsed,
        costUsd: result.metadata.costUsd,
        durationMs: result.metadata.durationMs,
      },
    });

    return result;
  });

  // Get agent run history
  server.get('/runs', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const { role, limit = 50, offset = 0 } = request.query as any;

    const where: any = { tenantId };
    if (role) where.agentType = role.toUpperCase().replace('-', '_');

    const runs = await prisma.agentRun.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });

    return { runs };
  });

  // Get agent stats
  server.get('/stats', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;

    const stats = await prisma.agentRun.groupBy({
      by: ['agentType', 'status'],
      where: { tenantId },
      _count: true,
      _sum: { tokensUsed: true, costUsd: true },
    });

    return { stats };
  });
}
