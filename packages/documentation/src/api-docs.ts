import { APIEndpointDoc, ParameterDoc, RequestBodyDoc, ResponseDoc } from './types';
import { logger } from '@autocash/core';

export class APIDocBuilder {
  private endpoints: APIEndpointDoc[] = [];

  // ============================================================================
  // Endpoint Registration
  // ============================================================================

  addEndpoint(doc: APIEndpointDoc): void {
    this.endpoints.push(doc);
  }

  getEndpoints(): APIEndpointDoc[] {
    return this.endpoints;
  }

  getEndpointByPath(method: string, path: string): APIEndpointDoc | undefined {
    return this.endpoints.find(
      (e) => e.method.toLowerCase() === method.toLowerCase() && e.path === path
    );
  }

  // ============================================================================
  // Markdown Generation
  // ============================================================================

  generateMarkdown(): string {
    let markdown = '# API Reference\n\n';

    // Group by tags/path
    const groups = this.groupEndpoints();

    for (const [group, endpoints] of Object.entries(groups)) {
      markdown += `## ${group}\n\n`;

      for (const endpoint of endpoints) {
        markdown += this.endpointToMarkdown(endpoint);
      }
    }

    return markdown;
  }

  private endpointToMarkdown(endpoint: APIEndpointDoc): string {
    let md = `### ${endpoint.method.toUpperCase()} ${endpoint.path}\n\n`;
    md += `${endpoint.description}\n\n`;

    // Parameters
    if (endpoint.parameters && endpoint.parameters.length > 0) {
      md += '**Parameters:**\n\n';
      md += '| Name | In | Type | Required | Description |\n';
      md += '|------|-----|------|----------|-------------|\n';

      for (const param of endpoint.parameters) {
        md += `| ${param.name} | ${param.in} | ${param.type} | ${param.required ? 'Yes' : 'No'} | ${param.description} |\n`;
      }
      md += '\n';
    }

    // Request Body
    if (endpoint.requestBody) {
      md += '**Request Body:**\n\n';
      md += `\`\`\`json\n${JSON.stringify(endpoint.requestBody.example || {}, null, 2)}\n\`\`\`\n\n`;
    }

    // Responses
    md += '**Responses:**\n\n';
    for (const response of endpoint.responses) {
      md += `- **${response.status}**: ${response.description}\n`;
    }
    md += '\n';

    // Examples
    if (endpoint.examples && endpoint.examples.length > 0) {
      md += '**Example:**\n\n';
      const example = endpoint.examples[0];
      if (example.request) {
        md += 'Request:\n';
        md += `\`\`\`json\n${JSON.stringify(example.request, null, 2)}\n\`\`\`\n\n`;
      }
      if (example.response) {
        md += 'Response:\n';
        md += `\`\`\`json\n${JSON.stringify(example.response, null, 2)}\n\`\`\`\n\n`;
      }
    }

    return md;
  }

  private groupEndpoints(): Record<string, APIEndpointDoc[]> {
    const groups: Record<string, APIEndpointDoc[]> = {};

    for (const endpoint of this.endpoints) {
      const pathParts = endpoint.path.split('/');
      const group = pathParts[2] || 'Other'; // /api/v1/{group}/...

      if (!groups[group]) {
        groups[group] = [];
      }
      groups[group].push(endpoint);
    }

    return groups;
  }

  // ============================================================================
  // OpenAPI Generation
  // ============================================================================

  toOpenAPI(): Record<string, unknown> {
    const paths: Record<string, unknown> = {};

    for (const endpoint of this.endpoints) {
      if (!paths[endpoint.path]) {
        paths[endpoint.path] = {};
      }

      (paths[endpoint.path] as any)[endpoint.method.toLowerCase()] = {
        summary: endpoint.summary,
        description: endpoint.description,
        parameters: endpoint.parameters,
        requestBody: endpoint.requestBody,
        responses: Object.fromEntries(
          endpoint.responses.map((r) => [
            r.status.toString(),
            { description: r.description },
          ])
        ),
      };
    }

    return {
      openapi: '3.0.0',
      info: {
        title: 'AutoCash OS API',
        version: '1.0.0',
      },
      paths,
    };
  }
}

export const apiDocBuilder = new APIDocBuilder();
export default apiDocBuilder;
