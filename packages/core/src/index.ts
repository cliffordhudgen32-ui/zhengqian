// AutoCash OS Core Package
// Re-exports all core functionality

export { createServer } from './server';
export { logger, createChildLogger } from './logger';
export {
  AppError,
  NotFoundError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  ConflictError,
  RateLimitError,
  ExternalServiceError,
  AIServiceError,
  ScrapingError,
  errorHandler,
  isOperationalError,
} from './errors';

// Middleware
export { authMiddleware, optionalAuthMiddleware, requireRole } from './middleware/auth';
export { tenantMiddleware, requirePlan, requireCredits } from './middleware/tenant';

// Types
export type { ServerOptions } from './server';
export type { AuthUser } from './middleware/auth';
export type { TenantContext } from './middleware/tenant';
