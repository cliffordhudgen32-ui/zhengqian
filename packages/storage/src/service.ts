import { Client as MinioClient } from 'minio';
import { v4 as uuid } from 'uuid';
import { env } from '@autocash/config';
import { logger } from '@autocash/core';
import { StorageConfig, UploadResult, FileMetadata, DownloadResult } from './types';

export class StorageService {
  private client: MinioClient;
  private bucket: string;

  constructor(config?: Partial<StorageConfig>) {
    const fullConfig: StorageConfig = {
      endpoint: config?.endpoint || 'localhost',
      port: config?.port || 9000,
      accessKey: config?.accessKey || 'minioadmin',
      secretKey: config?.secretKey || 'minioadmin',
      bucket: config?.bucket || 'autocash',
      useSSL: config?.useSSL || false,
    };

    this.bucket = fullConfig.bucket;
    this.client = new MinioClient({
      endPoint: fullConfig.endpoint,
      port: fullConfig.port,
      useSSL: fullConfig.useSSL,
      accessKey: fullConfig.accessKey,
      secretKey: fullConfig.secretKey,
    });
  }

  // ============================================================================
  // Bucket Management
  // ============================================================================

  async ensureBucket(): Promise<void> {
    const exists = await this.client.bucketExists(this.bucket);
    if (!exists) {
      await this.client.makeBucket(this.bucket);
      logger.info('Bucket created', { bucket: this.bucket });
    }
  }

  async setBucketPolicy(policy: string): Promise<void> {
    await this.client.setBucketPolicy(this.bucket, policy);
  }

  // ============================================================================
  // Upload Operations
  // ============================================================================

  async uploadFile(
    file: Buffer | NodeJS.ReadableStream,
    originalName: string,
    contentType: string,
    tenantId: string,
    options?: {
      folder?: string;
      tags?: string[];
      metadata?: Record<string, string>;
    },
  ): Promise<UploadResult> {
    await this.ensureBucket();

    const key = this.generateKey(originalName, options?.folder);
    const metadata = {
      'Content-Type': contentType,
      'X-Tenant-Id': tenantId,
      'X-Original-Name': originalName,
      ...(options?.metadata || {}),
    };

    const result = await this.client.putObject(
      this.bucket,
      key,
      file,
      undefined,
      metadata,
    );

    const url = await this.getPresignedUrl(key);

    logger.info('File uploaded', { key, size: result.size });

    return {
      key,
      url,
      size: result.size,
      contentType,
      etag: result.etag,
    };
  }

  async uploadMultiple(
    files: Array<{
      buffer: Buffer;
      originalname: string;
      mimetype: string;
    }>,
    tenantId: string,
    folder?: string,
  ): Promise<UploadResult[]> {
    const results: UploadResult[] = [];

    for (const file of files) {
      const result = await this.uploadFile(
        file.buffer,
        file.originalname,
        file.mimetype,
        tenantId,
        { folder },
      );
      results.push(result);
    }

    return results;
  }

  // ============================================================================
  // Download Operations
  // ============================================================================

  async downloadFile(key: string): Promise<DownloadResult> {
    const stream = await this.client.getObject(this.bucket, key);
    const stat = await this.client.statObject(this.bucket, key);

    return {
      stream,
      metadata: {
        key,
        originalName: (stat.metaData?.['X-Original-Name'] as string) || key,
        contentType: stat.contentType || 'application/octet-stream',
        size: stat.size,
        uploadedBy: (stat.metaData?.['X-Tenant-Id'] as string) || 'unknown',
        tenantId: (stat.metaData?.['X-Tenant-Id'] as string) || 'unknown',
        createdAt: stat.lastModified,
      },
    };
  }

  async getFileMetadata(key: string): Promise<FileMetadata> {
    const stat = await this.client.statObject(this.bucket, key);

    return {
      key,
      originalName: (stat.metaData?.['X-Original-Name'] as string) || key,
      contentType: stat.contentType || 'application/octet-stream',
      size: stat.size,
      uploadedBy: (stat.metaData?.['X-Uploaded-By'] as string) || 'unknown',
      tenantId: (stat.metaData?.['X-Tenant-Id'] as string) || 'unknown',
      createdAt: stat.lastModified,
    };
  }

  // ============================================================================
  // URL Generation
  // ============================================================================

  async getPresignedUrl(key: string, expiry: number = 3600): Promise<string> {
    return this.client.presignedGetObject(this.bucket, key, expiry);
  }

  async getPresignedUploadUrl(
    key: string,
    contentType: string,
    expiry: number = 3600,
  ): Promise<string> {
    return this.client.presignedPutObject(this.bucket, key, expiry);
  }

  // ============================================================================
  // Delete Operations
  // ============================================================================

  async deleteFile(key: string): Promise<void> {
    await this.client.removeObject(this.bucket, key);
    logger.info('File deleted', { key });
  }

  async deleteMultiple(keys: string[]): Promise<void> {
    await this.client.removeObjects(this.bucket, keys);
    logger.info('Multiple files deleted', { count: keys.length });
  }

  async deleteByPrefix(prefix: string): Promise<void> {
    const objectsList = await this.listObjects(prefix);
    const keys = objectsList.map((obj) => obj.name);
    if (keys.length > 0) {
      await this.client.removeObjects(this.bucket, keys);
    }
  }

  // ============================================================================
  // List Operations
  // ============================================================================

  async listObjects(
    prefix: string = '',
    maxKeys: number = 1000,
  ): Promise<Array<{ name: string; size: number; lastModified: Date }>> {
    const objects: Array<{ name: string; size: number; lastModified: Date }> = [];

    const stream = this.client.listObjects(this.bucket, prefix, true);

    return new Promise((resolve, reject) => {
      stream.on('data', (obj) => {
        if (objects.length < maxKeys) {
          objects.push({
            name: obj.name || '',
            size: obj.size || 0,
            lastModified: obj.lastModified || new Date(),
          });
        }
      });

      stream.on('end', () => resolve(objects));
      stream.on('error', reject);
    });
  }

  async listByTenant(tenantId: string): Promise<FileMetadata[]> {
    const objects = await this.listObjects(`tenants/${tenantId}/`);
    const metadata: FileMetadata[] = [];

    for (const obj of objects) {
      try {
        const meta = await this.getFileMetadata(obj.name);
        metadata.push(meta);
      } catch {
        // Skip if metadata retrieval fails
      }
    }

    return metadata;
  }

  // ============================================================================
  // Utilities
  // ============================================================================

  private generateKey(originalName: string, folder?: string): string {
    const timestamp = Date.now();
    const random = uuid().slice(0, 8);
    const ext = originalName.split('.').pop() || '';
    const baseName = originalName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9]/g, '-');

    const parts = ['uploads'];
    if (folder) parts.push(folder);
    parts.push(`${timestamp}-${random}-${baseName}.${ext}`);

    return parts.join('/');
  }

  async fileExists(key: string): Promise<boolean> {
    try {
      await this.client.statObject(this.bucket, key);
      return true;
    } catch {
      return false;
    }
  }

  async copyFile(sourceKey: string, destKey: string): Promise<void> {
    await this.client.copyObject(
      this.bucket,
      destKey,
      `${this.bucket}/${sourceKey}`,
      undefined,
    );
  }
}

export const storageService = new StorageService();
export default storageService;
