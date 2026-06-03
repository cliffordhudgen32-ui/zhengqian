export interface AuditEvent {
  id: string;
  tenantId: string;
  userId?: string;
  action: string;
  resource: string;
  resourceId?: string;
  changes?: Record<string, { old: unknown; new: unknown }>;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
}

export interface AuditQueryOptions {
  tenantId: string;
  startDate?: Date;
  endDate?: Date;
  userId?: string;
  action?: string;
  resource?: string;
  resourceId?: string;
  limit?: number;
  offset?: number;
}

export interface AuditReport {
  period: {
    start: Date;
    end: Date;
  };
  summary: {
    totalEvents: number;
    byAction: Record<string, number>;
    byResource: Record<string, number>;
    byUser: Record<string, number>;
  };
  events: AuditEvent[];
}
