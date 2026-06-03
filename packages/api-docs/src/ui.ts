import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { OpenAPIGenerator } from './generator';
import { logger } from '@autocash/core';

export class SwaggerUI {
  private generator: OpenAPIGenerator;

  constructor() {
    this.generator = new OpenAPIGenerator();
    this.registerDefaultEndpoints();
  }

  // ============================================================================
  // Setup
  // ============================================================================

  private registerDefaultEndpoints(): void {
    this.generator.registerAuthEndpoints();
    this.generator.registerDemandEndpoints();
    this.generator.registerOfferEndpoints();
  }

  getGenerator(): OpenAPIGenerator {
    return this.generator;
  }

  // ============================================================================
  // Fastify Integration
  // ============================================================================

  async register(server: FastifyInstance, options?: FastifyPluginOptions): Promise<void> {
    const spec = this.generator.generate();

    // Serve OpenAPI spec
    server.get('/api-docs/openapi.json', async () => spec);

    // Serve Swagger UI
    server.get('/api-docs', async (request, reply) => {
      reply.type('text/html');
      return this.getSwaggerUIHTML();
    });

    logger.info('Swagger UI registered at /api-docs');
  }

  // ============================================================================
  // HTML Generation
  // ============================================================================

  private getSwaggerUIHTML(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>AutoCash OS API Documentation</title>
  <link rel="stylesheet" type="text/css" href="https://unpkg.com/swagger-ui-dist@5.10.3/swagger-ui.css" />
  <style>
    html { box-sizing: border-box; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.10.3/swagger-ui-bundle.js"></script>
  <script>
    SwaggerUIBundle({
      url: '/api-docs/openapi.json',
      dom_id: '#swagger-ui',
      deepLinking: true,
      presets: [
        SwaggerUIBundle.presets.apis,
        SwaggerUIBundle.SwaggerUIStandalonePreset
      ],
      layout: 'BaseLayout'
    });
  </script>
</body>
</html>`;
  }
}

export const swaggerUI = new SwaggerUI();
export default swaggerUI;
