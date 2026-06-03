export interface SecurityConfig {
  csp: CSPConfig;
  headers: HeadersConfig;
  rateLimit: RateLimitConfig;
}

export interface CSPConfig {
  directives: Record<string, string[]>;
  reportUri?: string;
}

export interface HeadersConfig {
  contentTypeOptions: boolean;
  frameOptions: string;
  xssProtection: boolean;
  strictTransportSecurity: boolean;
  referrerPolicy: string;
  permissionsPolicy: Record<string, string>;
}

export interface RateLimitConfig {
  windowMs: number;
  max: number;
  message: string;
}

export type CSPDirective =
  | 'default-src'
  | 'script-src'
  | 'style-src'
  | 'img-src'
  | 'font-src'
  | 'connect-src'
  | 'frame-src'
  | 'object-src'
  | 'base-uri'
  | 'form-action'
  | 'frame-ancestors';
