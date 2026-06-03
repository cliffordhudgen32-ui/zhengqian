export interface BrowserConfig {
  headless: boolean;
  proxy?: {
    server: string;
    username?: string;
    password?: string;
  };
  userAgent?: string;
  viewport?: {
    width: number;
    height: number;
  };
  timeout?: number;
}

export interface ScrapingResult {
  url: string;
  title: string;
  content: string;
  links: string[];
  metadata: Record<string, unknown>;
  screenshot?: Buffer;
  timestamp: Date;
}

export interface FormField {
  selector: string;
  value: string;
  type?: 'text' | 'email' | 'password' | 'select' | 'checkbox' | 'radio';
}

export interface PageTask {
  id: string;
  type: 'scrape' | 'fill' | 'click' | 'screenshot' | 'wait';
  config: Record<string, unknown>;
  status: 'pending' | 'running' | 'completed' | 'failed';
  result?: unknown;
  error?: string;
}
