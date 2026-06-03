import axios from 'axios';
import { BaseScraper } from './base';
import { ScrapedDemand } from '../types';
import { DemandSource } from '@prisma/client';
import { logger } from '@autocash/core';

export class RedditScraper extends BaseScraper {
  private subreddits: string[] = [
    'forhire',
    'freelance',
    'Entrepreneur',
    'startups',
    'SaaS',
    'webdev',
    'reactjs',
    'node',
    'smallbusiness',
    'digital_marketing',
  ];

  constructor() {
    super(DemandSource.REDDIT, 2000); // 2 second rate limit
  }

  async scrape(keywords: string[]): Promise<ScrapedDemand[]> {
    const demands: ScrapedDemand[] = [];

    for (const subreddit of this.subreddits) {
      try {
        const subredditDemands = await this.scrapeSubreddit(subreddit, keywords);
        demands.push(...subredditDemands);
      } catch (error) {
        logger.error({ subreddit, error }, 'Failed to scrape subreddit');
      }
    }

    return demands;
  }

  private async scrapeSubreddit(
    subreddit: string,
    keywords: string[],
  ): Promise<ScrapedDemand[]> {
    await this.rateLimitWait();

    const demands: ScrapedDemand[] = [];

    try {
      // Use Reddit's public JSON API
      const response = await axios.get(
        `https://www.reddit.com/r/${subreddit}/new.json?limit=25`,
        {
          headers: {
            'User-Agent': 'AutoCashOS/1.0 (Demand Hunter)',
          },
          timeout: 10000,
        },
      );

      const posts = response.data?.data?.children || [];

      for (const post of posts) {
        const data = post.data;
        const text = `${data.title} ${data.selftext || ''}`.toLowerCase();

        // Check if any keywords match
        const hasKeyword = keywords.some((kw) =>
          text.includes(kw.toLowerCase()),
        );

        if (hasKeyword || this.isHiringPost(data)) {
          demands.push({
            source: DemandSource.REDDIT,
            sourceUrl: `https://reddit.com${data.permalink}`,
            sourceId: data.id,
            title: data.title,
            description: data.selftext || data.title,
            rawContent: data.selftext,
            tags: this.extractTags(data.title),
            location: this.extractLocation(data.title),
            metadata: {
              subreddit: data.subreddit,
              score: data.score,
              numComments: data.num_comments,
              author: data.author,
              created: data.created_utc,
            },
          });
        }
      }
    } catch (error) {
      logger.error({ subreddit, error }, 'Reddit API error');
    }

    return demands;
  }

  private isHiringPost(post: any): boolean {
    const hiringKeywords = [
      'hiring', 'looking for', 'need a', 'seeking',
      'freelancer', 'contractor', 'project', 'budget',
    ];

    return hiringKeywords.some((kw) =>
      post.title.toLowerCase().includes(kw),
    );
  }

  private extractLocation(text: string): string | undefined {
    const locationPatterns = [
      /\[([A-Z]{2})\]/, // [US], [UK]
      /\b(remote|worldwide|anywhere)\b/i,
    ];

    for (const pattern of locationPatterns) {
      const match = text.match(pattern);
      if (match) return match[1];
    }

    return undefined;
  }
}
