import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, WebhookStatus } from '@autocash/database';
import { NotFoundError } from '@autocash/core';
import crypto from 'crypto';

const createWebhookSchema = z.object({
  url: z.string().url(),
  events: z.array(z.string()),
  secret: z.string().optional(),
});

export async function webhookRoutes(server: FastifyInstance): Promise<void> {
  // List webhooks
  server.get('/', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;

    const webhooks = await prisma.webhook.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });

    return { webhooks };
  });

  // Create webhook
  server.post('/', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const body = createWebhookSchema.parse(request.body);

    const webhook = await prisma.webhook.create({
      data: {
        tenantId,
        url: body.url,
        events: body.events,
        secret: body.secret || crypto.randomBytes(32).toString('hex'),
      },
    });

    return webhook;
  });

  // Delete webhook
  server.delete('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    await prisma.webhook.delete({ where: { id } });

    return { success: true };
  });

  // Test webhook
  server.post('/:id/test', async (request, reply) => {
    const { id } = request.params as { id: string };

    const webhook = await prisma.webhook.findUnique({ where: { id } });
    if (!webhook) {
      throw new NotFoundError('Webhook', id);
    }

    // Send test event
    try {
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Event': 'test',
          'X-Webhook-Secret': webhook.secret,
        },
        body: JSON.stringify({
          event: 'test',
          timestamp: new Date().toISOString(),
          data: { message: 'This is a test webhook event' },
        }),
      });

      await prisma.webhook.update({
        where: { id },
        data: {
          lastTriggeredAt: new Date(),
          lastStatus: response.status,
          failureCount: response.ok ? 0 : { increment: 1 },
        },
      });

      return { success: response.ok, status: response.status };
    } catch (error) {
      await prisma.webhook.update({
        where: { id },
        data: {
          lastTriggeredAt: new Date(),
          lastStatus: 0,
          failureCount: { increment: 1 },
        },
      });

      return { success: false, error: (error as Error).message };
    }
  });
}
