import { WebSocketServer as WSServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { v4 as uuid } from 'uuid';
import { logger } from '@autocash/core';
import { WebSocketConfig, WebSocketClient, WebSocketMessage } from './types';

export class WebSocketServer {
  private wss: WSServer | null = null;
  private clients: Map<string, WebSocketClient> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private config: Required<WebSocketConfig>;

  constructor(config: Partial<WebSocketConfig> = {}) {
    this.config = {
      port: config.port || 8080,
      path: config.path || '/ws',
      heartbeatInterval: config.heartbeatInterval || 30000,
      maxPayload: config.maxPayload || 1024 * 1024, // 1MB
    };
  }

  // ============================================================================
  // Server Lifecycle
  // ============================================================================

  start(): Promise<void> {
    return new Promise((resolve) => {
      this.wss = new WSServer({
        port: this.config.port,
        path: this.config.path,
        maxPayload: this.config.maxPayload,
      });

      this.wss.on('connection', (ws, req) => {
        this.handleConnection(ws, req);
      });

      this.wss.on('error', (error) => {
        logger.error({ error }, 'WebSocket server error');
      });

      this.startHeartbeat();

      logger.info('WebSocket server started', { port: this.config.port });
      resolve();
    });
  }

  stop(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    for (const client of this.clients.values()) {
      client.ws.close();
    }
    this.clients.clear();

    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }

    logger.info('WebSocket server stopped');
  }

  // ============================================================================
  // Connection Handling
  // ============================================================================

  private handleConnection(ws: WebSocket, req: IncomingMessage): void {
    const clientId = uuid();
    const client: WebSocketClient = {
      id: clientId,
      ws,
      isAlive: true,
      lastActivity: Date.now(),
    };

    this.clients.set(clientId, client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      this.handleMessage(client, data.toString());
    });

    ws.on('close', () => {
      this.clients.delete(clientId);
      logger.debug('Client disconnected', { clientId });
    });

    ws.on('error', (error) => {
      logger.error({ clientId, error }, 'Client error');
      this.clients.delete(clientId);
    });

    // Send welcome message
    this.send(client, {
      type: 'connected',
      data: { clientId },
    });

    logger.debug('Client connected', { clientId });
  }

  private handleMessage(client: WebSocketClient, data: string): void {
    try {
      const message: WebSocketMessage = JSON.parse(data);
      client.lastActivity = Date.now();

      // Handle different message types
      switch (message.type) {
        case 'auth':
          this.handleAuth(client, message);
          break;
        case 'ping':
          this.send(client, { type: 'pong', id: message.id });
          break;
        case 'subscribe':
          this.handleSubscribe(client, message);
          break;
        case 'unsubscribe':
          this.handleUnsubscribe(client, message);
          break;
        default:
          logger.debug('Unknown message type', { type: message.type });
      }
    } catch (error) {
      logger.error({ clientId: client.id, error }, 'Invalid message');
    }
  }

  private handleAuth(client: WebSocketClient, message: WebSocketMessage): void {
    const { userId, tenantId } = message.data as any;
    client.userId = userId;
    client.tenantId = tenantId;

    this.send(client, {
      type: 'auth_success',
      data: { userId, tenantId },
    });

    logger.debug('Client authenticated', { clientId: client.id, userId });
  }

  private handleSubscribe(client: WebSocketClient, message: WebSocketMessage): void {
    const { channel } = message.data as any;
    // Would implement channel subscription logic
    logger.debug('Client subscribed', { clientId: client.id, channel });
  }

  private handleUnsubscribe(client: WebSocketClient, message: WebSocketMessage): void {
    const { channel } = message.data as any;
    // Would implement channel unsubscription logic
    logger.debug('Client unsubscribed', { clientId: client.id, channel });
  }

  // ============================================================================
  // Sending Messages
  // ============================================================================

  send(client: WebSocketClient, message: WebSocketMessage): void {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(JSON.stringify({
        ...message,
        timestamp: message.timestamp || Date.now(),
      }));
    }
  }

  sendToUser(userId: string, message: WebSocketMessage): void {
    for (const client of this.clients.values()) {
      if (client.userId === userId) {
        this.send(client, message);
      }
    }
  }

  sendToTenant(tenantId: string, message: WebSocketMessage): void {
    for (const client of this.clients.values()) {
      if (client.tenantId === tenantId) {
        this.send(client, message);
      }
    }
  }

  broadcast(message: WebSocketMessage): void {
    for (const client of this.clients.values()) {
      this.send(client, message);
    }
  }

  // ============================================================================
  // Heartbeat
  // ============================================================================

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      for (const client of this.clients.values()) {
        if (!client.isAlive) {
          client.ws.terminate();
          this.clients.delete(client.id);
          continue;
        }

        client.isAlive = false;
        client.ws.ping();
      }
    }, this.config.heartbeatInterval);
  }

  // ============================================================================
  // Stats
  // ============================================================================

  getStats(): {
    totalClients: number;
    authenticatedClients: number;
    tenants: string[];
  } {
    const authenticated = Array.from(this.clients.values()).filter(
      (c) => c.userId
    );
    const tenants = [...new Set(
      Array.from(this.clients.values())
        .map((c) => c.tenantId)
        .filter(Boolean)
    )];

    return {
      totalClients: this.clients.size,
      authenticatedClients: authenticated.length,
      tenants,
    };
  }
}
