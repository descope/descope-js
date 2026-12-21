import { JWTResponse, SdkFnWrapper } from '@descope/core-js-sdk';
import Cookies from 'js-cookie';
import { jwtDecode } from 'jwt-decode';
import { BeforeRequestHook, WebJWTResponse } from '../../types';
import {
  ID_TOKEN_KEY,
  KNOWN_DEVICE_TOKEN_KEY,
  REFRESH_COOKIE_NAME_KEY,
  REFRESH_TOKEN_KEY,
  SESSION_TOKEN_KEY,
  TRUSTED_DEVICE_TOKEN_KEY,
} from './constants';
import {
  getLocalStorage,
  removeLocalStorage,
  setLocalStorage,
} from '../helpers';
import { CookieConfig, LastCookieOptions, SameSite } from './types';
import logger from '../helpers/logger';

// The longest a refresh holds the lock, it covers the HTTP client's worst case:
// 4 attempts that each end in a Cloudflare 524 after ~100s, plus the retry delays
const REFRESH_LOCK_HOLD_MS = 7 * 60 * 1000;

// Runs fn while holding a lock shared by all tabs of the origin
// Waiting tabs queue with no timeout, the holder releases the lock when fn settles or after REFRESH_LOCK_HOLD_MS
// so a refresh that hangs lets the waiting tabs through one at a time instead of all at once
// fn runs without the lock (same as before the lock existed) when the browser cannot give one:
// - no Web Locks API: older browsers, some webviews, and pages served over plain http (secure contexts only)
// - the lock request rejects: e.g. a sandboxed iframe without allow-same-origin, or a document being unloaded
const withLock = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
  if (!navigator.locks?.request) return fn();

  let acquired = false;
  let result: Promise<T>;
  try {
    await navigator.locks.request(name, async () => {
      acquired = true;
      result = fn();
      let timer: ReturnType<typeof setTimeout>;
      const holdLimit = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, REFRESH_LOCK_HOLD_MS);
      });
      await Promise.race([result.catch(() => {}), holdLimit]);
      clearTimeout(timer);
    });
  } catch (error) {
    if (acquired) throw error;
    logger.debug(
      'Could not acquire refresh lock, refreshing without it',
      error,
    );
    return fn();
  }
  return result;
};

// localStorage writes reach other tabs asynchronously, so a tab can get the lock before
// the previous holder's new refresh token shows up in its localStorage
// IndexedDB commits are visible to every tab once they complete, so the holder records when it rotated
// (no token data) and a waiting tab uses it to know its localStorage is stale and wait for the write
const ROTATION_WAIT_MS = 1000;
// The marker is only a hint, so an IndexedDB that never settles must not hold up the refresh
const ROTATION_STORE_TIMEOUT_MS = 500;

const idbRequest = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const accessRotationStore = async <T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> => {
  try {
    const open = indexedDB.open('descope-refresh', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('rotations');
    const db = await idbRequest(open);
    try {
      const tx = db.transaction('rotations', mode);
      const result = idbRequest(fn(tx.objectStore('rotations')));
      // a failed request also fails the transaction, which is the error handled below
      result.catch(() => {});
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
      return await result;
    } finally {
      db.close();
    }
  } catch (error) {
    logger.debug('Could not access the refresh rotation marker', error);
    return undefined;
  }
};

const withRotationStore = <T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> => {
  if (typeof indexedDB === 'undefined') return Promise.resolve(undefined);
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), ROTATION_STORE_TIMEOUT_MS);
  });
  return Promise.race([accessRotationStore(mode, fn), timeout]).finally(() =>
    clearTimeout(timer),
  );
};

const markRotated = (lockName: string) =>
  withRotationStore('readwrite', (store) => store.put(Date.now(), lockName));

const getRotatedAt = (lockName: string) =>
  withRotationStore<number>('readonly', (store) => store.get(lockName));

// Resolves when getToken() differs from staleToken, or after ROTATION_WAIT_MS
const waitForTokenChange = (getToken: () => string, staleToken: string) =>
  new Promise<void>((resolve) => {
    const done = () => {
      window.removeEventListener('storage', onStorage);
      clearTimeout(timer);
      resolve();
    };
    const onStorage = () => {
      if (getToken() !== staleToken) done();
    };
    const timer = setTimeout(done, ROTATION_WAIT_MS);
    window.addEventListener('storage', onStorage);
    onStorage();
  });

/**
 * Store the session JWT as a cookie on the given domain and path with the given expiration.
 * This is useful so that the application backend will automatically get the cookie for the session
 * @param name cookie name
 * @param value The JWT to store as a cookie
 * @param cookieParams configuration that is usually returned from the JWT
 */
