import { ScrapedDemand } from '../types';
import { DemandSource } from '@prisma/client';

export abstract class BaseScraper {
  protected source: DemandSource;
  protected rateLimit: number;
  protected lastRequestTime: number = 0;

  constructor(source: DemandSource, rateLimit: number = 1000) {
    this.source = source;
    this.rateLimit = rateLimit;
  }

  abstract scrape(keywords: string[]): Promise<ScrapedDemand[]>;

  protected async rateLimitWait(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    if (timeSinceLastRequest < this.rateLimit) {
      await new Promise((resolve) =>
        setTimeout(resolve, this.rateLimit - timeSinceLastRequest),
      );
    }
    this.lastRequestTime = Date.now();
  }

  protected generateId(url: string): string {
    // Extract meaningful ID from URL
    const match = url.match(/\/([a-zA-Z0-9_-]+)$/);
    return match?.[1] || Buffer.from(url).toString('base64').slice(0, 20);
  }

  protected extractTags(text: string): string[] {
    const tagPatterns = [
      /\[(.*?)\]/g, // [tag]
      /#(\w+)/g, // #tag
      /tags?:\s*(.*?)(?:\n|$)/gi, // tags: tag1, tag2
    ];

    const tags = new Set<string>();
    for (const pattern of tagPatterns) {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        if (match[1]) {
          match[1].split(/[,\s]+/).forEach((tag) => {
            if (tag.length > 2) tags.add(tag.toLowerCase());
          });
        }
      }
    }

    return Array.from(tags).slice(0, 10);
  }

  protected extractBudget(text: string): { min?: number; max?: number; currency: string } | undefined {
    const budgetPatterns = [
      /\$\s*(\d[\d,]*(?:\.\d{2})?)\s*[-–]\s*\$\s*(\d[\d,]*(?:\.\d{2})?)/,
      /budget:?\s*\$?\s*(\d[\d,]*(?:\.\d{2})?)/i,
      /(\d[\d,]*)\s*(?:USD|EUR|GBP)/,
    ];

    for (const pattern of budgetPatterns) {
      const match = text.match(pattern);
      if (match) {
        if (match[2]) {
          return {
            min: parseFloat(match[1].replace(/,/g, '')),
            max: parseFloat(match[2].replace(/,/g, '')),
            currency: 'USD',
          };
        }
        return {
          max: parseFloat(match[1].replace(/,/g, '')),
          currency: 'USD',
        };
      }
    }

    return undefined;
  }
}
