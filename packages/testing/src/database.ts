import { PrismaClient } from '@prisma/client';
import { logger } from '@autocash/core';

export class TestDatabase {
  private client: PrismaClient;
  private static instance: TestDatabase;

  private constructor() {
    this.client = new PrismaClient({
      log: ['error'],
    });
  }

  static getInstance(): TestDatabase {
    if (!TestDatabase.instance) {
      TestDatabase.instance = new TestDatabase();
    }
    return TestDatabase.instance;
  }

  async connect(): Promise<void> {
    await this.client.$connect();
    logger.info('Test database connected');
  }

  async disconnect(): Promise<void> {
    await this.client.$disconnect();
    logger.info('Test database disconnected');
  }

  async clearAll(): Promise<void> {
    // Delete in order to respect foreign keys
    const tables = [
      'audit_logs',
      'activities',
      'webhooks',
      'api_keys',
      'subscriptions',
      'products',
      'invoices',
      'messages',
      'conversations',
      'clients',
      'artifacts',
      'tasks',
      'projects',
      'offers',
      'demands',
      'users',
      'tenants',
    ];

    for (const table of tables) {
      try {
        await this.client.$executeRawUnsafe(`DELETE FROM "${table}"`);
      } catch (error) {
        // Table might not exist, ignore
      }
    }

    logger.info('Test database cleared');
  }

  async seedTestData(): Promise<{
    tenantId: string;
    userId: string;
    clientId: string;
  }> {
    // Create test tenant
    const tenant = await this.client.tenant.create({
      data: {
        name: 'Test Company',
        slug: 'test-company',
        plan: 'PRO',
      },
    });

    // Create test user
    const user = await this.client.user.create({
      data: {
        tenantId: tenant.id,
        email: 'test@example.com',
        name: 'Test User',
        role: 'OWNER',
      },
    });

    // Create test client
    const client = await this.client.client.create({
      data: {
        tenantId: tenant.id,
        name: 'Test Client',
        email: 'client@example.com',
        company: 'Client Corp',
        status: 'ACTIVE',
      },
    });

    logger.info('Test data seeded', {
      tenantId: tenant.id,
      userId: user.id,
      clientId: client.id,
    });

    return {
      tenantId: tenant.id,
      userId: user.id,
      clientId: client.id,
    };
  }

  getClient(): PrismaClient {
    return this.client;
  }
}

export const testDb = TestDatabase.getInstance();
export default testDb;
