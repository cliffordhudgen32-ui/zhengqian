export type Locale = 'en' | 'es' | 'fr' | 'de' | 'zh' | 'ja' | 'ko' | 'pt' | 'ar';

export interface Translation {
  [key: string]: string | Translation;
}

export interface I18nConfig {
  defaultLocale: Locale;
  fallbackLocale: Locale;
  availableLocales: Locale[];
}

export interface TranslationBundle {
  locale: Locale;
  namespace: string;
  translations: Translation;
  updatedAt: Date;
}
