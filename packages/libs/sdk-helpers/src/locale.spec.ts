import { getUserLocale, parseLocales, resolveUserLocale } from './locale';

const setNavigatorLanguage = (value: string) => {
  Object.defineProperty(navigator, 'language', {
    value,
    configurable: true,
  });
};

describe('getUserLocale', () => {
  it('lowercases an explicit locale (used as its own fallback)', () => {
    expect(getUserLocale('en-US')).toEqual({
      locale: 'en-us',
      fallback: 'en-us',
    });
  });

  it('falls back to navigator.language with the language part as fallback for xx-YY', () => {
    setNavigatorLanguage('fr-FR');
    expect(getUserLocale('')).toEqual({ locale: 'fr-fr', fallback: 'fr' });
  });

  it('uses navigator.language as-is when it has no region', () => {
    setNavigatorLanguage('de');
    expect(getUserLocale('')).toEqual({ locale: 'de', fallback: 'de' });
  });

  it('returns empty strings when there is no locale and no navigator.language', () => {
    setNavigatorLanguage('');
    expect(getUserLocale('')).toEqual({ locale: '', fallback: '' });
  });
});

describe('parseLocales', () => {
  it('returns a single lowercased locale', () => {
    expect(parseLocales('en-US')).toEqual(['en-us']);
  });

  it('splits a comma and/or whitespace separated list, keeping the order', () => {
    expect(parseLocales('fr-CA, fr ,en')).toEqual(['fr-ca', 'fr', 'en']);
    expect(parseLocales('fr-CA fr  en')).toEqual(['fr-ca', 'fr', 'en']);
  });

  it('drops empty entries, duplicates and quality values', () => {
    expect(parseLocales(',fr;q=0.9,, FR ,en;q=0.8,')).toEqual(['fr', 'en']);
  });

  it('returns an empty list for an empty or missing value', () => {
    expect(parseLocales('')).toEqual([]);
    expect(parseLocales(undefined)).toEqual([]);
  });
});

describe('getUserLocale with a comma-separated value', () => {
  it('keeps it as one locale, as before locales was added', () => {
    expect(getUserLocale('fr-CA,en')).toEqual({
      locale: 'fr-ca,en',
      fallback: 'fr-ca,en',
    });
  });
});

describe('resolveUserLocale', () => {
  const resolved = (
    locale: string,
    available: boolean,
    requestedLocale = locale,
  ) => ({ locale, requestedLocale, available });

  it('picks the most preferred available entry (case-insensitive)', () => {
    expect(resolveUserLocale('', 'fr,de,en', ['EN', 'De'])).toEqual(
      resolved('de', true),
    );
  });

  it('follows the preference order, not the available order', () => {
    expect(resolveUserLocale('', 'en,fr', ['fr', 'en'])).toEqual(
      resolved('en', true),
    );
  });

  it('tries the language part of a list entry before moving to the next entry', () => {
    expect(resolveUserLocale('', 'fr-CA,en', ['fr', 'en'])).toEqual(
      resolved('fr', true, 'fr-ca'),
    );
    expect(resolveUserLocale('', 'de-AT fr', ['fr', 'de'])).toEqual(
      resolved('de', true, 'de-at'),
    );
    expect(resolveUserLocale('', 'pt-BR,fr-CA', ['fr'])).toEqual(
      resolved('fr', true, 'fr-ca'),
    );
  });

  it('prefers an exact match of an entry over its language part', () => {
    expect(resolveUserLocale('', 'fr-CA,en', ['fr', 'fr-ca'])).toEqual(
      resolved('fr-ca', true),
    );
  });

  it('tries the language part of a single locales entry', () => {
    expect(resolveUserLocale('', 'fr-CA', ['fr', 'en'])).toEqual(
      resolved('fr', true, 'fr-ca'),
    );
  });

  it('prefers locales over locale', () => {
    expect(resolveUserLocale('de', 'fr-CA', ['fr', 'de'])).toEqual(
      resolved('fr', true, 'fr-ca'),
    );
  });

  it('does not split the language part of the locale', () => {
    expect(resolveUserLocale('fr-CA', '', ['fr', 'en'])).toEqual(
      resolved('fr-ca', false),
    );
  });

  it('keeps a comma-separated locale as one locale', () => {
    expect(resolveUserLocale('fr-CA,en', '', ['fr', 'en'])).toEqual(
      resolved('fr-ca,en', false),
    );
  });

  it('matches the locale exactly', () => {
    expect(resolveUserLocale('fr', '', ['fr', 'en'])).toEqual(
      resolved('fr', true),
    );
  });

  it('matches the source language (en), which is not a target locale, as unavailable', () => {
    expect(resolveUserLocale('', 'en,fr', ['fr'])).toEqual(
      resolved('en', false),
    );
    expect(resolveUserLocale('', 'de,en-US,fr', ['fr'])).toEqual(
      resolved('en-us', false),
    );
  });

  it('matches the source language like any target locale when it has a translation', () => {
    expect(resolveUserLocale('', 'en,fr', ['fr', 'en'])).toEqual(
      resolved('en', true),
    );
    expect(resolveUserLocale('', 'en-US,fr', ['fr', 'en'])).toEqual(
      resolved('en', true, 'en-us'),
    );
  });

  it('matches the source language before a later entry when only a regional source translation exists', () => {
    expect(resolveUserLocale('', 'en,fr', ['en-US', 'fr'])).toEqual(
      resolved('en', false),
    );
    expect(resolveUserLocale('', 'en-GB,fr', ['en-US', 'fr'])).toEqual(
      resolved('en-gb', false),
    );
  });

  it('returns the most preferred entry as unavailable when none is available', () => {
    expect(resolveUserLocale('', 'pt-BR,it', ['de'])).toEqual(
      resolved('pt-br', false),
    );
    expect(resolveUserLocale('', 'pt-BR,it', undefined)).toEqual(
      resolved('pt-br', false),
    );
  });

  it('matches navigator.language, then its language part', () => {
    setNavigatorLanguage('en-US');
    expect(resolveUserLocale('', '', ['en'])).toEqual(resolved('en', true));
    expect(resolveUserLocale('', '', ['de'])).toEqual(resolved('en-us', false));
  });

  it('returns an empty unavailable locale when there is nothing to resolve', () => {
    setNavigatorLanguage('');
    expect(resolveUserLocale('', '', ['en'])).toEqual(resolved('', false));
  });
});
