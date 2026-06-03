import { NotificationType, NotificationChannel } from './types';
import { logger } from '@autocash/core';

interface UserPreferences {
  userId: string;
  channels: Partial<Record<NotificationType, NotificationChannel[]>>;
  quietHours?: {
    start: string;
    end: string;
    timezone: string;
  };
  emailDigest?: 'daily' | 'weekly' | 'none';
}

export class NotificationPreferences {
  private preferences: Map<string, UserPreferences> = new Map();

  // ============================================================================
  // Get/Set Preferences
  // ============================================================================

  async getPreferences(userId: string): Promise<UserPreferences> {
    const existing = this.preferences.get(userId);
    if (existing) {
      return existing;
    }

    // Return defaults
    return {
      userId,
      channels: {},
      emailDigest: 'daily',
    };
  }

  async updatePreferences(
    userId: string,
    updates: Partial<UserPreferences>,
  ): Promise<void> {
    const existing = await this.getPreferences(userId);
    const updated = { ...existing, ...updates };
    this.preferences.set(userId, updated);
    logger.info('Notification preferences updated', { userId });
  }

  // ============================================================================
  // Channel Filtering
  // ============================================================================

  async getChannelsForNotification(
    userId: string,
    type: NotificationType,
  ): Promise<NotificationChannel[]> {
    const prefs = await this.getPreferences(userId);

    // Check quiet hours
    if (this.isQuietHours(prefs.quietHours)) {
      return ['in_app']; // Only in-app during quiet hours
    }

    // Get configured channels for this type
    const channels = prefs.channels[type];
    if (channels && channels.length > 0) {
      return channels;
    }

    // Return defaults
    return this.getDefaultChannels(type);
  }

  private isQuietHours(quietHours?: { start: string; end: string; timezone: string }): boolean {
    if (!quietHours) return false;

    const now = new Date();
    const timezone = quietHours.timezone || 'UTC';

    // Simple time check (would use proper timezone library in production)
    const hours = now.getHours();
    const startHour = parseInt(quietHours.start.split(':')[0]);
    const endHour = parseInt(quietHours.end.split(':')[0]);

    if (startHour > endHour) {
      // Overnight quiet hours
      return hours >= startHour || hours < endHour;
    } else {
      return hours >= startHour && hours < endHour;
    }
  }

  private getDefaultChannels(type: NotificationType): NotificationChannel[] {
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

  // ============================================================================
  // Batch Operations
  // ============================================================================

  async setAllChannels(
    userId: string,
    channels: NotificationChannel[],
  ): Promise<void> {
    const types: NotificationType[] = [
      'demand.discovered',
      'demand.qualified',
      'offer.created',
      'offer.accepted',
      'offer.rejected',
      'project.created',
      'project.completed',
      'client.created',
      'client.message',
      'invoice.created',
      'invoice.paid',
      'invoice.overdue',
      'system.alert',
      'system.update',
    ];

    const channelsMap: Partial<Record<NotificationType, NotificationChannel[]>> = {};
    for (const type of types) {
      channelsMap[type] = channels;
    }

    await this.updatePreferences(userId, { channels: channelsMap });
  }

  async disableAllNotifications(userId: string): Promise<void> {
    await this.setAllChannels(userId, []);
  }

  async enableDefaultNotifications(userId: string): Promise<void> {
    const prefs = await this.getPreferences(userId);
    delete prefs.channels; // Reset to defaults
    this.preferences.set(userId, prefs);
  }
}
