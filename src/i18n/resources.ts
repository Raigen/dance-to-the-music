import deCommon from './locales/de/common.json';
import deInfo from './locales/de/info.json';
import deNavigation from './locales/de/navigation.json';
import deSession from './locales/de/session.json';
import enCommon from './locales/en/common.json';
import enInfo from './locales/en/info.json';
import enNavigation from './locales/en/navigation.json';
import enSession from './locales/en/session.json';

/** German is the source language: its keys define the typed `t()` keys. */
export const de = {
  common: deCommon,
  navigation: deNavigation,
  info: deInfo,
  session: deSession,
};

export const resources = {
  de,
  en: {
    common: enCommon,
    navigation: enNavigation,
    info: enInfo,
    session: enSession,
  },
} as const;

export const SUPPORTED_LANGUAGES = ['de', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

export const FALLBACK_LANGUAGE: Language = 'de';
