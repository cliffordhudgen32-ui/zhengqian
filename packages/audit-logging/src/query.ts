import { prisma } from '@autocash/database';
import { AuditEvent, AuditQueryOptions } from './types';
import { logger } from '@autocash/core';

export class AuditQuery {
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
  }

  // ============================================================================
  // Query Events
  // ============================================================================

  async getEvents(options: AuditQueryOptions): Promise<AuditEvent[]> {
    const where: any = {
      tenantId: options.tenantId || this.tenantId,
    };

    if (options.startDate || options.endDate) {
      where.createdAt = {};
      if (options.startDate) where.createdAt.gte = options.startDate;
      if (options.endDate) where.createdAt.lte = options.endDate;
    }

    if (options.userId) where.userId = options.userId;
    if (options.action) where.action = options.action;
    if (options.resource) where.resource = options.resource;
    if (options.resourceId) where.resourceId = options.resourceId;

    const logs = await prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: options.limit || 100,
      skip: options.offset || 0,
    });

    return logs.map(this.toAuditEvent);
  }

  async getEvent(eventId: string): Promise<AuditEvent | null> {
    const log = await prisma.auditLog.findUnique({
      where: { id: eventId },
    });

    return log ? this.toAuditEvent(log) : null;
  }

  async getResourceHistory(
    resource: string,
    resourceId: string
  ): Promise<AuditEvent[]> {
    const logs = await prisma.auditLog.findMany({
      where: {
        tenantId: this.tenantId,
        resource,
        resourceId,
      },
      orderBy: { createdAt: 'desc' },
    });

    return logs.map(this.toAuditEvent);
  }

  async getUserActivity(userId: string, days: number = 30): Promise<AuditEvent[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const logs = await prisma.auditLog.findMany({
      where: {
        tenantId: this.tenantId,
        userId,
        createdAt: { gte: startDate },
      },
      orderBy: { createdAt: 'desc' },
    });

    return logs.map(this.toAuditEvent);
  }

  // ============================================================================
  // Statistics
  // ============================================================================

  async getStats(days: number = 30): Promise<{
    total: number;
    byAction: Record<string, number>;
    byResource: Record<string, number>;
    byUser: Record<string, number>;
  }> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const logs = await prisma.auditLog.findMany({
      where: {
        tenantId: this.tenantId,
        createdAt: { gte: startDate },
      },
    });

    const byAction: Record<string, number> = {};
    const byResource: Record<string, number> = {};
    const byUser: Record<string, number> = {};

    for (const log of logs) {
      byAction[log.action] = (byAction[log.action] || 0) + 1;
      byResource[log.resource] = (byResource[log.resource] || 0) + 1;
      if (log.userId) {
        byUser[log.userId] = (byUser[log.userId] || 0) + 1;
      }
    }

    return {
      total: logs.length,
      byAction,
      byResource,
      byUser,
    };
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private toAuditEvent(log: any): AuditEvent {
    return {
      id: log.id,
      tenantId: log.tenantId,
      userId: log.userId,
      action: log.action,
      resource: log.resource,
      resourceId: log.resourceId,
      changes: log.changes,
      ipAddress: log.ipAddress,
      userAgent: log.userAgent,
      timestamp: log.createdAt,
    };
  }
}
