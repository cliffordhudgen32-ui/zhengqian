import { logger } from '@autocash/core';

interface PoolConfig {
  min: number;
  max: number;
  idleTimeout: number;
  acquireTimeout: number;
}

interface PoolConnection<T> {
  id: string;
  connection: T;
  lastUsed: number;
  inUse: boolean;
}

export class ConnectionPool<T> {
  private connections: PoolConnection<T>[] = [];
  private waitQueue: Array<{
    resolve: (connection: T) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
  }> = [];
  private config: PoolConfig;
  private factory: () => Promise<T>;
  private destroyer: (connection: T) => Promise<void>;
  private idCounter = 0;

  constructor(
    factory: () => Promise<T>,
    destroyer: (connection: T) => Promise<void>,
    config?: Partial<PoolConfig>
  ) {
    this.factory = factory;
    this.destroyer = destroyer;
    this.config = {
      min: config?.min || 2,
      max: config?.max || 10,
      idleTimeout: config?.idleTimeout || 30000,
      acquireTimeout: config?.acquireTimeout || 10000,
    };

    this.initialize();
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  private async initialize(): Promise<void> {
    const promises: Promise<void>[] = [];
    for (let i = 0; i < this.config.min; i++) {
      promises.push(this.createConnection());
    }
    await Promise.all(promises);
    logger.info('Connection pool initialized', { min: this.config.min, max: this.config.max });
  }

  private async createConnection(): Promise<void> {
    const connection = await this.factory();
    this.connections.push({
      id: `conn-${++this.idCounter}`,
      connection,
      lastUsed: Date.now(),
      inUse: false,
    });
  }

  // ============================================================================
  // Acquire/Release
  // ============================================================================

  async acquire(): Promise<T> {
    // Try to get an idle connection
    const idleConnection = this.connections.find((c) => !c.inUse);
    if (idleConnection) {
      idleConnection.inUse = true;
      idleConnection.lastUsed = Date.now();
      return idleConnection.connection;
    }

    // Create new connection if under limit
    if (this.connections.length < this.config.max) {
      await this.createConnection();
      const newConnection = this.connections[this.connections.length - 1];
      newConnection.inUse = true;
      return newConnection.connection;
    }

    // Wait for a connection
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        const index = this.waitQueue.findIndex((w) => w.resolve === resolve);
        if (index !== -1) {
          this.waitQueue.splice(index, 1);
        }
        reject(new Error('Acquire timeout'));
      }, this.config.acquireTimeout);

      this.waitQueue.push({ resolve, reject, timeout });
    });
  }

  async release(connection: T): Promise<void> {
    const poolConnection = this.connections.find(
      (c) => c.connection === connection
    );

    if (!poolConnection) {
      logger.warn('Connection not found in pool');
      return;
    }

    poolConnection.inUse = false;
    poolConnection.lastUsed = Date.now();

    // Check if there are waiting requests
    if (this.waitQueue.length > 0) {
      const waiter = this.waitQueue.shift()!;
      clearTimeout(waiter.timeout);
      poolConnection.inUse = true;
      waiter.resolve(connection);
    }
  }

  // ============================================================================
  // Maintenance
  // ============================================================================

  private async cleanup(): Promise<void> {
    const now = Date.now();
    const idleConnections = this.connections.filter(
      (c) => !c.inUse && now - c.lastUsed > this.config.idleTimeout
    );

    // Keep at least min connections
    const removable = idleConnections.slice(
      0,
      this.connections.length - this.config.min
    );

    for (const conn of removable) {
      try {
        await this.destroyer(conn.connection);
        const index = this.connections.indexOf(conn);
        if (index !== -1) {
          this.connections.splice(index, 1);
        }
      } catch (error) {
        logger.error({ connectionId: conn.id, error }, 'Failed to destroy connection');
      }
    }

    if (removable.length > 0) {
      logger.debug('Cleaned up idle connections', { count: removable.length });
    }
  }

  // ============================================================================
  // Stats
  // ============================================================================

  getStats(): {
    total: number;
    idle: number;
    inUse: number;
    waiting: number;
  } {
    const idle = this.connections.filter((c) => !c.inUse).length;
    const inUse = this.connections.filter((c) => c.inUse).length;

    return {
      total: this.connections.length,
      idle,
      inUse,
      waiting: this.waitQueue.length,
    };
  }

  // ============================================================================
  // Shutdown
  // ============================================================================

  async shutdown(): Promise<void> {
    // Clear cleanup interval
    // Reject all waiting requests
    for (const waiter of this.waitQueue) {
      clearTimeout(waiter.timeout);
      waiter.reject(new Error('Pool shutting down'));
    }
    this.waitQueue = [];

    // Destroy all connections
    const destroyPromises = this.connections.map((c) =>
      this.destroyer(c.connection).catch((error) =>
        logger.error({ connectionId: c.id, error }, 'Failed to destroy connection')
      )
    );

    await Promise.all(destroyPromises);
    this.connections = [];

    logger.info('Connection pool shut down');
  }
}
