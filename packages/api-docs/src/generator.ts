import { OpenAPISpec, EndpointDoc, PathItem, Operation } from './types';
import { logger } from '@autocash/core';

export class OpenAPIGenerator {
  private spec: OpenAPISpec;
  private endpoints: EndpointDoc[] = [];

  constructor() {
    this.spec = {
      openapi: '3.0.0',
      info: {
        title: 'AutoCash OS API',
        description: 'AI-Powered Business Automation Platform API',
        version: '1.0.0',
        contact: {
          name: 'AutoCash Support',
          email: 'support@autocash.com',
          url: 'https://autocash.com/support',
        },
      },
      servers: [
        { url: 'http://localhost:3000', description: 'Development' },
        { url: 'https://api.autocash.com', description: 'Production' },
      ],
      paths: {},
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
        },
        schemas: this.getSchemas(),
      },
      security: [{ bearerAuth: [] }],
    };
  }

  // ============================================================================
  // Endpoint Registration
  // ============================================================================

  addEndpoint(doc: EndpointDoc): void {
    this.endpoints.push(doc);
    this.updatePaths();
  }

  addEndpoints(docs: EndpointDoc[]): void {
    this.endpoints.push(...docs);
    this.updatePaths();
  }

  private updatePaths(): void {
    this.spec.paths = {};

    for (const endpoint of this.endpoints) {
      if (!this.spec.paths[endpoint.path]) {
        this.spec.paths[endpoint.path] = {};
      }

      const operation: Operation = {
        summary: endpoint.summary,
        description: endpoint.description,
        tags: endpoint.tags,
        operationId: `${endpoint.method}-${endpoint.path.replace(/\//g, '-')}`,
        parameters: endpoint.parameters,
        requestBody: endpoint.requestBody,
        responses: endpoint.responses,
        security: [{ bearerAuth: [] }],
      };

      (this.spec.paths[endpoint.path] as any)[endpoint.method] = operation;
    }
  }

  // ============================================================================
  // Pre-built Endpoints
  // ============================================================================

  registerAuthEndpoints(): void {
    this.addEndpoints([
      {
        method: 'post',
        path: '/api/v1/auth/register',
        summary: 'Register a new user',
        description: 'Create a new user account and organization',
        tags: ['Authentication'],
        requestBody: {
          description: 'Registration data',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                  name: { type: 'string' },
                  tenantName: { type: 'string' },
                },
                required: ['email', 'password', 'name', 'tenantName'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Registration successful',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { type: 'object' },
                    token: { type: 'string' },
                    refreshToken: { type: 'string' },
                  },
                },
              },
            },
          },
          '409': { description: 'Email already registered' },
        },
      },
      {
        method: 'post',
        path: '/api/v1/auth/login',
        summary: 'Login',
        description: 'Authenticate user and receive tokens',
        tags: ['Authentication'],
        requestBody: {
          description: 'Login credentials',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
                required: ['email', 'password'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Login successful',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    user: { type: 'object' },
                    token: { type: 'string' },
                    refreshToken: { type: 'string' },
                  },
                },
              },
            },
          },
          '401': { description: 'Invalid credentials' },
        },
      },
    ]);
  }

  registerDemandEndpoints(): void {
    this.addEndpoints([
      {
        method: 'get',
        path: '/api/v1/demands',
        summary: 'List demands',
        description: 'Get all discovered demands for the tenant',
        tags: ['Demands'],
        parameters: [
          { name: 'status', in: 'query', description: 'Filter by status', required: false, schema: { type: 'string' } },
          { name: 'source', in: 'query', description: 'Filter by source', required: false, schema: { type: 'string' } },
          { name: 'limit', in: 'query', description: 'Results per page', required: false, schema: { type: 'integer' } },
        ],
        responses: {
          '200': {
            description: 'List of demands',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    demands: { type: 'array', items: { type: 'object' } },
                    total: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
      {
        method: 'post',
        path: '/api/v1/demands/scan',
        summary: 'Trigger demand scan',
        description: 'Start scanning for new opportunities',
        tags: ['Demands'],
        requestBody: {
          description: 'Scan configuration',
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  sources: { type: 'array', items: { type: 'string' } },
                  keywords: { type: 'array', items: { type: 'string' } },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Scan started' },
        },
      },
    ]);
  }

  registerOfferEndpoints(): void {
    this.addEndpoints([
      {
        method: 'get',
        path: '/api/v1/offers',
        summary: 'List offers',
        description: 'Get all offers for the tenant',
        tags: ['Offers'],
        responses: {
          '200': {
            description: 'List of offers',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    offers: { type: 'array', items: { type: 'object' } },
                    total: { type: 'integer' },
                  },
                },
              },
            },
          },
        },
      },
      {
        method: 'post',
        path: '/api/v1/offers/generate',
        summary: 'Generate AI offer',
        description: 'Generate a new offer using AI',
        tags: ['Offers'],
        requestBody: {
          description: 'Offer generation parameters',
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  budget: { type: 'object' },
                },
                required: ['title', 'description'],
              },
            },
          },
        },
        responses: {
          '200': { description: 'Offer generated' },
        },
      },
    ]);
  }

  // ============================================================================
  // Export
  // ============================================================================

  generate(): OpenAPISpec {
    return { ...this.spec };
  }

  toJSON(): string {
    return JSON.stringify(this.spec, null, 2);
  }

  // ============================================================================
  // Schemas
  // ============================================================================

  private getSchemas(): Record<string, any> {
    return {
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          email: { type: 'string', format: 'email' },
          name: { type: 'string' },
          role: { type: 'string', enum: ['OWNER', 'ADMIN', 'MEMBER', 'VIEWER'] },
        },
      },
      Tenant: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          slug: { type: 'string' },
          plan: { type: 'string', enum: ['FREE', 'STARTER', 'PRO', 'ENTERPRISE'] },
        },
      },
      Demand: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          source: { type: 'string' },
          valueScore: { type: 'number' },
          status: { type: 'string' },
        },
      },
      Offer: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          finalPrice: { type: 'number' },
          status: { type: 'string' },
        },
      },
      Project: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          type: { type: 'string' },
          status: { type: 'string' },
          progress: { type: 'number' },
        },
      },
      Client: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string' },
          company: { type: 'string' },
          status: { type: 'string' },
          score: { type: 'number' },
        },
      },
    };
  }
}
