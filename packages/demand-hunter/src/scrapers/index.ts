import { DemandSource } from '@prisma/client';
import { BaseScraper } from './base';
import { RedditScraper } from './reddit';
import { TwitterScraper } from './twitter';
import { UpworkScraper } from './upwork';
import { GithubScraper } from './github';
import { ProductHuntScraper } from './producthunt';

export class ScraperFactory {
  private static scrapers: Map<DemandSource, () => BaseScraper> = new Map([
    [DemandSource.REDDIT, () => new RedditScraper()],
    [DemandSource.TWITTER, () => new TwitterScraper()],
    [DemandSource.UPWORK, () => new UpworkScraper()],
    [DemandSource.GITHUB, () => new GithubScraper()],
    [DemandSource.PRODUCTHUNT, () => new ProductHuntScraper()],
  ]);

  static create(source: DemandSource): BaseScraper {
    const factory = this.scrapers.get(source);
    if (!factory) {
      throw new Error(`No scraper registered for source: ${source}`);
    }
    return factory();
  }

  static register(source: DemandSource, factory: () => BaseScraper): void {
    this.scrapers.set(source, factory);
  }

  static getAvailableSources(): DemandSource[] {
    return Array.from(this.scrapers.keys());
  }
}

// Export all scrapers
export { BaseScraper } from './base';
export { RedditScraper } from './reddit';
export { TwitterScraper } from './twitter';
export { UpworkScraper } from './upwork';
export { GithubScraper } from './github';
export { ProductHuntScraper } from './producthunt';
