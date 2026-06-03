import { BaseScraper } from './base';
import { ScrapedDemand } from '../types';
import { DemandSource } from '@prisma/client';
import { logger } from '@autocash/core';

export class GithubScraper extends BaseScraper {
  constructor() {
    super(DemandSource.GITHUB, 2000); // 2 second rate limit
  }

  async scrape(keywords: string[]): Promise<ScrapedDemand[]> {
    // GitHub Issues API for finding bounties and requests
    logger.info('GitHub scraper - using placeholder implementation');
    return [];
  }
}