function setJwtTokenCookie(
  name: string,
  value: string,
  authInfo: Partial<
    WebJWTResponse & { cookieSameSite: SameSite; cookieSecure: boolean }
  >,
) {
  if (value) {
    const {
      cookieDomain,
      cookiePath,
      cookieSameSite,
      cookieExpiration,
      cookieSecure,
    } = authInfo;
    const expires = new Date(cookieExpiration * 1000); // we are getting response from the server in seconds instead of ms
    // Since its a JS cookie, we don't set the domain because we want the cookie to be on the same domain as the application
    const domainMatches = isCurrentDomainOrParentDomain(cookieDomain);
    Cookies.set(name, value, {
      path: cookiePath,
      domain: domainMatches ? cookieDomain : undefined,
      expires,
      sameSite: cookieSameSite,
      secure: cookieSecure,
    });
  }
}

/*
 * Check if the cookie domain is the same as the current domain or the parent domain
 * Examples:
 * 1. cookie domain: 'example.com', current domain: 'example.com' => true
 * 2. cookie domain: 'example.com', current domain: 'sub.example.com' => true
 * 3. cookie domain: 'example.com', current domain: 'sub.sub.example.com' => true
 * 4. cookie domain: 'example.com', current domain: 'another.com' => false
 * 5. cookie domain: 'example.com', current domain: 'example.co.il' => false
 */
function isCurrentDomainOrParentDomain(cookieDomain: string): boolean {
  const currentDomain = window.location.hostname;
  const currentDomainParts = currentDomain.split('.');
  const cookieDomainParts = cookieDomain?.split('.');

  // check if the cookie domain items are the last items in the current domain
  const currentDomainSuffix = currentDomainParts
    .slice(-cookieDomainParts?.length)
    .join('.');
  return currentDomainSuffix === cookieDomain;
}

const getSessionCookieName = (sessionTokenViaCookie?: CookieConfig) => {
  return sessionTokenViaCookie?.['cookieName'] || SESSION_TOKEN_KEY;
};

const getRefreshCookieName = (refreshTokenViaCookie?: CookieConfig) => {
  return refreshTokenViaCookie?.['cookieName'] || REFRESH_TOKEN_KEY;
};

// ML-DSA session tokens are ~3.5 KB, too large for a cookie
const isMlDsaToken = (token: string) => {
  try {
    return !!jwtDecode(token, { header: true }).alg?.startsWith('ML-DSA');
  } catch (e) {
    return false;
  }
};

