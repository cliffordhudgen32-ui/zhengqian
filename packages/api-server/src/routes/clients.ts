import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, Channel, ClientStatus } from '@autocash/database';
import { NotFoundError } from '@autocash/core';
import { CRMService } from '@autocash/crm';

const createClientSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  company: z.string().optional(),
  source: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const updateClientSchema = z.object({
  name: z.string().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  company: z.string().optional(),
  status: z.nativeEnum(ClientStatus).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
});

export async function clientRoutes(server: FastifyInstance): Promise<void> {
  // List clients
  server.get('/', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const { status, search, limit = 50, offset = 0 } = request.query as any;

    const where: any = { tenantId };
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { company: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [clients, total] = await Promise.all([
      prisma.client.findMany({
        where,
        include: {
          _count: { select: { projects: true, invoices: true } },
        },
        orderBy: { score: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.client.count({ where }),
    ]);

    return { clients, total };
  });

  // Get client by ID
  server.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const client = await prisma.client.findUnique({
      where: { id },
      include: {
        projects: { orderBy: { createdAt: 'desc' }, take: 5 },
        invoices: { orderBy: { createdAt: 'desc' }, take: 5 },
        conversations: { orderBy: { updatedAt: 'desc' }, take: 5 },
      },
    });

    if (!client) {
      throw new NotFoundError('Client', id);
    }

    return client;
  });

  // Create client
  server.post('/', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const body = createClientSchema.parse(request.body);

    const crm = new CRMService({ tenantId, autoReply: false, autoScoring: true, followUpInterval: 24, maxFollowUps: 3 });
    const clientId = await crm.createClient(body);

    return { id: clientId };
  });

  // Update client
  server.patch('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = updateClientSchema.parse(request.body);

    const crm = new CRMService({ tenantId: (request.user as any)?.tenantId, autoReply: false, autoScoring: true, followUpInterval: 24, maxFollowUps: 3 });
    await crm.updateClient(id, body);

    return { success: true };
  });

  // Search clients
  server.get('/search', async (request, reply) => {
    const { q } = request.query as { q: string };
    const tenantId = (request.user as any)?.tenantId;

    const crm = new CRMService({ tenantId, autoReply: false, autoScoring: true, followUpInterval: 24, maxFollowUps: 3 });
    return crm.searchClients(q);
  });

  // Get CRM stats
  server.get('/stats/overview', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const crm = new CRMService({ tenantId, autoReply: false, autoScoring: true, followUpInterval: 24, maxFollowUps: 3 });
    return crm.getStats();
  });

  // Get lead pipeline
  server.get('/stats/pipeline', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const crm = new CRMService({ tenantId, autoReply: false, autoScoring: true, followUpInterval: 24, maxFollowUps: 3 });
    return crm.getLeadPipeline();
  });

  // Start conversation
  server.post('/:id/conversations', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { channel = 'EMAIL' } = request.body as { channel?: Channel };
    const tenantId = (request.user as any)?.tenantId;

    const crm = new CRMService({ tenantId, autoReply: false, autoScoring: true, followUpInterval: 24, maxFollowUps: 3 });
    const conversationId = await crm.startConversation(id, channel);

    return { id: conversationId };
  });

  // Send message
  server.post('/:id/conversations/:conversationId/messages', async (request, reply) => {
    const { conversationId } = request.params as { conversationId: string };
    const { content } = request.body as { content: string };
    const tenantId = (request.user as any)?.tenantId;

    const crm = new CRMService({ tenantId, autoReply: false, autoScoring: true, followUpInterval: 24, maxFollowUps: 3 });
    const messageId = await crm.sendMessage(conversationId, content);

    return { id: messageId };
  });

  // Get AI response
  server.post('/:id/conversations/:conversationId/ai-response', async (request, reply) => {
    const { conversationId } = request.params as { conversationId: string };
    const tenantId = (request.user as any)?.tenantId;

    const crm = new CRMService({ tenantId, autoReply: false, autoScoring: true, followUpInterval: 24, maxFollowUps: 3 });
    const response = await crm.getAIResponse(conversationId);

    return { response };
  });
}
