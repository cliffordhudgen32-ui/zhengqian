import { FastifyRequest, FastifyReply } from 'fastify';
import { AuthenticationError, AuthorizationError } from '../errors';

export interface AuthUser {
  id: string;
  tenantId: string;
  email: string;
  role: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser;
  }
}

export async function authMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  try {
    const token = extractToken(request);
    if (!token) {
      throw new AuthenticationError('No token provided');
    }

    const decoded = await request.server.jwt.verify(token);
    request.user = decoded as AuthUser;
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }
    throw new AuthenticationError('Invalid token');
  }
}

export async function optionalAuthMiddleware(
  request: FastifyRequest,
  _reply: FastifyReply,
): Promise<void> {
  try {
    const token = extractToken(request);
    if (token) {
      const decoded = await request.server.jwt.verify(token);
      request.user = decoded as AuthUser;
    }
  } catch {
    // Ignore errors for optional auth
  }
}

export function requireRole(...roles: string[]) {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    if (!request.user) {
      throw new AuthenticationError();
    }
    if (!roles.includes(request.user.role)) {
      throw new AuthorizationError();
    }
  };
}

export function requireOwnership(resourceOwnerId: string): void {
  if (!request.user) {
    throw new AuthenticationError();
  }
  if (request.user.id !== resourceOwnerId && request.user.role !== 'OWNER') {
    throw new AuthorizationError('You do not own this resource');
  }
}

function extractToken(request: FastifyRequest): string | null {
  const authHeader = request.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  return null;
}