export const persistTokens = (
  authInfo = {} as Partial<WebJWTResponse>,
  sessionTokenViaCookie: boolean | CookieConfig = false,
  storagePrefix = '',
  refreshTokenViaCookie: boolean | CookieConfig = false,
): LastCookieOptions | undefined => {
  // persist refresh token
  const { sessionJwt, refreshJwt, trustedDeviceJwt, knownDeviceJwt } = authInfo;
  let cookieOptions: LastCookieOptions | undefined;

  if (refreshJwt) {
    if (refreshTokenViaCookie) {
      // clear local storage refresh token if exists
      removeLocalStorage(`${storagePrefix}${REFRESH_TOKEN_KEY}`);
      // Cookie configs will fallback to default values in both cases
      // 1. refreshTokenViaCookie is a boolean
      // 2. refreshTokenViaCookie is an object without the property
      const cookieSameSite = refreshTokenViaCookie['sameSite'] || 'Strict';
      const cookieSecure = refreshTokenViaCookie['secure'] ?? true;
      const cookieDomain =
        refreshTokenViaCookie['domain'] ?? authInfo.cookieDomain;
      const cookieName = getRefreshCookieName(refreshTokenViaCookie);
      if (cookieSecure && window.location.protocol !== 'https:') {
        logger.warn(
          "Refresh token cookie is configured with secure=true but the page is not using HTTPS. The cookie will not be set. To fix this, pass refreshTokenViaCookie: { secure: process.env['NODE_ENV'] !== 'development' }",
        );
      }
      const authInfoWithCookie = {
        ...(authInfo as Partial<JWTResponse>),
        cookieSameSite,
        cookieSecure,
        cookieDomain,
      };
      setJwtTokenCookie(cookieName, refreshJwt, authInfoWithCookie);

      // Cache the cookie options that were actually used
      const domainMatches = isCurrentDomainOrParentDomain(cookieDomain);
      cookieOptions = {
        ...cookieOptions,
        refresh: {
          path: authInfoWithCookie.cookiePath,
          domain: domainMatches ? cookieDomain : undefined,
        },
      };
    } else {
      // remove refresh token from cookie if exists
      const refreshCookieName = getRefreshCookieName(refreshTokenViaCookie);
      Cookies.remove(refreshCookieName);
      // persist in local storage
      setLocalStorage(`${storagePrefix}${REFRESH_TOKEN_KEY}`, refreshJwt);
    }
  }

  // persist session token
  if (sessionJwt) {
    if (sessionTokenViaCookie && !isMlDsaToken(sessionJwt)) {
      // clear a session token kept in local storage by an earlier ML-DSA login
      removeLocalStorage(`${storagePrefix}${SESSION_TOKEN_KEY}`);
      // Cookie configs will fallback to default values in both cases
      // 1. sessionTokenViaCookie is a boolean
      // 2. sessionTokenViaCookie is an object without the property
      const cookieSameSite = sessionTokenViaCookie['sameSite'] || 'Strict';
      const cookieSecure = sessionTokenViaCookie['secure'] ?? true;
      const cookieDomain =
        sessionTokenViaCookie['domain'] ?? authInfo.cookieDomain;
      const cookieName = getSessionCookieName(sessionTokenViaCookie);
      if (cookieSecure && window.location.protocol !== 'https:') {
        logger.warn(
          "Session token cookie is configured with secure=true but the page is not using HTTPS. The cookie will not be set. To fix this, pass sessionTokenViaCookie: { secure: process.env['NODE_ENV'] !== 'development' }",
        );
      }
      const authInfoWithCookie = {
        ...(authInfo as Partial<JWTResponse>),
        cookieSameSite,
        cookieSecure,
        cookieDomain,
      };
      setJwtTokenCookie(cookieName, sessionJwt, authInfoWithCookie);

      // Cache the cookie options that were actually used
      const domainMatches = isCurrentDomainOrParentDomain(cookieDomain);
      cookieOptions = {
        ...cookieOptions,
        session: {
          path: authInfoWithCookie.cookiePath,
          domain: domainMatches ? cookieDomain : undefined,
        },
      };
    } else {
      if (sessionTokenViaCookie) {
        // the session cookie is read first, so drop any earlier one
        const cookieDomain =
          sessionTokenViaCookie['domain'] ?? authInfo.cookieDomain;
        Cookies.remove(getSessionCookieName(sessionTokenViaCookie), {
          path: authInfo.cookiePath,
          domain: isCurrentDomainOrParentDomain(cookieDomain)
            ? cookieDomain
            : undefined,
        });
      }
      setLocalStorage(`${storagePrefix}${SESSION_TOKEN_KEY}`, sessionJwt);
    }
  }

  if (authInfo.idToken) {
    setLocalStorage(`${storagePrefix}${ID_TOKEN_KEY}`, authInfo.idToken);
  }

  // persist trusted device token (DTD) in local storage if returned in response body
  // In cookie mode, backend sets DTD as HttpOnly cookie (inaccessible to JS)
  if (trustedDeviceJwt) {
    setLocalStorage(
      `${storagePrefix}${TRUSTED_DEVICE_TOKEN_KEY}`,
      trustedDeviceJwt,
    );
  }

  // persist known device token (DKD) in local storage if returned in response body
  // In cookie mode, backend sets DKD as HttpOnly cookie (inaccessible to JS).
  // Always persisted regardless of whether a DTD is also present - see beforeRequest for why
  // only one of the two is actually sent on outgoing requests.
  if (knownDeviceJwt) {
    setLocalStorage(
      `${storagePrefix}${KNOWN_DEVICE_TOKEN_KEY}`,
      knownDeviceJwt,
    );
  }

  return cookieOptions;
};

/** Return the refresh token from cookie or localStorage */
export function getRefreshToken(
  prefix: string = '',
  refreshTokenViaCookie?: CookieConfig,
) {
  return (
    Cookies.get(getRefreshCookieName(refreshTokenViaCookie)) ||
    getLocalStorage(`${prefix}${REFRESH_TOKEN_KEY}`) ||
    ''
  );
}

/**
 * Return the session token. first try to get from cookie, and fallback to local storage
 * See sessionTokenViaCookie option for more details about session token location
 */
export function getSessionToken(
  prefix: string = '',
  sessionTokenViaCookie?: CookieConfig,
): string {
  return (
    Cookies.get(getSessionCookieName(sessionTokenViaCookie)) ||
    getLocalStorage(`${prefix}${SESSION_TOKEN_KEY}`) ||
    ''
  );
}

export function getIdToken(prefix: string = ''): string {
  return getLocalStorage(`${prefix}${ID_TOKEN_KEY}`) || '';
}

/**
 * Return the trusted device token (DTD) from localStorage.
 */
