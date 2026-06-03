import { logger } from '@autocash/core';

export class InputSanitizer {
  // ============================================================================
  // String Sanitization
  // ============================================================================

  static sanitizeString(input: string): string {
    if (typeof input !== 'string') return '';

    return input
      .replace(/<[^>]*>/g, '') // Remove HTML tags
      .replace(/[<>]/g, '') // Remove angle brackets
      .replace(/javascript:/gi, '') // Remove javascript: protocol
      .replace(/on\w+=/gi, '') // Remove event handlers
      .replace(/data:/gi, '') // Remove data: protocol
      .replace(/vbscript:/gi, '') // Remove vbscript: protocol
      .trim();
  }

  static stripHTML(input: string): string {
    return input.replace(/<[^>]*>/g, '');
  }

  static escapeHTML(input: string): string {
    const htmlEntities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
      '/': '&#x2F;',
      '`': '&#96;',
    };

    return input.replace(/[&<>"'`/]/g, (char) => htmlEntities[char] || char);
  }

  // ============================================================================
  // Object Sanitization
  // ============================================================================

  static sanitizeObject<T extends Record<string, unknown>>(obj: T): T {
    const sanitized = { ...obj };

    for (const [key, value] of Object.entries(sanitized)) {
      if (typeof value === 'string') {
        (sanitized as any)[key] = this.sanitizeString(value);
      } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        (sanitized as any)[key] = this.sanitizeObject(value as Record<string, unknown>);
      } else if (Array.isArray(value)) {
        (sanitized as any)[key] = value.map((item) =>
          typeof item === 'string'
            ? this.sanitizeString(item)
            : typeof item === 'object' && item !== null
            ? this.sanitizeObject(item as Record<string, unknown>)
            : item
        );
      }
    }

    return sanitized;
  }

  // ============================================================================
  // Validation
  // ============================================================================

  static isEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  static isUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  static isUUID(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }

  static isAlphanumeric(input: string): boolean {
    return /^[a-zA-Z0-9]+$/.test(input);
  }

  // ============================================================================
  // SQL Injection Prevention
  // ============================================================================

  static escapeSQL(input: string): string {
    return input
      .replace(/'/g, "''")
      .replace(/"/g, '""')
      .replace(/\\/g, '\\\\')
      .replace(/\0/g, '\\0');
  }

  static containsSQLInjection(input: string): boolean {
    const sqlPatterns = [
      /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|EXECUTE)\b)/i,
      /(--|;|\/\*|\*\/|xp_/i,
      /(\b(OR|AND)\b\s+\d+\s*=\s*\d+)/i,
      /('\s*(OR|AND)\s+')/i,
    ];

    return sqlPatterns.some((pattern) => pattern.test(input));
  }

  // ============================================================================
  // Path Traversal Prevention
  // ============================================================================

  static containsPathTraversal(input: string): boolean {
    const pathPatterns = [
      /\.\.\//,
      /\.\.\\/,
      /%2e%2e/i,
      /\.\.%2f/i,
      /\.\.%5c/i,
    ];

    return pathPatterns.some((pattern) => pattern.test(input));
  }

  static sanitizePath(input: string): string {
    return input
      .replace(/\.\.\//g, '')
      .replace(/\.\.\\/g, '')
      .replace(/\.\./g, '');
  }

  // ============================================================================
  // XSS Prevention
  // ============================================================================

  static containsXSS(input: string): boolean {
    const xssPatterns = [
      /<script\b[^>]*>[\s\S]*?<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /data:text\/html/gi,
      /vbscript:/gi,
      /expression\(/gi,
      /eval\(/gi,
    ];

    return xssPatterns.some((pattern) => pattern.test(input));
  }

  // ============================================================================
  // Rate Limiting Helpers
  // ============================================================================

  static sanitizeIdentifier(input: string): string {
    return input
      .replace(/[^a-zA-Z0-9\-_]/g, '')
      .substring(0, 100);
  }

  static sanitizeFilename(input: string): string {
    return input
      .replace(/[^a-zA-Z0-9\-_.]/g, '')
      .replace(/\.{2,}/g, '.')
      .substring(0, 255);
  }
}

export const inputSanitizer = new InputSanitizer();
export default inputSanitizer;
