import { ExportOptions, ExportResult } from './types';
import { logger } from '@autocash/core';

export class JSONExporter {
  // ============================================================================
  // Export Data
  // ============================================================================

  async export(
    data: unknown,
    options?: Partial<ExportOptions>
  ): Promise<ExportResult> {
    const opts: ExportOptions = {
      format: 'json',
      encoding: 'utf-8',
      ...options,
    };

    const json = JSON.stringify(data, null, 2);
    const filename = opts.filename || `export-${Date.now()}.json`;

    logger.info('JSON exported', { filename });

    return {
      filename,
      contentType: 'application/json',
      data: Buffer.from(json, opts.encoding),
      size: Buffer.byteLength(json),
    };
  }

  // ============================================================================
  // Export with Metadata
  // ============================================================================

  async exportWithMetadata(
    data: unknown,
    metadata: Record<string, unknown>,
    options?: Partial<ExportOptions>
  ): Promise<ExportResult> {
    const exportData = {
      metadata: {
        exportedAt: new Date().toISOString(),
        ...metadata,
      },
      data,
    };

    return this.export(exportData, options);
  }

  // ============================================================================
  // Pretty Print
  // ============================================================================

  async exportPretty(
    data: unknown,
    options?: Partial<ExportOptions>
  ): Promise<ExportResult> {
    const json = JSON.stringify(data, null, 4);
    const filename = opts?.filename || `export-${Date.now()}.json`;

    return {
      filename,
      contentType: 'application/json',
      data: Buffer.from(json),
      size: Buffer.byteLength(json),
    };
  }

  // ============================================================================
  // Minified
  // ============================================================================

  async exportMinified(
    data: unknown,
    options?: Partial<ExportOptions>
  ): Promise<ExportResult> {
    const json = JSON.stringify(data);
    const filename = opts?.filename || `export-${Date.now()}.json`;

    return {
      filename,
      contentType: 'application/json',
      data: Buffer.from(json),
      size: Buffer.byteLength(json),
    };
  }
}

export const jsonExporter = new JSONExporter();
export default jsonExporter;
