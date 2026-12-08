import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';

import { useSettings } from '@/store/settings';
import type { Lang, Localized } from '@/types';
import { common } from './strings/common';
import { discoverStrings } from './strings/discover';
import { searchStrings } from './strings/search';

/**
 * UI strings live in ./strings/*.ts as { sr: {...}, en: {...} } objects, one file per area,
 * merged here into a single namespace. Use t('search.title') etc.
 */
const parts = [common, searchStrings, discoverStrings];
const merge = (lang: Lang) => Object.assign({}, ...parts.map((p) => p[lang]));

i18n.use(initReactI18next).init({
  resources: { sr: { translation: merge('sr') }, en: { translation: merge('en') } },
  lng: useSettings.getState().lang,
  fallbackLng: 'sr',
  interpolation: { escapeValue: false },
  returnNull: false,
});

// Keep i18next in sync with the persisted language (also after rehydration).
useSettings.subscribe((s) => {
  if (i18n.language !== s.lang) i18n.changeLanguage(s.lang);
});

export default i18n;

/** Current language + helper to pick the right side of a Localized text. */
export function useLang() {
  const lang = useSettings((s) => s.lang);
  const { t } = useTranslation();
  const loc = (x: Localized | undefined | null) => (x ? x[lang] || x.sr || x.en : '');
  const locList = (x: { sr: string[]; en: string[] }) => (x[lang]?.length ? x[lang] : x.sr.length ? x.sr : x.en);
  return { lang, t, loc, locList };
}
