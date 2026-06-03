import { WebSocket } from 'ws';
import { logger } from '@autocash/core';
import { Notification } from './types';

interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  tenantId: string;
}

export class RealtimeNotifier {
  private clients: Map<string, ConnectedClient> = new Map();

  // ============================================================================
  // Connection Management
  // ============================================================================

  addClient(ws: WebSocket, userId: string, tenantId: string): void {
    this.clients.set(userId, { ws, userId, tenantId });
    logger.debug('WebSocket client connected', { userId });

    ws.on('close', () => {
      this.clients.delete(userId);
      logger.debug('WebSocket client disconnected', { userId });
    });

    ws.on('error', (error) => {
      logger.error({ userId, error }, 'WebSocket error');
      this.clients.delete(userId);
    });
  }

  removeClient(userId: string): void {
    const client = this.clients.get(userId);
    if (client) {
      client.ws.close();
      this.clients.delete(userId);
    }
  }

  // ============================================================================
  // Sending
  // ============================================================================

  sendToUser(userId: string, notification: Notification): void {
    const client = this.clients.get(userId);
    if (!client) return;

    try {
      client.ws.send(JSON.stringify({
        type: 'notification',
        data: notification,
      }));
    } catch (error) {
      logger.error({ userId, error }, 'Failed to send WebSocket message');
      this.clients.delete(userId);
    }
  }

  sendToTenant(tenantId: string, notification: Notification): void {
    for (const client of this.clients.values()) {
      if (client.tenantId === tenantId) {
        try {
          client.ws.send(JSON.stringify({
            type: 'notification',
            data: notification,
          }));
        } catch (error) {
          logger.error({ userId: client.userId, error }, 'Failed to send WebSocket message');
          this.clients.delete(client.userId);
        }
      }
    }
  }

  broadcast(notification: Notification): void {
    for (const client of this.clients.values()) {
      try {
        client.ws.send(JSON.stringify({
          type: 'notification',
          data: notification,
        }));
      } catch (error) {
        logger.error({ userId: client.userId, error }, 'Failed to broadcast');
        this.clients.delete(client.userId);
      }
    }
  }

  // ============================================================================
  // Stats
  // ============================================================================

  getConnectedClients(): number {
    return this.clients.size;
  }

  getClientsByTenant(tenantId: string): number {
    return Array.from(this.clients.values()).filter(
      (c) => c.tenantId === tenantId
    ).length;
  }

  isUserConnected(userId: string): boolean {
    return this.clients.has(userId);
  }
}

export const realtimeNotifier = new RealtimeNotifier();
export default realtimeNotifier;
