import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma, OfferStatus } from '@autocash/database';
import { NotFoundError } from '@autocash/core';
import { OfferGenerator } from '@autocash/offer-generator';

const createOfferSchema = z.object({
  demandId: z.string().optional(),
  title: z.string().min(1),
  description: z.string().min(1),
  budget: z.object({
    min: z.number(),
    max: z.number(),
    currency: z.string().default('USD'),
  }).optional(),
  requirements: z.array(z.string()).optional(),
  templateId: z.string().optional(),
});

export async function offerRoutes(server: FastifyInstance): Promise<void> {
  // List offers
  server.get('/', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const { status, limit = 50, offset = 0 } = request.query as any;

    const where: any = { tenantId };
    if (status) where.status = status;

    const [offers, total] = await Promise.all([
      prisma.offer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.offer.count({ where }),
    ]);

    return { offers, total };
  });

  // Get offer by ID
  server.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const offer = await prisma.offer.findUnique({
      where: { id },
      include: { demand: true, invoice: true },
    });

    if (!offer) {
      throw new NotFoundError('Offer', id);
    }

    return offer;
  });

  // Generate offer
  server.post('/generate', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const body = createOfferSchema.parse(request.body);

    const generator = new OfferGenerator(tenantId);
    const offer = await generator.generateOffer(body);

    // Save to database
    const offerId = await generator.saveOffer(offer, body.demandId);

    return { id: offerId, offer };
  });

  // Create offer directly
  server.post('/', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const body = createOfferSchema.parse(request.body);

    const generator = new OfferGenerator(tenantId);
    const offer = await generator.generateOffer(body);
    const offerId = await generator.saveOffer(offer, body.demandId);

    return { id: offerId, offer };
  });

  // Update offer status
  server.patch('/:id/status', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { status } = request.body as { status: OfferStatus };

    const generator = new OfferGenerator((request.user as any)?.tenantId);
    await generator.updateOfferStatus(id, status);

    return { success: true };
  });

  // Get offer stats
  server.get('/stats/overview', async (request, reply) => {
    const tenantId = (request.user as any)?.tenantId;
    const generator = new OfferGenerator(tenantId);
    return generator.getOfferStats();
  });

  // Create A/B variants
  server.post('/:id/variants', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { count = 2 } = request.body as { count?: number };

    const offer = await prisma.offer.findUnique({ where: { id } });
    if (!offer) {
      throw new NotFoundError('Offer', id);
    }

    const generator = new OfferGenerator((request.user as any)?.tenantId);
    const variants = await generator.createABVariants(offer as any, count);

    return { variants };
  });

  // Generate landing page
  server.get('/:id/landing-page', async (request, reply) => {
    const { id } = request.params as { id: string };

    const offer = await prisma.offer.findUnique({ where: { id } });
    if (!offer) {
      throw new NotFoundError('Offer', id);
    }

    const generator = new OfferGenerator((request.user as any)?.tenantId);
    const html = await generator.generateLandingPage(offer as any);

    reply.type('text/html');
    return html;
  });
}
