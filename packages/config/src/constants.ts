// AutoCash OS - Application Constants

// ============================================================================
// API
// ============================================================================
export const API_VERSION = 'v1';
export const MAX_REQUEST_SIZE = '10mb';
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

// ============================================================================
// AUTH
// ============================================================================
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const MAX_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MINUTES = 15;

// ============================================================================
// AI
// ============================================================================
export const AI_MODELS = {
  CLAUDE: {
    OPUS: 'claude-opus-4-20250514',
    SONNET: 'claude-sonnet-4-20250514',
    HAIKU: 'claude-3-5-haiku-20241022',
  },
  OPENAI: {
    GPT4_TURBO: 'gpt-4-turbo',
    GPT4: 'gpt-4',
    GPT35_TURBO: 'gpt-3.5-turbo',
    O1_PREVIEW: 'o1-preview',
    O1_MINI: 'o1-mini',
  },
} as const;

export const MAX_AI_TOKENS = 4096;
export const AI_TIMEOUT_MS = 60000;

// ============================================================================
// SCRAPING
// ============================================================================
export const SCRAPING_SOURCES = {
  REDDIT: 'reddit',
  TWITTER: 'twitter',
  UPWORK: 'upwork',
  FIVERR: 'fiverr',
  INDIEHACKERS: 'indiehackers',
  PRODUCTHUNT: 'producthunt',
  GITHUB: 'github',
  LINKEDIN: 'linkedin',
} as const;

export const SCRAPING_INTERVAL_MS = 300000; // 5 minutes
export const MAX_CONCURRENT_SCRAPERS = 5;

// ============================================================================
// QUEUE
// ============================================================================
export const QUEUE_NAMES = {
  DEMAND_HUNTING: 'demand-hunting',
  OFFER_GENERATION: 'offer-generation',
  CONTENT_CREATION: 'content-creation',
  CLIENT_COMMUNICATION: 'client-communication',
  DELIVERY: 'delivery',
  GROWTH: 'growth',
  BILLING: 'billing',
  NOTIFICATIONS: 'notifications',
} as const;

// ============================================================================
// CACHE
// ============================================================================
export const CACHE_TTL = {
  SHORT: 60, // 1 minute
  MEDIUM: 300, // 5 minutes
  LONG: 3600, // 1 hour
  DAY: 86400, // 1 day
} as const;

// ============================================================================
// BUSINESS
// ============================================================================
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD'] as const;
export const DEFAULT_CURRENCY = 'USD';

export const DEMAND_SCORE_THRESHOLDS = {
  LOW: 30,
  MEDIUM: 60,
  HIGH: 80,
  CRITICAL: 90,
} as const;

export const PRICING_MODELS = ['FIXED', 'HOURLY', 'SUBSCRIPTION', 'USAGE_BASED', 'TIERED'] as const;

// ============================================================================
// PROJECT TYPES
// ============================================================================
export const PROJECT_TYPES = [
  'WEBSITE',
  'WEB_APP',
  'MOBILE_APP',
  'AI_AGENT',
  'CHROME_EXTENSION',
  'DISCORD_BOT',
  'API',
  'AUTOMATION',
  'CONTENT',
  'DESIGN',
] as const;

// ============================================================================
// WEBHOOK EVENTS
// ============================================================================
export const WEBHOOK_EVENTS = {
  DEMAND_DISCOVERED: 'demand.discovered',
  DEMAND_QUALIFIED: 'demand.qualified',
  OFFER_CREATED: 'offer.created',
  OFFER_ACCEPTED: 'offer.accepted',
  PROJECT_COMPLETED: 'project.completed',
  INVOICE_PAID: 'invoice.paid',
  CLIENT_CREATED: 'client.created',
  SUBSCRIPTION_CREATED: 'subscription.created',
  SUBSCRIPTION_CANCELLED: 'subscription.cancelled',
} as const;

// ============================================================================
// RATE LIMITS
// ============================================================================
export const RATE_LIMITS = {
  GLOBAL: { max: 100, windowMs: 60000 },
  AUTH: { max: 5, windowMs: 900000 },
  API: { max: 1000, windowMs: 60000 },
  AI: { max: 50, windowMs: 60000 },
  SCRAPING: { max: 20, windowMs: 60000 },
} as const;
