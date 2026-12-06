import createCoreSdk, {
  LogoutOptions,
  LogoutResponse,
  SdkResponse,
} from '@descope/core-js-sdk';
import createWebAuthn from './webauthn';
import createFedCM from './fedcm';
import withFlow from './flow';
import {
  getSessionToken,
  getRefreshToken,
} from '../enhancers/withPersistTokens/helpers';
import { hasLoginIndicator } from '../enhancers/withLoggedInIndicator/helpers';
import { LOGGED_IN_INDICATOR_DISABLED_KEY } from '../enhancers/withLoggedInIndicator/constants';
import createOidc from './oidc';
import { CoreSdk, WebSdkConfig } from '../types';
import {
  IS_BROWSER,
  OIDC_LOGOUT_ERROR_CODE,
  OIDC_REFRESH_ERROR_CODE,
  REFRESH_DISABLED,
} from '../constants';
import logger from '../enhancers/helpers/logger';
import {
  getInternalStorage,
  isDescopeBridge,
  isInternalStorageAvailable,
} from '../enhancers/helpers';

// How long a refresh waits for another tab's refresh before it goes ahead without the lock
const REFRESH_LOCK_TIMEOUT_MS = 10000;

// With refresh token rotation, two refreshes that send the same refresh token revoke the whole token family
// so we hold a lock (shared by all tabs of the origin) while refreshing, until the new tokens are persisted
// When Web Locks are unavailable, or waiting takes too long, we refresh without the lock
const withRefreshLock = async <T>(
  name: string,
  fn: () => Promise<T>,
): Promise<T> => {
  if (!IS_BROWSER || !navigator.locks?.request) return fn();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REFRESH_LOCK_TIMEOUT_MS);
  let acquired = false;
  try {
    return await navigator.locks.request(
      name,
      { signal: controller.signal },
      () => {
        acquired = true;
        clearTimeout(timer);
        return fn();
      },
    );
  } catch (error) {
    if (acquired) throw error;
    logger.debug(
      'Could not acquire refresh lock, refreshing without it',
      error,
    );
    return fn();
  } finally {
    clearTimeout(timer);
  }
};

const createSdk = (config: WebSdkConfig) => {
  const coreSdk = createCoreSdk(config);

  const oidc = createOidc(coreSdk, config.projectId, config.oidcConfig);

  const refreshLockName = `descope-refresh-${config.projectId}`;
  let inFlightRefresh: ReturnType<CoreSdk['refresh']> | undefined;

  const doRefresh = async (
    token?: string,
    tryRefresh?: boolean,
  ): ReturnType<CoreSdk['refresh']> => {
    if (config.oidcConfig) {
      try {
        await oidc.refreshToken(token);
        return Promise.resolve({ ok: true });
      } catch (error) {
        return Promise.resolve({
          ok: false,
          error: {
            errorCode: OIDC_REFRESH_ERROR_CODE,
            errorDescription: error.toString(),
          },
        });
      }
    }

    // Skip the up-front /try-refresh round-trip when localStorage has no sign
    // of a prior authenticated session. `withLoggedInIndicator` writes DSLI
    // on every successful auth and clears it on logout / invalid session.
    // The indicator is read from real localStorage (not customStorage) so the
    // decision holds when the app routes token storage elsewhere; if real
    // localStorage is unavailable we can't trust the signal, so we skip the
    // optimization and fall through to the normal try-refresh.
    // DSLI_DISABLED overrides the skip — escape hatch for apps that hit the
    // storeLastAuthenticatedUser=false edge case after upgrading.
    // OIDC mode is handled above and bypasses this optimization, since OIDC
    // sessions live under a separate `oidc-client-ts` key and `oidc.refreshToken`
    // performs its own no-session short-circuit.
    if (
      tryRefresh &&
      isInternalStorageAvailable() &&
      !hasLoginIndicator() &&
      !getInternalStorage(LOGGED_IN_INDICATOR_DISABLED_KEY)
    ) {
      return Promise.resolve({ ok: true });
    }
    // Descope use this query param to monitor if refresh is made
    // When the user is already logged in in the past or not (We want to optimize that in the future)
    const currentSessionToken = getSessionToken();
    const currentRefreshToken = getRefreshToken();

    let externalToken = '';
    if (config.getExternalToken) {
      try {
        externalToken = await config.getExternalToken?.();
      } catch (error) {
        logger.debug('Error getting external token while refreshing', error);
        // continue without external token
      }
    }

    return coreSdk.refresh(
      token,
      {
        dcs: currentSessionToken ? 't' : 'f',
        dcr: currentRefreshToken ? 't' : 'f',
      },
      externalToken,
      tryRefresh,
    );
  };

  return {
    ...coreSdk,
    refresh: (
      token?: string,
      tryRefresh?: boolean,
    ): ReturnType<CoreSdk['refresh']> => {
      if (isDescopeBridge()) {
        logger.debug(`Refresh called in native flow: ${new Error().stack}`);
        return Promise.resolve({
          ok: false,
          error: {
            errorCode: REFRESH_DISABLED,
            errorDescription:
              'Refresh is not supported in native flows via the web SDK',
          },
        });
      }

      // Concurrent calls in this tab share the refresh already in flight
      if (!inFlightRefresh) {
        const persistedToken = getRefreshToken();
        inFlightRefresh = withRefreshLock(refreshLockName, () => {
          // If the caller sent the persisted token and another tab rotated it while we waited, send the new one
          const latestToken = getRefreshToken();
          return doRefresh(
            token && token === persistedToken && latestToken
              ? latestToken
              : token,
            tryRefresh,
          );
        }).finally(() => {
          inFlightRefresh = undefined;
        });
      }
      return inFlightRefresh;
    },
    // Call the logout function according to the oidcConfig
    // And return the response in the same format
    logout: async (
      token?: string,
      options?: LogoutOptions,
    ): Promise<SdkResponse<LogoutResponse>> => {
      if (config.oidcConfig) {
        // logout is made with id_token_hint
        try {
          await oidc.logout({ id_token_hint: token });
          return Promise.resolve({ ok: true });
        } catch (error) {
          return Promise.resolve({
            ok: false,
            error: {
              errorCode: OIDC_LOGOUT_ERROR_CODE,
              errorDescription: error.toString(),
            },
          });
        }
      }
      return coreSdk.logout(token, options);
    },
    flow: withFlow(coreSdk),
    webauthn: createWebAuthn(coreSdk),
    fedcm: createFedCM(coreSdk, config.projectId),
    oidc,
  };
};

export default createSdk;

export type CreateWebSdk = typeof createSdk;
export type WebSdk = ReturnType<CreateWebSdk>;
