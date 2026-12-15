import { createSingletonMixin, getUserLocale } from '@descope/sdk-helpers';

/**
 * Exposes the widget's locale to mixins that need it (HTML fetching, flow propagation).
 * Mirrors web-component's BaseDescopeWc locale handling:
 *  - `locale` getter returns the raw attribute value, defaulting to '' when unset (like themeMixin's
 *    theme/styleId), so callers can pass it straight to setAttribute without emitting "undefined".
 *  - `localeCandidates` returns the lowercased locales to try, most-specific first: the resolved
 *    locale and then its language-only fallback (e.g. 'en-us' then 'en'), matching the
 *    order of getUserLocale (also used by the web-component). Falls back to navigator.language.
 *  - `firstAvailableLocale(availableLocales)` returns the most-specific candidate that the consumer
 *    actually publishes (e.g. a widget's config.json targetLocales), or '' when none match.
 */
export const localeMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class LocaleMixinClass extends superclass {
      get locale(): string {
        return this.getAttribute('locale') || '';
      }

      get localeCandidates(): string[] {
        const { locale, fallback } = getUserLocale(this.locale);
        return [...new Set([locale, fallback].filter(Boolean))];
      }

      firstAvailableLocale(availableLocales: string[]): string {
        const available = (availableLocales ?? []).map((l) => l.toLowerCase());
        // localeCandidates are already lowercased, most-specific first.
        return this.localeCandidates.find((c) => available.includes(c)) ?? '';
      }
    },
);
