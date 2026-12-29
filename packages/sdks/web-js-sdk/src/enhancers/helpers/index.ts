import { UserResponse } from '@descope/core-js-sdk';
import {
  CoreSdkConfig,
  CustomStorage,
  WebJWTResponse,
  WebSigninResponse,
} from '../../types';
import { jwtDecode, JwtPayload } from 'jwt-decode';
import { IS_BROWSER } from '../../constants';

// Routes where a failed response indicates an invalid/expired session
// Other routes (like OTP verify) may fail for invalid input, not session expiration
const SESSION_VALIDATION_ROUTES = [
  '/v1/auth/refresh',
  '/v1/auth/try-refresh',
  '/v1/auth/me',
  '/v1/auth/me/tenants',
  '/v1/auth/me/history',
];

// this is a singleton
// but in order to keep the code clean
// it was implemented in this way
let customStorage: CustomStorage | undefined;

const getExpirationFromToken = (token: string) => {
  try {
    const claims = jwtDecode<JwtPayload>(token);
    return claims.exp;
  } catch (e) {
    return null;
  }
};

const oidcRefreshTokenExpiration = (response: WebSigninResponse) => {
  const { refresh_expire_in, refresh_token } = response;
  if (refresh_expire_in) {
    return Math.floor(Date.now() / 1000) + refresh_expire_in;
  }
  return getExpirationFromToken(refresh_token);
};

const oidcAccessTokenExpiration = (response: WebSigninResponse) => {
  // oidc-client-ts may return the expiration time in
  // - the expires_at (timestamp in seconds)
  // - the expires_in (ttl in seconds)
  // - we also fallback to the token itself
  const { expires_in, expires_at, access_token } = response;
  if (expires_at) {
    return expires_at;
  }
  if (expires_in) {
    // get expiration time from the expires_in in seconds
    return Math.floor(Date.now() / 1000) + expires_in;
  }
  if (access_token) {
    // get expiration time from the token itself
    return getExpirationFromToken(access_token);
  }
  return undefined;
};

const normalizeWebJWTResponseToJWTResponse = (
  response: WebSigninResponse,
): WebJWTResponse => {
  const { access_token, id_token, refresh_token, refresh_expire_in, ...rest } =
    response;
  return {
    sessionJwt: response.sessionJwt || access_token,
    idToken: id_token,
    refreshJwt: response.refreshJwt || refresh_token,
    sessionExpiration:
      response.sessionExpiration || oidcAccessTokenExpiration(response),
    cookieExpiration:
      response.cookieExpiration ||
      (oidcRefreshTokenExpiration(response) as number),
    ...rest,
  };
};

/**
 * Add hooks to an existing core-sdk config
 */
export const addHooks = <Config extends CoreSdkConfig>(
  config: Config,
  hooks: Config['hooks'],
): Config => {
  ['beforeRequest', 'afterRequest'].reduce(
    (acc, key) => {
      acc[key] = []
        .concat(config.hooks?.[key] || [])
        .concat(hooks?.[key] || []);

      return acc;
    },
    (config.hooks ??= {}),
  );

  return config;
};

export { compose } from './compose';

/**
 * Extract auth info (JWT response) from fetch response
 * We assume that the auth info is under a "authInfo" attribute (flow response)
 * Or the body itself (other auth methods response)
 */
export const getAuthInfoFromResponse = async (
  res: Response,
): Promise<Partial<WebJWTResponse>> => {
  if (!res?.ok) return {};
  const body = await res?.clone().json();
  const authInfo = body?.authInfo || body || ({} as Partial<WebJWTResponse>);
  return normalizeWebJWTResponseToJWTResponse(authInfo);
};

export const getUserAndLastAuthFromResponse = async (
  res: Response,
): Promise<{ userInfo: UserResponse | undefined; lastAuth: any }> => {
  if (!res?.ok) {
    return { userInfo: undefined, lastAuth: undefined };
  }
  const body = await res?.clone().json();
  const authInfo: Partial<WebJWTResponse> =
    normalizeWebJWTResponseToJWTResponse(
      body?.authInfo || body || ({} as Partial<WebJWTResponse>),
    );
  const userInfo =
    authInfo?.user ||
    (authInfo?.hasOwnProperty('userId')
      ? (authInfo as UserResponse)
      : undefined);
  return {
    userInfo,
    lastAuth: body.lastAuth,
  };
};

/**
 * Extract user from fetch response
 * User my exist under "user" attribute (auth methods response)
 * Or the body itself (when calling "me")
 */
export const getUserFromResponse = async (
  res: Response,
): Promise<UserResponse> | undefined => {
  const authInfo = await getAuthInfoFromResponse(res);

  return (
    authInfo?.user ||
    (authInfo?.hasOwnProperty('userId')
      ? (authInfo as UserResponse)
      : undefined)
  );
};

// Detect if running in a native flow (e.g., mobile app with Descope bridge in a webview)
export const isDescopeBridge = () => IS_BROWSER && !!window['descopeBridge'];

export const isOidcRefreshToken = (token?: string): boolean => {
  try {
    return (
      jwtDecode<{ token_type?: string }>(token).token_type === 'refresh_token'
    );
  } catch (e) {
    return false;
  }
};

/**
 * Check if a failed response indicates an invalid/expired session
 * Only specific routes should trigger logout/clear tokens behavior on failure
 * Other routes (like OTP verify) may fail for invalid input
 */
export const isInvalidSessionResponse = (
  req: { path?: string },
  res: Response | undefined,
): boolean => {
  const is4xx = res?.status >= 400 && res?.status < 500;
  if (!is4xx) return false;
  const path = req?.path || '';
  return SESSION_VALIDATION_ROUTES.includes(path);
};

export const isLocalStorage =
  typeof customStorage !== 'undefined' ||
  (IS_BROWSER && typeof window.localStorage !== 'undefined');

export const setLocalStorage = (key: string, value: string) =>
  (customStorage || (IS_BROWSER && window.localStorage))?.setItem?.(key, value);
export const getLocalStorage = (key: string) =>
  (customStorage || (IS_BROWSER && window.localStorage))?.getItem?.(key);
export const removeLocalStorage = (key: string) =>
  (customStorage || (IS_BROWSER && window.localStorage))?.removeItem?.(key);
export const getLocalStorageLength = (): number =>
  (customStorage as any)?.length ??
  (IS_BROWSER && window.localStorage?.length) ??
  0;
export const getLocalStorageKey = (index: number): string | null =>
  (customStorage as any)?.key?.(index) ??
  (IS_BROWSER && window.localStorage?.key?.(index)) ??
  null;

export const setCustomStorage = (storage: CustomStorage) => {
  customStorage = storage;
};

// Internal indicator keys (DSLI, DSLI_DISABLED) are non-PII booleans that must
// live in real localStorage regardless of customStorage, so the try-refresh
// optimization stays correct when the app routes token storage elsewhere
// (sessionStorage, consent-gated bags, etc).
export const isInternalStorageAvailable = (): boolean =>
  IS_BROWSER && typeof window.localStorage !== 'undefined';

export const getInternalStorage = (key: string) =>
  (IS_BROWSER && window.localStorage?.getItem?.(key)) || null;
export const setInternalStorage = (key: string, value: string) => {
  try {
    if (IS_BROWSER) window.localStorage?.setItem?.(key, value);
  } catch {
    /* blocked / quota-exceeded storage — indicator is best-effort */
  }
};
export const removeInternalStorage = (key: string) => {
  try {
    if (IS_BROWSER) window.localStorage?.removeItem?.(key);
  } catch {
    /* blocked storage — nothing to clear */
  }
};