export function getTrustedDeviceToken(prefix: string = ''): string {
  return getLocalStorage(`${prefix}${TRUSTED_DEVICE_TOKEN_KEY}`) || '';
}

/**
 * Return the known device token (DKD) from localStorage.
 */
export function getKnownDeviceToken(prefix: string = ''): string {
  return getLocalStorage(`${prefix}${KNOWN_DEVICE_TOKEN_KEY}`) || '';
}

/** Return the server-returned refresh cookie name from localStorage, if available */
export function getStoredRefreshCookieName(prefix: string = ''): string | null {
  return getLocalStorage(`${prefix}${REFRESH_COOKIE_NAME_KEY}`);
}

/** Remove auth tokens from localStorage (refresh JWT, session JWT, ID token, server-returned refresh cookie name)
 * and clear the corresponding cookies if configured.
 * Note: DTD (Trusted Device Token) and DKD (Known Device Token) are NOT removed, as both should
 * stay after logging out and outlive these tokens
 */
export function clearTokens(
  prefix: string = '',
  sessionTokenViaCookie?: CookieConfig,
  refreshTokenViaCookie?: CookieConfig,
  cookieOptions?: LastCookieOptions,
) {
  removeLocalStorage(`${prefix}${REFRESH_TOKEN_KEY}`);
  removeLocalStorage(`${prefix}${SESSION_TOKEN_KEY}`);
  removeLocalStorage(`${prefix}${ID_TOKEN_KEY}`);
  removeLocalStorage(`${prefix}${REFRESH_COOKIE_NAME_KEY}`);
  const sessionCookieName = getSessionCookieName(sessionTokenViaCookie);
  Cookies.remove(sessionCookieName, cookieOptions?.session);

  const refreshCookieName = getRefreshCookieName(refreshTokenViaCookie);
  Cookies.remove(refreshCookieName, cookieOptions?.refresh);
}

export const beforeRequest =
  (
    prefix?: string,
    refreshTokenViaCookie?: CookieConfig,
    refreshCookieName?: string,
  ): BeforeRequestHook =>
  (config) => {
    const updatedConfig = Object.assign(config, {
      token: config.token || getRefreshToken(prefix, refreshTokenViaCookie),
    });

    // Inject x-descope-refresh-cookie-name from localStorage when no SDK config override
    if (!refreshCookieName) {
      const storedCookieName = getStoredRefreshCookieName(prefix);
      if (storedCookieName) {
        updatedConfig.headers = {
          ...(updatedConfig.headers || {}),
          'x-descope-refresh-cookie-name': storedCookieName,
        };
      }
    }

    // Always send DTD via header if available in localStorage
    // This ensures DTD is sent in both cookie and localStorage modes
    const dtd = getTrustedDeviceToken(prefix);
    if (dtd) {
      updatedConfig.headers = {
        ...(updatedConfig.headers || {}),
        'x-descope-trusted-device-token': dtd,
      };
    }

    const dkd = getKnownDeviceToken(prefix);
    if (dkd) {
      updatedConfig.headers = {
        ...(updatedConfig.headers || {}),
        'x-descope-known-device-token': dkd,
      };
    }

    return updatedConfig;
  };

/**
 * With refresh token rotation, two refreshes that send the same refresh token revoke the whole token family
 * so a refresh holds a lock shared by all tabs until the new tokens are persisted,
 * and concurrent calls with the same arguments share the refresh already in flight
 */
export const serializeRefresh =
  (lockName: string, getPersistedToken: () => string): SdkFnWrapper<{}> =>
  (fn) => {
    let inFlight: { key: string; promise: ReturnType<typeof fn> } | undefined;

    return (...args) => {
      const key = JSON.stringify(args);
      if (inFlight?.key === key) return inFlight.promise;

      const [token] = args;
      const persistedToken = getPersistedToken();
      const calledAt = Date.now();
      const promise = withLock(lockName, async () => {
        // If the caller sent the persisted token and another tab rotated it while we waited, send the new one
        if (token && token === persistedToken) {
          // the marker only matters when tabs take turns on the lock
          if (
            navigator.locks?.request &&
            getPersistedToken() === persistedToken &&
            ((await getRotatedAt(lockName)) ?? 0) > calledAt
          ) {
            await waitForTokenChange(getPersistedToken, persistedToken);
          }
          const latestToken = getPersistedToken();
          if (latestToken) args[0] = latestToken;
        }
        const res = await fn(...args);
        if (res?.ok && navigator.locks?.request) await markRotated(lockName);
        return res;
      }).finally(() => {
        if (inFlight?.promise === promise) inFlight = undefined;
      });

      inFlight = { key, promise };
      return promise;
    };
  };
