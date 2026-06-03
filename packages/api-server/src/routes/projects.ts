import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, ProjectStatus, ProjectType } from '@autocash/database';
import { NotFoundError } from '@autocash/core';
import { ProductionEngine } from '@autocash/production-engine';

const createProjectSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  type: z.nativeEnum(ProjectType),
  clientId: z.string().optional(),
  offerId: z.string().optional(),
  requirements: z.array(z.string()).optional(),
  timeline: z.string().optional(),
  budget: z.number().optional(),
});

export async function projectRoutes(server: FastifyInstance): Promise<void> {
  // List projects
  server.get('/', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const { status, type, limit = 50, offset = 0 } = request.query as any;

    const where: any = { tenantId };
    if (status) where.status = status;
    if (type) where.type = type;

    const [projects, total] = await Promise.all([
      prisma.project.findMany({
        where,
        include: {
          client: { select: { id: true, name: true } },
          _count: { select: { tasks: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.project.count({ where }),
    ]);

    return { projects, total };
  });

  // Get project by ID
  server.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        client: true,
        tasks: { orderBy: { createdAt: 'asc' } },
        artifacts: true,
      },
    });

    if (!project) {
      throw new NotFoundError('Project', id);
    }

    return project;
  });

  // Create project
  server.post('/', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const body = createProjectSchema.parse(request.body);

    const engine = new ProductionEngine(tenantId);
    const projectId = await engine.createProject({
      ...body,
      tenantId,
      requirements: body.requirements || [],
    });

    return { id: projectId };
  });

  // Start project
  server.post('/:id/start', async (request, reply) => {
    const { id } = request.params as { id: string };
    const tenantId = (request.user as any)?.tenantId;

    const engine = new ProductionEngine(tenantId);
    await engine.startProject(id);

    return { success: true };
  });

  // Pause project
  server.post('/:id/pause', async (request, reply) => {
    const { id } = request.params as { id: string };
    const tenantId = (request.user as any)?.tenantId;

    const engine = new ProductionEngine(tenantId);
    await engine.pauseProject(id);

    return { success: true };
  });

  // Complete project
  server.post('/:id/complete', async (request, reply) => {
    const { id } = request.params as { id: string };
    const tenantId = (request.user as any)?.tenantId;

    const engine = new ProductionEngine(tenantId);
    await engine.completeProject(id);

    return { success: true };
  });

  // Get project status
  server.get('/:id/status', async (request, reply) => {
    const { id } = request.params as { id: string };
    const tenantId = (request.user as any)?.tenantId;

    const engine = new ProductionEngine(tenantId);
    return engine.getProjectStatus(id);
  });

  // Get production metrics
  server.get('/stats/overview', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const engine = new ProductionEngine(tenantId);
    return engine.getMetrics();
  });
}
