import { ExportOptions, ExportResult, ExportColumn } from './types';
import { logger } from '@autocash/core';

export class ExcelExporter {
  // ============================================================================
  // Export Data
  // ============================================================================

  async export(
    data: Record<string, unknown>[],
    columns?: ExportColumn[],
    options?: Partial<ExportOptions>
  ): Promise<ExportResult> {
    // Would use xlsx library in production
    // For now, return CSV format as fallback

    const preparedData = this.prepareData(data, columns);
    const csv = this.toCSV(preparedData);

    const filename = opts?.filename || `export-${Date.now()}.csv`;

    logger.info('Excel exported (as CSV)', { filename, rows: data.length });

    return {
      filename,
      contentType: 'text/csv',
      data: Buffer.from(csv),
      size: Buffer.byteLength(csv),
    };
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private prepareData(
    data: Record<string, unknown>[],
    columns?: ExportColumn[]
  ): Record<string, unknown>[] {
    if (!columns) {
      return data;
    }

    return data.map((row) => {
      const prepared: Record<string, unknown> = {};

      for (const column of columns) {
        const value = row[column.key];
        prepared[column.header] = column.formatter ? column.formatter(value) : value;
      }

      return prepared;
    });
  }

  private toCSV(data: Record<string, unknown>[]): string {
    if (data.length === 0) return '';

    const headers = Object.keys(data[0]);
    const rows = data.map((row) =>
      headers.map((h) => {
        const value = row[h];
        if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
          return `"${value.replace(/"/g, '""')}"`;
        }
        return String(value ?? '');
      })
    );

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  // ============================================================================
  // Multi-sheet Export (placeholder)
  // ============================================================================

  async exportMultiSheet(
    sheets: Array<{
      name: string;
      data: Record<string, unknown>[];
      columns?: ExportColumn[];
    }>,
    options?: Partial<ExportOptions>
  ): Promise<ExportResult> {
    // Would use xlsx library for multi-sheet Excel
    // For now, export first sheet only
    const firstSheet = sheets[0];
    return this.export(firstSheet.data, firstSheet.columns, {
      ...options,
      filename: opts?.filename || `export-${Date.now()}.xlsx`,
    });
  }
}

export const excelExporter = new ExcelExporter();
export default excelExporter;
