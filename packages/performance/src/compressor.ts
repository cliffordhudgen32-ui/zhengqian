import { createGzip, createDeflate, createBrotliCompress } from 'zlib';
import { pipeline } from 'stream/promises';
import { logger } from '@autocash/core';
import { CompressionOptions } from './types';

export class ResponseCompressor {
  private options: CompressionOptions;

  constructor(options?: Partial<CompressionOptions>) {
    this.options = {
      threshold: 1024, // 1KB
      level: 6,
      types: ['application/json', 'text/html', 'text/css', 'application/javascript'],
      ...options,
    };
  }

  // ============================================================================
  // Compression
  // ============================================================================

  async compress(
    data: Buffer | string,
    encoding: 'gzip' | 'deflate' | 'br' = 'gzip'
  ): Promise<Buffer> {
    const input = Buffer.isBuffer(data) ? data : Buffer.from(data);

    if (input.length < this.options.threshold) {
      return input;
    }

    const compressor = this.getCompressor(encoding);
    const chunks: Buffer[] = [];

    return new Promise((resolve, reject) => {
      const { Readable, Writable } = require('stream');
      const readable = new Readable();
      readable.push(input);
      readable.push(null);

      readable.pipe(compressor);

      compressor.on('data', (chunk: Buffer) => chunks.push(chunk));
      compressor.on('end', () => resolve(Buffer.concat(chunks)));
      compressor.on('error', reject);
    });
  }

  private getCompressor(encoding: string) {
    switch (encoding) {
      case 'gzip':
        return createGzip({ level: this.options.level });
      case 'deflate':
        return createDeflate({ level: this.options.level });
      case 'br':
        return createBrotliCompress();
      default:
        return createGzip({ level: this.options.level });
    }
  }

  // ============================================================================
  // Content Type Check
  // ============================================================================

  shouldCompress(contentType: string): boolean {
    return this.options.types.some((type) => contentType.includes(type));
  }

  // ============================================================================
  // Size Analysis
  // ============================================================================

  getCompressionRatio(original: Buffer, compressed: Buffer): number {
    return compressed.length / original.length;
  }

  estimateSavings(data: Buffer): {
    originalSize: number;
    estimatedGzip: number;
    estimatedDeflate: number;
    estimatedBrotli: number;
  } {
    // Rough estimates based on typical compression ratios
    const originalSize = data.length;
    return {
      originalSize,
      estimatedGzip: Math.floor(originalSize * 0.3),
      estimatedDeflate: Math.floor(originalSize * 0.35),
      estimatedBrotli: Math.floor(originalSize * 0.25),
    };
  }
}

export const responseCompressor = new ResponseCompressor();
export default responseCompressor;
