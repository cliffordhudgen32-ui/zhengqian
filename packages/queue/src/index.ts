import { Queue, Worker, Job, QueueOptions, WorkerOptions } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '@autocash/config';
import { logger } from '@autocash/core';

// ============================================================================
// Redis Connection
// ============================================================================

let connection: Redis | null = null;

export function getRedisConnection(): Redis {
  if (!connection) {
    connection = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    connection.on('error', (error) => {
      logger.error({ error }, 'Redis connection error');
    });

    connection.on('connect', () => {
      logger.info('Redis connected');
    });
  }
  return connection;
}

export async function closeRedisConnection(): Promise<void> {
  if (connection) {
    await connection.quit();
    connection = null;
  }
}

// ============================================================================
// Queue Manager
// ============================================================================

export interface QueueConfig {
  name: string;
  concurrency?: number;
  limiter?: {
    max: number;
    duration: number;
  };
}

export class QueueManager {
  private queues: Map<string, Queue> = new Map();
  private workers: Map<string, Worker> = new Map();

  createQueue(config: QueueConfig): Queue {
    if (this.queues.has(config.name)) {
      return this.queues.get(config.name)!;
    }

    const queueOptions: QueueOptions = {
      connection: getRedisConnection(),
      prefix: env.REDIS_PREFIX,
      defaultJobOptions: {
        removeOnComplete: 100,
        removeOnFail: 50,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    };

    if (config.limiter) {
      queueOptions.limiter = config.limiter;
    }

    const queue = new Queue(config.name, queueOptions);
    this.queues.set(config.name, queue);
    return queue;
  }

  createWorker<T = unknown>(
    config: QueueConfig,
    processor: (job: Job<T>) => Promise<void>,
  ): Worker {
    if (this.workers.has(config.name)) {
      return this.workers.get(config.name)!;
    }

    const workerOptions: WorkerOptions = {
      connection: getRedisConnection(),
      prefix: env.REDIS_PREFIX,
      concurrency: config.concurrency || 5,
      limiter: config.limiter,
    };

    const worker = new Worker(config.name, processor, workerOptions);

    worker.on('completed', (job) => {
      logger.info({ jobId: job.id, queue: config.name }, 'Job completed');
    });

    worker.on('failed', (job, error) => {
      logger.error({ jobId: job?.id, queue: config.name, error }, 'Job failed');
    });

    worker.on('error', (error) => {
      logger.error({ queue: config.name, error }, 'Worker error');
    });

    this.workers.set(config.name, worker);
    return worker;
  }

  async addJob<T = unknown>(
    queueName: string,
    data: T,
    options?: {
      priority?: number;
      delay?: number;
      jobId?: string;
    },
  ): Promise<Job<T>> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      throw new Error(`Queue ${queueName} not found`);
    }

    return queue.add(queueName, data, {
      priority: options?.priority,
      delay: options?.delay,
      jobId: options?.jobId,
    });
  }

  async getJobCounts(queueName: string): Promise<Record<string, number>> {
    const queue = this.queues.get(queueName);
    if (!queue) {
      return {};
    }

    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
    ]);

    return { waiting, active, completed, failed, delayed };
  }

  async close(): Promise<void> {
    for (const worker of this.workers.values()) {
      await worker.close();
    }
    for (const queue of this.queues.values()) {
      await queue.close();
    }
    this.workers.clear();
    this.queues.clear();
  }
}

export const queueManager = new QueueManager();
export default queueManager;
