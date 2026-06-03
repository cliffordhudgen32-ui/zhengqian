import { CSPConfig, CSPDirective } from './types';

export class CSPConfigurator {
  private config: CSPConfig;

  constructor(config?: Partial<CSPConfig>) {
    this.config = {
      directives: config?.directives || this.getDefaultDirectives(),
      reportUri: config?.reportUri,
    };
  }

  // ============================================================================
  // Default Directives
  // ============================================================================

  private getDefaultDirectives(): Record<string, string[]> {
    return {
      'default-src': ["'self'"],
      'script-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:', 'https:'],
      'font-src': ["'self'", 'https://fonts.gstatic.com'],
      'connect-src': ["'self'", 'https://api.anthropic.com', 'https://api.openai.com'],
      'frame-src': ["'none'"],
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"],
      'frame-ancestors': ["'none'"],
    };
  }

  // ============================================================================
  // Directive Management
  // ============================================================================

  addDirective(directive: CSPDirective, sources: string[]): this {
    const existing = this.config.directives[directive] || [];
    this.config.directives[directive] = [...new Set([...existing, ...sources])];
    return this;
  }

  removeDirective(directive: CSPDirective, source: string): this {
    const existing = this.config.directives[directive] || [];
    this.config.directives[directive] = existing.filter((s) => s !== source);
    return this;
  }

  // ============================================================================
  // String Generation
  // ============================================================================

  generate(): string {
    const parts: string[] = [];

    for (const [directive, sources] of Object.entries(this.config.directives)) {
      if (sources.length > 0) {
        parts.push(`${directive} ${sources.join(' ')}`);
      }
    }

    if (this.config.reportUri) {
      parts.push(`report-uri ${this.config.reportUri}`);
    }

    return parts.join('; ');
  }

  // ============================================================================
  // Fastify Plugin
  // ============================================================================

  getFastifyPlugin() {
    return async (request: any, reply: any) => {
      reply.header('Content-Security-Policy', this.generate());
    };
  }

  // ============================================================================
  // Development Mode (more permissive)
  // ============================================================================

  static development(): CSPConfigurator {
    return new CSPConfigurator({
      directives: {
        'default-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        'script-src': ["'self'", "'unsafe-inline'", "'unsafe-eval'", 'https://unpkg.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://unpkg.com'],
        'img-src': ["'self'", 'data:', 'https:', 'blob:'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'https://unpkg.com'],
        'connect-src': ["'self'", 'ws:', 'wss:', 'http://localhost:*'],
      },
    });
  }

  // ============================================================================
  // Production Mode (strict)
  // ============================================================================

  static production(): CSPConfigurator {
    return new CSPConfigurator({
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'https:'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'connect-src': ["'self'", 'https://api.anthropic.com', 'https://api.openai.com'],
        'frame-src': ["'none'"],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
    });
  }
}

export const cspConfigurator = new CSPConfigurator();
export default cspConfigurator;
