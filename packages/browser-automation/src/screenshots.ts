import { Page } from 'playwright';
import { BrowserManager } from './manager';
import { logger } from '@autocash/core';

export interface ScreenshotOptions {
  fullPage?: boolean;
  clip?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  quality?: number;
  type?: 'png' | 'jpeg';
}

export class ScreenshotService {
  private browserManager: BrowserManager;

  constructor(browserManager?: BrowserManager) {
    this.browserManager = browserManager || new BrowserManager();
  }

  // ============================================================================
  // Screenshot Capture
  // ============================================================================

  async captureScreenshot(
    url: string,
    options: ScreenshotOptions = {},
  ): Promise<Buffer> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      await this.browserManager.navigate(page, url);
      await page.waitForTimeout(2000); // Wait for page to fully load

      const buffer = await page.screenshot({
        fullPage: options.fullPage || false,
        clip: options.clip,
        quality: options.quality,
        type: options.type || 'png',
      });

      return buffer;
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  async captureElementScreenshot(
    url: string,
    selector: string,
  ): Promise<Buffer> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      await this.browserManager.navigate(page, url);
      await page.waitForSelector(selector);
      await page.waitForTimeout(1000);

      const element = await page.$(selector);
      if (!element) {
        throw new Error(`Element ${selector} not found`);
      }

      return element.screenshot();
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  async captureMultiplePages(
    urls: string[],
    options: ScreenshotOptions = {},
  ): Promise<Map<string, Buffer>> {
    const results = new Map<string, Buffer>();
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      for (const url of urls) {
        try {
          await this.browserManager.navigate(page, url);
          await page.waitForTimeout(2000);

          const buffer = await page.screenshot({
            fullPage: options.fullPage || false,
            type: options.type || 'png',
          });

          results.set(url, buffer);
        } catch (error) {
          logger.error({ url, error }, 'Screenshot failed');
        }
      }

      return results;
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  // ============================================================================
  // Viewport Screenshots
  // ============================================================================

  async captureDesktop(url: string): Promise<Buffer> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await this.browserManager.navigate(page, url);
      await page.waitForTimeout(2000);

      return page.screenshot({ fullPage: true });
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  async captureMobile(url: string): Promise<Buffer> {
    const contextId = await this.browserManager.createContext('mobile');
    const page = await this.browserManager.createPage(contextId);

    try {
      await page.setViewportSize({ width: 375, height: 812 }); // iPhone X
      await this.browserManager.navigate(page, url);
      await page.waitForTimeout(2000);

      return page.screenshot({ fullPage: true });
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  async captureTablet(url: string): Promise<Buffer> {
    const contextId = await this.browserManager.createContext('tablet');
    const page = await this.browserManager.createPage(contextId);

    try {
      await page.setViewportSize({ width: 768, height: 1024 }); // iPad
      await this.browserManager.navigate(page, url);
      await page.waitForTimeout(2000);

      return page.screenshot({ fullPage: true });
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  // ============================================================================
  // PDF Generation
  // ============================================================================

  async generatePDF(url: string): Promise<Buffer> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      await this.browserManager.navigate(page, url);
      await page.waitForTimeout(2000);

      const pdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20mm',
          right: '20mm',
          bottom: '20mm',
          left: '20mm',
        },
      });

      return pdf;
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }
}

export const screenshotService = new ScreenshotService();
export default screenshotService;
