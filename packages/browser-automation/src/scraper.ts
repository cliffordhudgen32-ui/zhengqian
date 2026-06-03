import { Page } from 'playwright';
import { BrowserManager } from './manager';
import { logger } from '@autocash/core';
import { ScrapingResult } from './types';

export class ScrapingEngine {
  private browserManager: BrowserManager;

  constructor(browserManager?: BrowserManager) {
    this.browserManager = browserManager || new BrowserManager();
  }

  // ============================================================================
  // Basic Scraping
  // ============================================================================

  async scrapePage(url: string): Promise<ScrapingResult> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      await this.browserManager.navigate(page, url);

      const title = await this.browserManager.getPageTitle(page);
      const content = await this.extractContent(page);
      const links = await this.extractLinks(page);
      const metadata = await this.extractMetadata(page);

      return {
        url,
        title,
        content,
        links,
        metadata,
        timestamp: new Date(),
      };
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  async scrapeMultiple(urls: string[]): Promise<ScrapingResult[]> {
    const results: ScrapingResult[] = [];

    for (const url of urls) {
      try {
        const result = await this.scrapePage(url);
        results.push(result);
      } catch (error) {
        logger.error({ url, error }, 'Failed to scrape URL');
      }
    }

    return results;
  }

  // ============================================================================
  // Content Extraction
  // ============================================================================

  private async extractContent(page: Page): Promise<string> {
    return page.evaluate(() => {
      // Remove scripts and styles
      const scripts = document.querySelectorAll('script, style, noscript');
      scripts.forEach((el) => el.remove());

      // Get main content
      const main = document.querySelector('main, article, .content, #content');
      if (main) return main.textContent?.trim() || '';

      // Fallback to body
      return document.body.textContent?.trim() || '';
    });
  }

  private async extractLinks(page: Page): Promise<string[]> {
    return page.evaluate(() => {
      const links = Array.from(document.querySelectorAll('a[href]'));
      return links
        .map((a) => (a as HTMLAnchorElement).href)
        .filter((href) => href.startsWith('http'));
    });
  }

  private async extractMetadata(page: Page): Promise<Record<string, unknown>> {
    return page.evaluate(() => {
      const metadata: Record<string, string> = {};

      // Meta tags
      const metaTags = document.querySelectorAll('meta[name], meta[property]');
      metaTags.forEach((meta) => {
        const name = meta.getAttribute('name') || meta.getAttribute('property');
        const content = meta.getAttribute('content');
        if (name && content) {
          metadata[name] = content;
        }
      });

      // Open Graph
      const ogTitle = document.querySelector('meta[property="og:title"]');
      const ogDescription = document.querySelector('meta[property="og:description"]');
      const ogImage = document.querySelector('meta[property="og:image"]');

      if (ogTitle) metadata.ogTitle = ogTitle.getAttribute('content') || '';
      if (ogDescription) metadata.ogDescription = ogDescription.getAttribute('content') || '';
      if (ogImage) metadata.ogImage = ogImage.getAttribute('content') || '';

      return metadata;
    });
  }

  // ============================================================================
  // Advanced Scraping
  // ============================================================================

  async scrapeWithInfiniteScroll(
    url: string,
    maxScrolls: number = 10,
    scrollDelay: number = 1000,
  ): Promise<ScrapingResult> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      await this.browserManager.navigate(page, url);

      // Scroll to load more content
      for (let i = 0; i < maxScrolls; i++) {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(scrollDelay);

        // Check if new content loaded
        const previousHeight = await page.evaluate(() => document.body.scrollHeight);
        await page.waitForTimeout(500);
        const currentHeight = await page.evaluate(() => document.body.scrollHeight);

        if (currentHeight === previousHeight) {
          break;
        }
      }

      const title = await this.browserManager.getPageTitle(page);
      const content = await this.extractContent(page);
      const links = await this.extractLinks(page);
      const metadata = await this.extractMetadata(page);

      return {
        url,
        title,
        content,
        links,
        metadata,
        timestamp: new Date(),
      };
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  async scrapeSinglePage(url: string): Promise<ScrapingResult> {
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      await this.browserManager.navigate(page, url);

      // Wait for content to load
      await page.waitForTimeout(2000);

      const title = await this.browserManager.getPageTitle(page);
      const content = await this.extractContent(page);
      const links = await this.extractLinks(page);
      const metadata = await this.extractMetadata(page);

      return {
        url,
        title,
        content,
        links,
        metadata,
        timestamp: new Date(),
      };
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }

  async scrapeWithPagination(
    baseUrl: string,
    nextSelector: string,
    maxPages: number = 5,
  ): Promise<ScrapingResult[]> {
    const results: ScrapingResult[] = [];
    const contextId = await this.browserManager.createContext();
    const page = await this.browserManager.createPage(contextId);

    try {
      let currentUrl = baseUrl;
      let pageCount = 0;

      while (currentUrl && pageCount < maxPages) {
        await this.browserManager.navigate(page, currentUrl);

        const title = await this.browserManager.getPageTitle(page);
        const content = await this.extractContent(page);
        const links = await this.extractLinks(page);
        const metadata = await this.extractMetadata(page);

        results.push({
          url: currentUrl,
          title,
          content,
          links,
          metadata,
          timestamp: new Date(),
        });

        // Find next page link
        const nextLink = await page.evaluate((selector) => {
          const next = document.querySelector(selector);
          return next ? (next as HTMLAnchorElement).href : null;
        }, nextSelector);

        currentUrl = nextLink || '';
        pageCount++;
      }

      return results;
    } finally {
      await this.browserManager.closeContext(contextId);
    }
  }
}

export const scrapingEngine = new ScrapingEngine();
export default scrapingEngine;
