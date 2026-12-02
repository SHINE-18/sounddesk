import { en, type TranslationSchema } from './en';
import { useAppStore } from '../store/useAppStore';

export type SupportedLocale = 'en' | 'hi' | 'gu' | 'ml';

export interface LocaleOption {
  code: SupportedLocale;
  nativeLabel: string;
  available: boolean;
}

export const SUPPORTED_LOCALES: LocaleOption[] = [
  { code: 'en', nativeLabel: 'English', available: true },
  { code: 'hi', nativeLabel: 'हिन्दी (Hindi)', available: false },
  { code: 'gu', nativeLabel: 'ગુજરાતી (Gujarati)', available: false },
  { code: 'ml', nativeLabel: 'മലയാളം (Malayalam)', available: false },
];

type DeepLeafPaths<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends readonly string[]
    ? `${Prefix}${K}`
    : T[K] extends Record<string, unknown>
      ? DeepLeafPaths<T[K], `${Prefix}${K}.`>
      : `${Prefix}${K}`;
}[keyof T & string];

export type TranslationKey = DeepLeafPaths<TranslationSchema>;

type PartialDeep<T> = {
  [K in keyof T]?: T[K] extends Record<string, unknown> ? PartialDeep<T[K]> : T[K];
};

/**
 * Locale registry. Future Phase 4 translation packs for Hindi, Gujarati,
 * and Malayalam register here and inherit English fallbacks for missing keys.
 */
const LOCALE_BUNDLES: Record<SupportedLocale, PartialDeep<TranslationSchema>> = {
  en,
  hi: {},
  gu: {},
  ml: {},
};

function readPath(obj: unknown, key: string): unknown {
  const parts = key.split('.');
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function formatMessage(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) =>
    vars[name] !== undefined ? String(vars[name]) : `{${name}}`,
  );
}

/**
 * Pure translation helper safe to call outside React and inside Node tests.
 */
export function translate(
  locale: SupportedLocale,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const bundle = LOCALE_BUNDLES[locale] ?? en;
  const raw = readPath(bundle, key) ?? readPath(en, key);
  if (typeof raw !== 'string') {
    return key;
  }
  return formatMessage(raw, vars);
}

/**
 * Lookup string arrays (such as lesson listening checklists) safely.
 */
export function translateList(locale: SupportedLocale, key: TranslationKey): readonly string[] {
  const bundle = LOCALE_BUNDLES[locale] ?? en;
  const raw = readPath(bundle, key) ?? readPath(en, key);
  return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
}

/**
 * React hook returning bound translation helpers subscribed to active locale.
 */
export function useT() {
  const locale = useAppStore((s) => s.locale);
  const setLocale = useAppStore((s) => s.setLocale);
  return {
    locale,
    setLocale,
    t: (key: TranslationKey, vars?: Record<string, string | number>) =>
      translate(locale, key, vars),
    tList: (key: TranslationKey) => translateList(locale, key),
  };
}

