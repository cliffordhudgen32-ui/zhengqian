import { v4 as uuid } from 'uuid';
import { prisma } from '@autocash/database';
import { queueManager, QUEUE_NAMES } from '@autocash/queue';
import { logger } from '@autocash/core';
import { Notification, NotificationType, NotificationChannel } from './types';
import { RealtimeNotifier } from './realtime';
import { NotificationPreferences } from './preferences';

export class NotificationService {
  private realtime: RealtimeNotifier;
  private preferences: NotificationPreferences;
  private tenantId: string;

  constructor(tenantId: string) {
    this.tenantId = tenantId;
    this.realtime = new RealtimeNotifier();
    this.preferences = new NotificationPreferences();
  }

  // ============================================================================
  // Send Notifications
  // ============================================================================

  async send(params: {
    type: NotificationType;
    title: string;
    message: string;
    userId?: string;
    data?: Record<string, unknown>;
    channels?: NotificationChannel[];
  }): Promise<string> {
    const id = uuid();
    const channels = params.channels || await this.getDefaultChannels(params.type);

    const notification: Notification = {
      id,
      tenantId: this.tenantId,
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      data: params.data,
      read: false,
      channels,
      createdAt: new Date(),
    };

    // Store in database
    await this.storeNotification(notification);

    // Send via channels
    await this.sendToChannels(notification, channels);

    // Send realtime
    if (params.userId) {
      this.realtime.sendToUser(params.userId, notification);
    }

    logger.info('Notification sent', { id, type: params.type });
    return id;
  }

  // ============================================================================
  // Bulk Notifications
  // ============================================================================

  async sendBulk(params: {
    type: NotificationType;
    title: string;
    message: string;
    userIds: string[];
    data?: Record<string, unknown>;
  }): Promise<string[]> {
    const ids: string[] = [];

    for (const userId of params.userIds) {
      const id = await this.send({
        ...params,
        userId,
      });
      ids.push(id);
    }

    return ids;
  }

  // ============================================================================
  // Channel Sending
  // ============================================================================

  private async sendToChannels(
    notification: Notification,
    channels: NotificationChannel[],
  ): Promise<void> {
    for (const channel of channels) {
      try {
        switch (channel) {
          case 'email':
            await this.sendEmail(notification);
            break;
          case 'webhook':
            await this.sendWebhook(notification);
            break;
          case 'discord':
            await this.sendDiscord(notification);
            break;
          case 'telegram':
            await this.sendTelegram(notification);
            break;
          case 'push':
            await this.sendPush(notification);
            break;
        }
      } catch (error) {
        logger.error({ channel, error }, 'Failed to send notification');
      }
    }
  }

  private async sendEmail(notification: Notification): Promise<void> {
    // Queue email sending
    await queueManager.addJob(QUEUE_NAMES.NOTIFICATIONS, {
      type: 'email',
      notification,
    });
  }

  private async sendWebhook(notification: Notification): Promise<void> {
    // Queue webhook delivery
    await queueManager.addJob(QUEUE_NAMES.NOTIFICATIONS, {
      type: 'webhook',
      notification,
    });
  }

  private async sendDiscord(notification: Notification): Promise<void> {
    // Queue Discord notification
    await queueManager.addJob(QUEUE_NAMES.NOTIFICATIONS, {
      type: 'discord',
      notification,
    });
  }

  private async sendTelegram(notification: Notification): Promise<void> {
    // Queue Telegram notification
    await queueManager.addJob(QUEUE_NAMES.NOTIFICATIONS, {
      type: 'telegram',
      notification,
    });
  }

  private async sendPush(notification: Notification): Promise<void> {
    // Queue push notification
    await queueManager.addJob(QUEUE_NAMES.NOTIFICATIONS, {
      type: 'push',
      notification,
    });
  }

  // ============================================================================
  // Database Operations
  // ============================================================================

  private async storeNotification(notification: Notification): Promise<void> {
    // Would store in a notifications table
    // For now, using activity table
    await prisma.activity.create({
      data: {
        tenantId: this.tenantId,
        userId: notification.userId,
        action: 'NOTIFICATION',
        entityType: 'notification',
        entityId: notification.id,
        description: notification.title,
        metadata: {
          type: notification.type,
          message: notification.message,
          data: notification.data,
          read: false,
        },
      },
    });
  }

  async getNotifications(params?: {
    userId?: string;
    unreadOnly?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<Notification[]> {
    const where: any = {
      tenantId: this.tenantId,
      action: 'NOTIFICATION',
    };

    if (params?.userId) {
      where.userId = params.userId;
    }

    const activities = await prisma.activity.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: params?.limit || 50,
      skip: params?.offset || 0,
    });

    return activities.map((a) => ({
      id: a.entityId || a.id,
      tenantId: a.tenantId,
      userId: a.userId,
      type: (a.metadata as any)?.type || 'system.alert',
      title: a.description || 'Notification',
      message: (a.metadata as any)?.message || '',
      data: (a.metadata as any)?.data,
      read: (a.metadata as any)?.read || false,
      channels: [],
      createdAt: a.createdAt,
    }));
  }

  async markAsRead(notificationId: string): Promise<void> {
    // Would update read status
    logger.info('Notification marked as read', { notificationId });
  }

  async markAllAsRead(userId?: string): Promise<void> {
    // Would update all unread notifications
    logger.info('All notifications marked as read', { userId });
  }

  async getUnreadCount(userId: string): Promise<number> {
    const activities = await prisma.activity.findMany({
      where: {
        tenantId: this.tenantId,
        userId,
        action: 'NOTIFICATION',
      },
    });

    return activities.filter(
      (a) => !(a.metadata as any)?.read
    ).length;
  }

  // ============================================================================
  // Default Channels
  // ============================================================================

  private async getDefaultChannels(type: NotificationType): Promise<NotificationChannel[]> {
    const defaults: Record<NotificationType, NotificationChannel[]> = {
      'demand.discovered': ['in_app'],
      'demand.qualified': ['in_app', 'email'],
      'offer.created': ['in_app'],
      'offer.accepted': ['in_app', 'email'],
      'offer.rejected': ['in_app'],
      'project.created': ['in_app'],
      'project.completed': ['in_app', 'email'],
      'client.created': ['in_app'],
      'client.message': ['in_app'],
      'invoice.created': ['in_app', 'email'],
      'invoice.paid': ['in_app', 'email'],
      'invoice.overdue': ['in_app', 'email'],
      'system.alert': ['in_app', 'email'],
      'system.update': ['in_app'],
    };

    return defaults[type] || ['in_app'];
  }
}
