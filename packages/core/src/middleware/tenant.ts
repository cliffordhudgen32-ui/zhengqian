import { FastifyRequest, FastifyReply } from 'fastify';
import { ValidationError, NotFoundError } from '../errors';
import { prisma } from '@autocash/database';

export interface TenantContext {
  tenantId: string;
  tenantSlug: string;
  tenantPlan: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    tenant?: TenantContext;
  }
}

export async function tenantMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  // Try to get tenant from header first
  let tenantId = request.headers['x-tenant-id'] as string;

  // If not in header, get from authenticated user
  if (!tenantId && request.user) {
    tenantId = request.user.tenantId;
  }

  if (!tenantId) {
    throw new ValidationError('Tenant ID is required');
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, slug: true, plan: true, status: true },
  });

  if (!tenant) {
    throw new NotFoundError('Tenant', tenantId);
  }

  if (tenant.status !== 'ACTIVE') {
    throw new ValidationError('Tenant account is not active');
  }

  request.tenant = {
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantPlan: tenant.plan,
  };
}

export function requirePlan(...plans: string[]) {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    if (!request.tenant) {
      throw new ValidationError('Tenant context required');
    }
    if (!plans.includes(request.tenant.tenantPlan)) {
      throw new AuthorizationError(`This feature requires one of: ${plans.join(', ')}`);
    }
  };
}

export function requireCredits(amount: number = 1) {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    if (!request.tenant) {
      throw new ValidationError('Tenant context required');
    }

    const tenant = await prisma.tenant.findUnique({
      where: { id: request.tenant.tenantId },
      select: { creditsUsed: true, creditsLimit: true },
    });

    if (!tenant) {
      throw new NotFoundError('Tenant');
    }

    if (tenant.creditsUsed + amount > tenant.creditsLimit) {
      throw new ValidationError('Insufficient credits', {
        used: tenant.creditsUsed,
        limit: tenant.creditsLimit,
        required: amount,
      });
    }
  };
}

import { AuthorizationError } from '../errors';
