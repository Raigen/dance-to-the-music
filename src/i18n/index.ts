import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { FALLBACK_LANGUAGE, resources, SUPPORTED_LANGUAGES, type Language } from './resources';

export { FALLBACK_LANGUAGE, SUPPORTED_LANGUAGES, type Language } from './resources';

/** Maps a device language code to a supported language; anything else gets German. */
export function resolveLanguage(languageCode: string | null | undefined): Language {
  return SUPPORTED_LANGUAGES.find((language) => language === languageCode) ?? FALLBACK_LANGUAGE;
}

const i18n = createInstance();

// Resources are bundled and initAsync is off, so init finishes synchronously
// and the first render already has its strings.
i18n.use(initReactI18next).init({
  resources,
  lng: resolveLanguage(getLocales()[0]?.languageCode),
  fallbackLng: FALLBACK_LANGUAGE,
  supportedLngs: SUPPORTED_LANGUAGES,
  ns: Object.keys(resources.de),
  defaultNS: 'common',
  initAsync: false,
  // React already escapes rendered strings.
  interpolation: { escapeValue: false },
});

export default i18n;
