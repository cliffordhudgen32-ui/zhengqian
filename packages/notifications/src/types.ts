export type NotificationType =
  | 'demand.discovered'
  | 'demand.qualified'
  | 'offer.created'
  | 'offer.accepted'
  | 'offer.rejected'
  | 'project.created'
  | 'project.completed'
  | 'client.created'
  | 'client.message'
  | 'invoice.created'
  | 'invoice.paid'
  | 'invoice.overdue'
  | 'system.alert'
  | 'system.update';

export type NotificationChannel = 'in_app' | 'email' | 'push' | 'webhook' | 'discord' | 'telegram';

export interface Notification {
  id: string;
  tenantId: string;
  userId?: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  read: boolean;
  channels: NotificationChannel[];
  createdAt: Date;
}

export interface NotificationPreferences {
  userId: string;
  channels: Record<NotificationType, NotificationChannel[]>;
  quietHours?: {
    start: string; // HH:mm
    end: string;
    timezone: string;
  };
}
