export interface ExportOptions {
  format: 'csv' | 'json' | 'excel';
  filename?: string;
  includeHeaders?: boolean;
  delimiter?: string;
  encoding?: string;
}

export interface ExportResult {
  filename: string;
  contentType: string;
  data: Buffer | string;
  size: number;
}

export interface ExportColumn {
  key: string;
  header: string;
  formatter?: (value: unknown) => string;
}
