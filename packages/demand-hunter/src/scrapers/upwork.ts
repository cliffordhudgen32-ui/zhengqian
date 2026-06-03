import { BaseScraper } from './base';
import { ScrapedDemand } from '../types';
import { DemandSource } from '@prisma/client';
import { logger } from '@autocash/core';

export class UpworkScraper extends BaseScraper {
  constructor() {
    super(DemandSource.UPWORK, 5000); // 5 second rate limit
  }

  async scrape(keywords: string[]): Promise<ScrapedDemand[]> {
    // Upwork scraping requires authentication and special handling
    // This is a placeholder for the actual implementation
    logger.info('Upwork scraper - using placeholder implementation');
    return [];
  }
}
