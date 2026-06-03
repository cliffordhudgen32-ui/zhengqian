import { v4 as uuid } from 'uuid';
import { PrismaClient, DemandSource, ProjectType, OfferStatus } from '@prisma/client';
import { testUtils } from './utils';

export class TestFactory {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async createTenant(overrides?: Partial<any>): Promise<any> {
    return this.prisma.tenant.create({
      data: {
        name: overrides?.name || `Test Tenant ${testUtils.generateString(4)}`,
        slug: overrides?.slug || `test-tenant-${testUtils.generateString(4)}`,
        plan: overrides?.plan || 'PRO',
        ...overrides,
      },
    });
  }

  async createUser(tenantId: string, overrides?: Partial<any>): Promise<any> {
    return this.prisma.user.create({
      data: {
        tenantId,
        email: overrides?.email || testUtils.generateEmail(),
        name: overrides?.name || `Test User ${testUtils.generateString(4)}`,
        role: overrides?.role || 'MEMBER',
        ...overrides,
      },
    });
  }

  async createClient(tenantId: string, overrides?: Partial<any>): Promise<any> {
    return this.prisma.client.create({
      data: {
        tenantId,
        name: overrides?.name || `Client ${testUtils.generateString(4)}`,
        email: overrides?.email || testUtils.generateEmail(),
        company: overrides?.company || `Company ${testUtils.generateString(4)}`,
        status: overrides?.status || 'LEAD',
        ...overrides,
      },
    });
  }

  async createDemand(tenantId: string, overrides?: Partial<any>): Promise<any> {
    return this.prisma.demand.create({
      data: {
        tenantId,
        source: overrides?.source || DemandSource.REDDIT,
        sourceUrl: overrides?.sourceUrl || testUtils.generateUrl(),
        sourceId: overrides?.sourceId || testUtils.generateString(8),
        title: overrides?.title || `Demand ${testUtils.generateString(4)}`,
        description: overrides?.description || 'Test demand description',
        valueScore: overrides?.valueScore || testUtils.generateNumber(50, 100),
        urgency: overrides?.urgency || 'MEDIUM',
        status: overrides?.status || 'QUALIFIED',
        ...overrides,
      },
    });
  }

  async createOffer(tenantId: string, overrides?: Partial<any>): Promise<any> {
    return this.prisma.offer.create({
      data: {
        tenantId,
        title: overrides?.title || `Offer ${testUtils.generateString(4)}`,
        description: overrides?.description || 'Test offer description',
        deliverables: overrides?.deliverables || [],
        timeline: overrides?.timeline || '2 weeks',
        pricing: overrides?.pricing || { base: 1000, final: 1000 },
        basePrice: overrides?.basePrice || 1000,
        finalPrice: overrides?.finalPrice || 1000,
        currency: overrides?.currency || 'USD',
        status: overrides?.status || OfferStatus.DRAFT,
        ...overrides,
      },
    });
  }

  async createProject(tenantId: string, overrides?: Partial<any>): Promise<any> {
    return this.prisma.project.create({
      data: {
        tenantId,
        name: overrides?.name || `Project ${testUtils.generateString(4)}`,
        description: overrides?.description || 'Test project description',
        type: overrides?.type || ProjectType.WEBSITE,
        status: overrides?.status || 'PLANNING',
        ...overrides,
      },
    });
  }

  async createTask(projectId: string, overrides?: Partial<any>): Promise<any> {
    return this.prisma.task.create({
      data: {
        projectId,
        title: overrides?.title || `Task ${testUtils.generateString(4)}`,
        description: overrides?.description || 'Test task description',
        type: overrides?.type || 'DEVELOPMENT',
        status: overrides?.status || 'PENDING',
        ...overrides,
      },
    });
  }

  async createInvoice(tenantId: string, clientId: string, overrides?: Partial<any>): Promise<any> {
    return this.prisma.invoice.create({
      data: {
        tenantId,
        clientId,
        invoiceNumber: overrides?.invoiceNumber || `INV-${testUtils.generateString(4)}`,
        subtotal: overrides?.subtotal || 1000,
        total: overrides?.total || 1000,
        status: overrides?.status || 'DRAFT',
        items: overrides?.items || [],
        ...overrides,
      },
    });
  }

  async createCompleteScenario(): Promise<{
    tenant: any;
    user: any;
    client: any;
    demand: any;
    offer: any;
    project: any;
    tasks: any[];
  }> {
    const tenant = await this.createTenant();
    const user = await this.createUser(tenant.id);
    const client = await this.createClient(tenant.id);
    const demand = await this.createDemand(tenant.id);
    const offer = await this.createOffer(tenant.id, { demandId: demand.id });
    const project = await this.createProject(tenant.id, { clientId: client.id, offerId: offer.id });

    const tasks = await Promise.all([
      this.createTask(project.id, { title: 'Design Phase' }),
      this.createTask(project.id, { title: 'Development Phase' }),
      this.createTask(project.id, { title: 'Testing Phase' }),
    ]);

    return { tenant, user, client, demand, offer, project, tasks };
  }
}

export function createTestFactory(prisma: PrismaClient): TestFactory {
  return new TestFactory(prisma);
}
