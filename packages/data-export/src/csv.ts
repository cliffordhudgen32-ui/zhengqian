import { stringify } from 'csv-stringify/sync';
import { ExportOptions, ExportResult, ExportColumn } from './types';
import { logger } from '@autocash/core';

export class CSVExporter {
  // ============================================================================
  // Export Data
  // ============================================================================

  async export(
    data: Record<string, unknown>[],
    columns?: ExportColumn[],
    options?: Partial<ExportOptions>
  ): Promise<ExportResult> {
    const opts: ExportOptions = {
      format: 'csv',
      includeHeaders: true,
      delimiter: ',',
      encoding: 'utf-8',
      ...options,
    };

    // Prepare data
    const preparedData = this.prepareData(data, columns);

    // Generate CSV
    const csv = stringify(preparedData, {
      header: opts.includeHeaders,
      delimiter: opts.delimiter,
    });

    const filename = opts.filename || `export-${Date.now()}.csv`;

    logger.info('CSV exported', { filename, rows: data.length });

    return {
      filename,
      contentType: 'text/csv',
      data: Buffer.from(csv, opts.encoding),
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

  // ============================================================================
  // Pre-built Formatters
  // ============================================================================

  static formatDate(date: Date | string): string {
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  }

  static formatDateTime(date: Date | string): string {
    return new Date(date).toISOString();
  }

  static formatCurrency(amount: number, currency: string = 'USD'): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount);
  }

  static formatPercentage(value: number): string {
    return `${value.toFixed(2)}%`;
  }

  // ============================================================================
  // Pre-built Column Definitions
  // ============================================================================

  static demandColumns: ExportColumn[] = [
    { key: 'id', header: 'ID' },
    { key: 'title', header: 'Title' },
    { key: 'description', header: 'Description' },
    { key: 'source', header: 'Source' },
    { key: 'valueScore', header: 'Value Score' },
    { key: 'status', header: 'Status' },
    { key: 'createdAt', header: 'Created At', formatter: (v) => this.formatDateTime(v as string) },
  ];

  static offerColumns: ExportColumn[] = [
    { key: 'id', header: 'ID' },
    { key: 'title', header: 'Title' },
    { key: 'description', header: 'Description' },
    { key: 'finalPrice', header: 'Price' },
    { key: 'status', header: 'Status' },
    { key: 'createdAt', header: 'Created At', formatter: (v) => this.formatDateTime(v as string) },
  ];

  static clientColumns: ExportColumn[] = [
    { key: 'id', header: 'ID' },
    { key: 'name', header: 'Name' },
    { key: 'email', header: 'Email' },
    { key: 'company', header: 'Company' },
    { key: 'status', header: 'Status' },
    { key: 'score', header: 'Score' },
    { key: 'createdAt', header: 'Created At', formatter: (v) => this.formatDateTime(v as string) },
  ];

  static invoiceColumns: ExportColumn[] = [
    { key: 'id', header: 'ID' },
    { key: 'invoiceNumber', header: 'Invoice #', header: 'Invoice Number' },
    { key: 'total', header: 'Total', formatter: (v) => this.formatCurrency(v as number) },
    { key: 'status', header: 'Status' },
    { key: 'createdAt', header: 'Created At', formatter: (v) => this.formatDateTime(v as string) },
    { key: 'paidAt', header: 'Paid At', formatter: (v) => v ? this.formatDateTime(v as string) : '' },
  ];
}

export const csvExporter = new CSVExporter();
export default csvExporter;
