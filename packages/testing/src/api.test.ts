import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { createServer } from '@autocash/core';
import { TestDatabase } from './database';
import { TestFactory } from './factories';

describe('API Integration Tests', () => {
  let server: any;
  let db: TestDatabase;
  let factory: TestFactory;
  let testTenant: any;
  let authToken: string;

  beforeAll(async () => {
    server = await createServer({ enableSwagger: false, enableWebSocket: false });
    db = TestDatabase.getInstance();
    await db.connect();
    factory = new TestFactory(db.getClient());

    // Seed test data
    testTenant = await db.seedTestData();

    // Register and login to get auth token
    const registerResponse = await server.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        email: 'apitest@example.com',
        password: 'testpassword123',
        name: 'API Test User',
        tenantName: 'API Test Company',
      },
    });

    authToken = JSON.parse(registerResponse.payload).token;
  });

  afterAll(async () => {
    await db.clearAll();
    await db.disconnect();
    await server.close();
  });

  beforeEach(async () => {
    await db.clearAll();
    await db.seedTestData();
  });

  // ============================================================================
  // Auth Tests
  // ============================================================================

  describe('Auth', () => {
    it('should register a new user', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: 'newuser@example.com',
          password: 'password123',
          name: 'New User',
          tenantName: 'New Company',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.user.email).toBe('newuser@example.com');
      expect(body.token).toBeDefined();
    });

    it('should login with valid credentials', async () => {
      // First register
      await server.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: {
          email: 'login@example.com',
          password: 'password123',
          name: 'Login User',
          tenantName: 'Login Company',
        },
      });

      // Then login
      const response = await server.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: 'login@example.com',
          password: 'password123',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.token).toBeDefined();
    });

    it('should reject invalid credentials', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          email: 'nonexistent@example.com',
          password: 'wrongpassword',
        },
      });

      expect(response.statusCode).toBe(401);
    });
  });

  // ============================================================================
  // Demands Tests
  // ============================================================================

  describe('Demands', () => {
    it('should list demands', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/v1/demands',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.demands).toBeDefined();
      expect(Array.isArray(body.demands)).toBe(true);
    });

    it('should create a demand via scan', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/v1/demands/scan',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
        payload: {
          sources: ['REDDIT'],
          keywords: ['web development'],
        },
      });

      expect(response.statusCode).toBe(200);
    });
  });

  // ============================================================================
  // Offers Tests
  // ============================================================================

  describe('Offers', () => {
    it('should list offers', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/v1/offers',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.offers).toBeDefined();
    });

    it('should generate an offer', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/v1/offers/generate',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
        payload: {
          title: 'Web Development Project',
          description: 'Build a modern website',
          budget: { min: 1000, max: 5000, currency: 'USD' },
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.offer).toBeDefined();
    });
  });

  // ============================================================================
  // Projects Tests
  // ============================================================================

  describe('Projects', () => {
    it('should list projects', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/v1/projects',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.projects).toBeDefined();
    });

    it('should create a project', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/v1/projects',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
        payload: {
          name: 'Test Project',
          type: 'WEBSITE',
          description: 'A test project',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.id).toBeDefined();
    });
  });

  // ============================================================================
  // Clients Tests
  // ============================================================================

  describe('Clients', () => {
    it('should list clients', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/v1/clients',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.clients).toBeDefined();
    });

    it('should create a client', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/v1/clients',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
        payload: {
          name: 'Test Client',
          email: 'client@test.com',
          company: 'Test Corp',
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.id).toBeDefined();
    });

    it('should search clients', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/v1/clients/search?q=test',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(Array.isArray(body)).toBe(true);
    });
  });

  // ============================================================================
  // Agents Tests
  // ============================================================================

  describe('Agents', () => {
    it('should run an agent task', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/v1/agents/run',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
        payload: {
          role: 'demand-hunter',
          task: {
            type: 'analyze',
            input: {
              title: 'Test Opportunity',
              description: 'A test opportunity for analysis',
            },
          },
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.status).toBeDefined();
    });

    it('should get agent stats', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/v1/agents/stats',
        headers: {
          authorization: `Bearer ${authToken}`,
          'x-tenant-id': testTenant.tenantId,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.stats).toBeDefined();
    });
  });

  // ============================================================================
  // Health Check Tests
  // ============================================================================

  describe('Health', () => {
    it('should return health status', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/health',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.status).toBe('ok');
    });

    it('should return API version', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/v1',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.version).toBe('1.0.0');
    });
  });
});
