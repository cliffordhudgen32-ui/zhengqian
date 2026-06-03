import { Locale, Translation, I18nConfig, TranslationBundle } from './types';
import { logger } from '@autocash/core';

export class I18nService {
  private config: I18nConfig;
  private bundles: Map<string, TranslationBundle> = new Map();
  private cache: Map<string, string> = new Map();

  constructor(config?: Partial<I18nConfig>) {
    this.config = {
      defaultLocale: 'en',
      fallbackLocale: 'en',
      availableLocales: ['en', 'es', 'fr', 'de', 'zh', 'ja'],
      ...config,
    };
  }

  // ============================================================================
  // Translation Loading
  // ============================================================================

  loadBundle(locale: Locale, namespace: string, translations: Translation): void {
    const key = `${locale}:${namespace}`;
    this.bundles.set(key, {
      locale,
      namespace,
      translations,
      updatedAt: new Date(),
    });
    logger.debug('Translation bundle loaded', { locale, namespace });
  }

  // ============================================================================
  // Translation Retrieval
  // ============================================================================

  t(key: string, params?: Record<string, string | number>, locale?: Locale): string {
    const currentLocale = locale || this.config.defaultLocale;
    const cacheKey = `${currentLocale}:${key}:${JSON.stringify(params || {})}`;

    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    const translation = this.getTranslation(key, currentLocale);
    const result = this.interpolate(translation, params);

    this.cache.set(cacheKey, result);
    return result;
  }

  private getTranslation(key: string, locale: Locale): string {
    // Try exact locale
    for (const [, bundle] of this.bundles) {
      if (bundle.locale === locale) {
        const value = this.getValueAtPath(bundle.translations, key);
        if (value) return value;
      }
    }

    // Try fallback locale
    for (const [, bundle] of this.bundles) {
      if (bundle.locale === this.config.fallbackLocale) {
        const value = this.getValueAtPath(bundle.translations, key);
        if (value) return value;
      }
    }

    // Return key as fallback
    return key;
  }

  private getValueAtPath(obj: Translation, path: string): string | null {
    const keys = path.split('.');
    let current: any = obj;

    for (const key of keys) {
      if (current && typeof current === 'object' && key in current) {
        current = current[key];
      } else {
        return null;
      }
    }

    return typeof current === 'string' ? current : null;
  }

  private interpolate(template: string, params?: Record<string, string | number>): string {
    if (!params) return template;

    return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      return params[key] !== undefined ? String(params[key]) : `{{${key}}}`;
    });
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  getAvailableLocales(): Locale[] {
    return this.config.availableLocales;
  }

  getDefaultLocale(): Locale {
    return this.config.defaultLocale;
  }

  formatCurrency(amount: number, locale: Locale, currency: string = 'USD'): string {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
    }).format(amount);
  }

  formatDate(date: Date, locale: Locale, options?: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(locale, options).format(date);
  }

  formatNumber(number: number, locale: Locale): string {
    return new Intl.NumberFormat(locale).format(number);
  }

  formatRelativeTime(date: Date, locale: Locale): string {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

    if (days > 0) return rtf.format(-days, 'day');
    if (hours > 0) return rtf.format(-hours, 'hour');
    if (minutes > 0) return rtf.format(-minutes, 'minute');
    return rtf.format(-seconds, 'second');
  }

  clearCache(): void {
    this.cache.clear();
  }
}

export const i18n = new I18n();
export default i18n;
