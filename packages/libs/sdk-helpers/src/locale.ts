// The language flows and widgets are written in. It is not part of their targetLocales, since its
// content is the default (not translated) content. Update it if a different source language is
// ever supported.
const SOURCE_LANGUAGE = 'en';

export type Locale = {
  locale: string;
  fallback: string;
};

export type ResolvedLocale = {
  locale: string;
  // the user's locale that `locale` was picked for (e.g. 'fr-ca' when `locale` is 'fr'), to report
  requestedLocale: string;
  // whether `locale` is one of the available locales (e.g. a flow's targetLocales)
  available: boolean;
};

/**
 * Splits a `locales` preference list into its lowercased entries, in preference order.
 * Entries are separated by commas and/or whitespace ('fr-CA,fr,en', or an OIDC ui_locales value
 * 'fr-CA fr en'). Quality values copied from an Accept-Language header ('fr;q=0.9') are ignored,
 * so the order of the entries is what counts.
 */
export function parseLocales(locales: string): string[] {
  const entries = (locales || '')
    .split(/[\s,]+/)
    .map((entry) => entry.split(';')[0].trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(entries)];
}

/**
 * Resolves the user-facing locale, shared by the web-component flow runtime and the widget mixins
 * so both resolve locale identically.
 *
 * Order:
 *  1. Explicit locale argument (lowercased), used as its own fallback
 *  2. navigator.language (lowercased), with the language part as fallback for 'xx-YY' forms
 *  3. Empty strings
 */
export function getUserLocale(locale: string): Locale {
  if (locale) {
    return { locale: locale.toLowerCase(), fallback: locale.toLowerCase() };
  }
  const nl = navigator.language;
  if (!nl) {
    return { locale: '', fallback: '' };
  }

  if (nl.includes('-')) {
    return {
      locale: nl.toLowerCase(),
      fallback: nl.split('-')[0].toLowerCase(),
    };
  }

  return { locale: nl.toLowerCase(), fallback: nl.toLowerCase() };
}

/**
 * Picks the most preferred candidate that matches `availableLocales` (case-insensitive).
 * The candidates are every entry of the `locales` preference list, or, when it is empty, the
 * `locale` and its fallback from `getUserLocale` (e.g. navigator.language 'en-us' then 'en').
 * Each candidate is tried in order, and matches when:
 *  - it is in `availableLocales`
 *  - only for a `locales` entry: its language part is (e.g. 'fr-ca' matches 'fr'). `locale` is then
 *    the available locale, and `requestedLocale` keeps the entry
 *  - the source language ('en') is not in `availableLocales`, and the candidate is in it
 *    (e.g. 'en', 'en-us'). Its content is the default content, so it is returned with
 *    `available: false`
 * When none matches, returns the most preferred candidate with `available: false`, so callers
 * still report the user's locale (e.g. to the server) while rendering the default content.
 */
export function resolveUserLocale(
  locale: string,
  locales: string,
  availableLocales: string[],
): ResolvedLocale {
  const available = (availableLocales ?? []).map((l) => l.toLowerCase());
  const list = parseLocales(locales);
  const { locale: userLocale, fallback } = getUserLocale(locale);
  const candidates = list.length
    ? list
    : [...new Set([userLocale, fallback].filter(Boolean))];
  // only `locales` entries match their language part. A single `locale` stays exact, as it was
  // before `locales` was added (e.g. locale 'fr-CA' does not match 'fr')
  const matchLanguage = list.length > 0;
  const getLanguage = (l: string) => l.split('-')[0];
  // when the source language itself has a translation, match it like any other target locale.
  // A regional one only ('en-us') does not count, so 'en' still matches the default content
  const matchSourceLanguage = !available.includes(SOURCE_LANGUAGE);

  // the locale that a candidate matches, if any
  const matchCandidate = (c: string): string | undefined => {
    const language = getLanguage(c);
    if (available.includes(c)) return c;
    if (matchLanguage && available.includes(language)) return language;
    if (matchSourceLanguage && language === SOURCE_LANGUAGE) return c;
    return undefined;
  };

  const requestedLocale =
    candidates.find((c) => matchCandidate(c)) ?? candidates[0] ?? '';
  const matched = matchCandidate(requestedLocale) ?? requestedLocale;
  return {
    locale: matched,
    requestedLocale,
    available: available.includes(matched),
  };
}
