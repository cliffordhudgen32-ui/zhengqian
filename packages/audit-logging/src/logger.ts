import { v4 as uuid } from 'uuid';
import { prisma } from '@autocash/database';
import { logger } from '@autocash/core';
import { AuditEvent, AuditQueryOptions, AuditReport } from './types';
import { AuditQuery } from './query';

export class AuditLogger {
  private tenantId: string;
  private query: AuditQuery;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.query = new AuditQuery(tenantId);
  }

  // ============================================================================
  // Log Events
  // ============================================================================

  async log(params: {
    action: string;
    resource: string;
    resourceId?: string;
    userId?: string;
    changes?: Record<string, { old: unknown; new: unknown }>;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<string> {
    const id = uuid();
    const event: AuditEvent = {
      id,
      tenantId: this.tenantId,
      userId: params.userId,
      action: params.action,
      resource: params.resource,
      resourceId: params.resourceId,
      changes: params.changes,
      metadata: params.metadata,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      timestamp: new Date(),
    };

    // Store in database
    await prisma.auditLog.create({
      data: {
        tenantId: this.tenantId,
        userId: params.userId,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId,
        changes: params.changes as any,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
    });

    // Log to console
    logger.info('Audit event', {
      action: params.action,
      resource: params.resource,
      resourceId: params.resourceId,
    });

    return id;
  }

  // ============================================================================
  // Convenience Methods
  // ============================================================================

  async logCreate(
    resource: string,
    resourceId: string,
    data: Record<string, unknown>,
    userId?: string
  ): Promise<string> {
    return this.log({
      action: 'CREATE',
      resource,
      resourceId,
      userId,
      changes: Object.fromEntries(
        Object.entries(data).map(([key, value]) => [key, { old: null, new: value }])
      ),
    });
  }

  async logUpdate(
    resource: string,
    resourceId: string,
    oldData: Record<string, unknown>,
    newData: Record<string, unknown>,
    userId?: string
  ): Promise<string> {
    const changes: Record<string, { old: unknown; new: unknown }> = {};

    for (const key of Object.keys(newData)) {
      if (JSON.stringify(oldData[key]) !== JSON.stringify(newData[key])) {
        changes[key] = { old: oldData[key], new: newData[key] };
      }
    }

    return this.log({
      action: 'UPDATE',
      resource,
      resourceId,
      userId,
      changes,
    });
  }

  async logDelete(
    resource: string,
    resourceId: string,
    data: Record<string, unknown>,
    userId?: string
  ): Promise<string> {
    return this.log({
      action: 'DELETE',
      resource,
      resourceId,
      userId,
      changes: Object.fromEntries(
        Object.entries(data).map(([key, value]) => [key, { old: value, new: null }])
      ),
    });
  }

  async logAccess(
    resource: string,
    resourceId: string,
    userId?: string,
    metadata?: Record<string, unknown>
  ): Promise<string> {
    return this.log({
      action: 'ACCESS',
      resource,
      resourceId,
      userId,
      metadata,
    });
  }

  async logAuth(
    action: 'LOGIN' | 'LOGOUT' | 'FAILED_LOGIN' | 'PASSWORD_CHANGE',
    userId?: string,
    metadata?: Record<string, unknown>
  ): Promise<string> {
    return this.log({
      action,
      resource: 'auth',
      userId,
      metadata,
    });
  }

  // ============================================================================
  // Query
  // ============================================================================

  async getEvents(options: AuditQueryOptions): Promise<AuditEvent[]> {
    return this.query.getEvents(options);
  }

  async getEvent(eventId: string): Promise<AuditEvent | null> {
    return this.query.getEvent(eventId);
  }

  async getResourceHistory(
    resource: string,
    resourceId: string
  ): Promise<AuditEvent[]> {
    return this.query.getResourceHistory(resource, resourceId);
  }

  async getUserActivity(userId: string, days: number = 30): Promise<AuditEvent[]> {
    return this.query.getUserActivity(userId, days);
  }

  // ============================================================================
  // Reports
  // ============================================================================

  async generateReport(startDate: Date, endDate: Date): Promise<AuditReport> {
    const events = await this.query.getEvents({
      tenantId: this.tenantId,
      startDate,
      endDate,
      limit: 10000,
    });

    const byAction: Record<string, number> = {};
    const byResource: Record<string, number> = {};
    const byUser: Record<string, number> = {};

    for (const event of events) {
      byAction[event.action] = (byAction[event.action] || 0) + 1;
      byResource[event.resource] = (byResource[event.resource] || 0) + 1;
      if (event.userId) {
        byUser[event.userId] = (byUser[event.userId] || 0) + 1;
      }
    }

    return {
      period: { start: startDate, end: endDate },
      summary: {
        totalEvents: events.length,
        byAction,
        byResource,
        byUser,
      },
      events,
    };
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  async cleanup(daysToKeep: number = 90): Promise<number> {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysToKeep);

    const result = await prisma.auditLog.deleteMany({
      where: {
        tenantId: this.tenantId,
        createdAt: { lt: cutoff },
      },
    });

    logger.info('Audit logs cleaned up', { deleted: result.count, daysToKeep });
    return result.count;
  }
}
