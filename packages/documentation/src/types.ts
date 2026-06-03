export interface DocSection {
  id: string;
  title: string;
  description: string;
  pages: DocPage[];
  order: number;
}

export interface DocPage {
  id: string;
  title: string;
  slug: string;
  content: string;
  order: number;
  metadata?: Record<string, unknown>;
}

export interface APIEndpointDoc {
  method: string;
  path: string;
  summary: string;
  description: string;
  parameters?: ParameterDoc[];
  requestBody?: RequestBodyDoc;
  responses: ResponseDoc[];
  examples?: ExampleDoc[];
}

export interface ParameterDoc {
  name: string;
  in: string;
  type: string;
  required: boolean;
  description: string;
  example?: unknown;
}

export interface RequestBodyDoc {
  contentType: string;
  schema: Record<string, unknown>;
  example?: unknown;
}

export interface ResponseDoc {
  status: number;
  description: string;
  schema?: Record<string, unknown>;
  example?: unknown;
}

export interface ExampleDoc {
  title: string;
  request?: Record<string, unknown>;
  response?: Record<string, unknown>;
}
