import { HeadersConfig } from './types';

export class SecurityHeaders {
  private config: HeadersConfig;

  constructor(config?: Partial<HeadersConfig>) {
    this.config = {
      contentTypeOptions: true,
      frameOptions: 'DENY',
      xssProtection: true,
      strictTransportSecurity: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
      permissionsPolicy: {
        camera: '()',
        microphone: '()',
        geolocation: '()',
        payment: '()',
      },
      ...config,
    };
  }

  // ============================================================================
  // Generate Headers
  // ============================================================================

  generate(): Record<string, string> {
    const headers: Record<string, string> = {};

    if (this.config.contentTypeOptions) {
      headers['X-Content-Type-Options'] = 'nosniff';
    }

    if (this.config.frameOptions) {
      headers['X-Frame-Options'] = this.config.frameOptions;
    }

    if (this.config.xssProtection) {
      headers['X-XSS-Protection'] = '1; mode=block';
    }

    if (this.config.strictTransportSecurity) {
      headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
    }

    if (this.config.referrerPolicy) {
      headers['Referrer-Policy'] = this.config.referrerPolicy;
    }

    if (this.config.permissionsPolicy) {
      const policy = Object.entries(this.config.permissionsPolicy)
        .map(([feature, value]) => `${feature}=${value}`)
        .join(', ');
      headers['Permissions-Policy'] = policy;
    }

    return headers;
  }

  // ============================================================================
  // Fastify Plugin
  // ============================================================================

  getFastifyPlugin() {
    const headers = this.generate();

    return async (request: any, reply: any) => {
      for (const [key, value] of Object.entries(headers)) {
        reply.header(key, value);
      }
    };
  }

  // ============================================================================
  // Presets
  // ============================================================================

  static strict(): SecurityHeaders {
    return new SecurityHeaders({
      contentTypeOptions: true,
      frameOptions: 'DENY',
      xssProtection: true,
      strictTransportSecurity: true,
      referrerPolicy: 'no-referrer',
      permissionsPolicy: {
        camera: '()',
        microphone: '()',
        geolocation: '()',
        payment: '()',
        usb: '()',
        magnetometer: '()',
        gyroscope: '()',
        accelerometer: '()',
      },
    });
  }

  static development(): SecurityHeaders {
    return new SecurityHeaders({
      contentTypeOptions: true,
      frameOptions: 'SAMEORIGIN',
      xssProtection: true,
      strictTransportSecurity: false,
      referrerPolicy: 'unsafe-url',
      permissionsPolicy: {
        camera: '*',
        microphone: '*',
        geolocation: '*',
      },
    });
  }
}

export const securityHeaders = new SecurityHeaders();
export default securityHeaders;
