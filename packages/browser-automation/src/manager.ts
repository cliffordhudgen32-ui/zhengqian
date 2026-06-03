import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { logger } from '@autocash/core';
import { BrowserConfig } from './types';

export class BrowserManager {
  private browser: Browser | null = null;
  private contexts: Map<string, BrowserContext> = new Map();
  private config: BrowserConfig;

  constructor(config: Partial<BrowserConfig> = {}) {
    this.config = {
      headless: true,
      viewport: { width: 1920, height: 1080 },
      timeout: 30000,
      ...config,
    };
  }

  // ============================================================================
  // Browser Management
  // ============================================================================

  async launch(): Promise<void> {
    try {
      this.browser = await chromium.launch({
        headless: this.config.headless,
        proxy: this.config.proxy,
      });

      logger.info('Browser launched', { headless: this.config.headless });
    } catch (error) {
      logger.error({ error }, 'Failed to launch browser');
      throw error;
    }
  }

  async close(): Promise<void> {
    for (const context of this.contexts.values()) {
      await context.close();
    }
    this.contexts.clear();

    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }

    logger.info('Browser closed');
  }

  // ============================================================================
  // Context Management
  // ============================================================================

  async createContext(id?: string): Promise<string> {
    if (!this.browser) {
      throw new Error('Browser not launched');
    }

    const contextId = id || `ctx-${Date.now()}`;
    const context = await this.browser.newContext({
      viewport: this.config.viewport,
      userAgent: this.config.userAgent,
    });

    this.contexts.set(contextId, context);
    return contextId;
  }

  async getContext(id: string): Promise<BrowserContext> {
    const context = this.contexts.get(id);
    if (!context) {
      throw new Error(`Context ${id} not found`);
    }
    return context;
  }

  async closeContext(id: string): Promise<void> {
    const context = this.contexts.get(id);
    if (context) {
      await context.close();
      this.contexts.delete(id);
    }
  }

  // ============================================================================
  // Page Operations
  // ============================================================================

  async createPage(contextId: string): Promise<Page> {
    const context = await this.getContext(contextId);
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        logger.debug({ text: msg.text() }, 'Browser console error');
      }
    });

    return page;
  }

  async navigate(page: Page, url: string): Promise<void> {
    try {
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: this.config.timeout,
      });
      logger.debug({ url }, 'Page navigated');
    } catch (error) {
      logger.error({ url, error }, 'Navigation failed');
      throw error;
    }
  }

  async waitForSelector(page: Page, selector: string, timeout?: number): Promise<void> {
    await page.waitForSelector(selector, {
      timeout: timeout || this.config.timeout,
    });
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  async getPageContent(page: Page): Promise<string> {
    return page.content();
  }

  async getPageTitle(page: Page): Promise<string> {
    return page.title();
  }

  async getPageUrl(page: Page): Promise<string> {
    return page.url();
  }

  async takeScreenshot(page: Page, path?: string): Promise<Buffer> {
    const buffer = await page.screenshot({
      path,
      fullPage: false,
    });
    return buffer;
  }

  async evaluate<T>(page: Page, fn: () => T): Promise<T> {
    return page.evaluate(fn);
  }

  isRunning(): boolean {
    return this.browser !== null;
  }
}

export const browserManager = new BrowserManager();
export default browserManager;
