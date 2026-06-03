export interface StorageConfig {
  endpoint: string;
  port: number;
  accessKey: string;
  secretKey: string;
  bucket: string;
  useSSL: boolean;
}

export interface UploadResult {
  key: string;
  url: string;
  size: number;
  contentType: string;
  etag: string;
}

export interface FileMetadata {
  key: string;
  originalName: string;
  contentType: string;
  size: number;
  uploadedBy: string;
  tenantId: string;
  tags?: string[];
  metadata?: Record<string, string>;
  createdAt: Date;
}

export interface DownloadResult {
  stream: NodeJS.ReadableStream;
  metadata: FileMetadata;
}
