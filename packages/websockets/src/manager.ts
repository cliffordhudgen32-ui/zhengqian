import { WebSocketServer } from './server';
import { WebSocketMessage } from './types';
import { logger } from '@autocash/core';

export class WebSocketManager {
  private server: WebSocketServer | null = null;
  private static instance: WebSocketManager;

  private constructor() {}

  static getInstance(): WebSocketManager {
    if (!WebSocketManager.instance) {
      WebSocketManager.instance = new WebSocketManager();
    }
    return WebSocketManager.instance;
  }

  // ============================================================================
  // Server Management
  // ============================================================================

  async start(port: number = 8080): Promise<void> {
    if (this.server) {
      logger.warn('WebSocket server already running');
      return;
    }

    this.server = new WebSocketServer({ port });
    await this.server.start();
  }

  stop(): void {
    if (this.server) {
      this.server.stop();
      this.server = null;
    }
  }

  isRunning(): boolean {
    return this.server !== null;
  }

  // ============================================================================
  // Convenience Methods
  // ============================================================================

  sendToUser(userId: string, message: WebSocketMessage): void {
    this.server?.sendToUser(userId, message);
  }

  sendToTenant(tenantId: string, message: WebSocketMessage): void {
    this.server?.sendToTenant(tenantId, message);
  }

  broadcast(message: WebSocketMessage): void {
    this.server?.broadcast(message);
  }

  // ============================================================================
  // Stats
  // ============================================================================

  getStats() {
    return this.server?.getStats() || {
      totalClients: 0,
      authenticatedClients: 0,
      tenants: [],
    };
  }
}

export const wsManager = WebSocketManager.getInstance();
export default wsManager;
