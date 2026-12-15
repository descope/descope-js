import {
  ASSETS_FOLDER,
  BASE_CONTENT_URL,
  DESCOPE_ATTRIBUTE_PREFIX,
  URL_CODE_PARAM_NAME,
  URL_ERR_PARAM_NAME,
  URL_RUN_IDS_PARAM_NAME,
  URL_TOKEN_PARAM_NAME,
  URL_REDIRECT_AUTH_CHALLENGE_PARAM_NAME,
  URL_REDIRECT_AUTH_CALLBACK_PARAM_NAME,
  URL_REDIRECT_AUTH_BACKUP_CALLBACK_PARAM_NAME,
  URL_REDIRECT_AUTH_INITIATOR_PARAM_NAME,
  OIDC_IDP_STATE_ID_PARAM_NAME,
  SAML_IDP_STATE_ID_PARAM_NAME,
  WSFED_IDP_STATE_ID_PARAM_NAME,
  SAML_IDP_USERNAME_PARAM_NAME,
  SSO_APP_ID_PARAM_NAME,
  CUSTOM_APP_ID_PARAM_NAME,
  OIDC_LOGIN_HINT_PARAM_NAME,
  DESCOPE_IDP_INITIATED_PARAM_NAME,
  OVERRIDE_CONTENT_URL,
  OIDC_PROMPT_PARAM_NAME,
  OIDC_RESOURCE_PARAM_NAME,
  OIDC_ERROR_REDIRECT_URI_PARAM_NAME,
  THIRD_PARTY_APP_ID_PARAM_NAME,
  THIRD_PARTY_APP_STATE_ID_PARAM_NAME,
  APPLICATION_SCOPES_PARAM_NAME,
  SDK_SCRIPT_RESULTS_KEY,
  URL_REDIRECT_MODE_PARAM_NAME,
  URL_POPUP_OPENER_ORIGIN_PARAM_NAME,
} from '../constants';
import { EXCLUDED_STATE_KEYS } from '../constants/customScreens';
import { isHiddenByCondition } from './realtime-conditions/applier';
import {
  AutoFocusOptions,
  ClientScript,
  ComponentsConfig,
  CustomScreenData,
  CustomScreenState,
  Direction,
  ScreenState,
  SSOQueryParams,
  StepState,
} from '../types';
import {
  adoptRunSsoContext,
  dropStaleSsoQueryParams,
  hasAnySsoQueryParam,
  restoreSsoQueryParams,
  storeSsoQueryParams,
  markScopeFirstInit,
  sweepExpiredRunEntries,
} from './oidcSession';

const MD_COMPONENTS = ['descope-enriched-text'];

/**
 * Wraps an async function with retry logic
 * @param fn - The async function to wrap
 * @param timeoutMs - Time to wait between retries in milliseconds
 * @param maxRetries - Maximum number of retry attempts
 * @returns A new function with retry logic
 */
export function withRetry<TArgs extends any[], TReturn>(
  fn: (...args: TArgs) => Promise<TReturn>,
  timeoutMs: number,
  maxRetries: number,
): (...args: TArgs) => Promise<TReturn> {
  return async (...args: TArgs): Promise<TReturn> => {
    let lastError: any;
    const totalAttempts = maxRetries + 1; // initial attempt + retries

    // eslint-disable-next-line no-plusplus
    for (let attempt = 0; attempt < totalAttempts; attempt++) {
      try {
        // eslint-disable-next-line no-await-in-loop
        return await fn(...args);
      } catch (error) {
        lastError = error;

        // Don't wait after the last attempt
        if (attempt < maxRetries) {
          // eslint-disable-next-line no-await-in-loop
          await new Promise((resolve) => {
            setTimeout(resolve, timeoutMs * 2 ** (attempt + 1));
          });
        }
      }
    }

    // All attempts failed, throw the last error
    throw lastError;
  };
}

function getUrlParam(paramName: string) {
  const urlParams = new URLSearchParams(window.location.search);

  return urlParams.get(paramName);
}

function getFlowUrlParam() {
  return getUrlParam(URL_RUN_IDS_PARAM_NAME);
}

function setFlowUrlParam(id: string) {
  if (window.history.pushState && id !== getFlowUrlParam()) {
    const newUrl = new URL(window.location.href);
    const search = new URLSearchParams(newUrl.search);
    search.set(URL_RUN_IDS_PARAM_NAME, id);
    newUrl.search = search.toString();
    window.history.pushState({}, '', newUrl.toString());
  }
}

function resetUrlParam(paramName: string) {
  if (window.history.replaceState && getUrlParam(paramName)) {
    const newUrl = new URL(window.location.href);
    const search = new URLSearchParams(newUrl.search);
    search.delete(paramName);
    newUrl.search = search.toString();
    window.history.replaceState({}, '', newUrl.toString());
  }
}

const getFlowIdFromExecId = (executionId: string) => {
  const regex = /(.*)\|#\|.*/;
  return regex.exec(executionId)?.[1] || '';
};

// the run id part, after the flow id
export const getIdFromExecId = (executionId: string) => {
  const regex = /.*\|#\|(.*)/;
  return regex.exec(executionId)?.[1] || '';
};

export async function fetchContent<T extends 'text' | 'json'>(
  url: string,
  returnType: T,
): Promise<{
  body: T extends 'json' ? Record<string, any> : string;
  headers: Record<string, string>;
}> {
  const res = await fetch(url, { cache: 'default' });
  if (!res.ok) {
    throw Error(`Error fetching URL ${url} [${res.status}]`);
  }

  return {
    body: await res[returnType || 'text'](),
    headers: Object.fromEntries(res.headers.entries()),
  };
}

const pathJoin = (...paths: string[]) => paths.join('/').replace(/\/+/g, '/'); // preventing duplicate separators

export function getContentUrl({
  projectId,
  filename,
  assetsFolder = ASSETS_FOLDER,
  baseUrl,
}: {
  projectId: string;
  filename: string;
  assetsFolder?: string;
  baseUrl?: string;
}) {
  const url = new URL(OVERRIDE_CONTENT_URL || baseUrl || BASE_CONTENT_URL);
  url.pathname = pathJoin(url.pathname, projectId, assetsFolder, filename);

  return url.toString();
}

export function getAnimationDirection(
  currentIdxStr: string,
  prevIdxStr: string,
) {
  if (!prevIdxStr) return undefined;

  const currentIdx = +currentIdxStr;
  const prevIdx = +prevIdxStr;

  if (Number.isNaN(currentIdx) || Number.isNaN(prevIdx)) return undefined;
  if (currentIdx > prevIdx) return Direction.forward;
  if (currentIdx < prevIdx) return Direction.backward;
  return undefined;
}

export const getRunIdsFromUrl = (flowId: string) => {
  let [executionId = '', stepId = ''] = (getFlowUrlParam() || '').split('_');
  const executionFlowId = getFlowIdFromExecId(executionId);

  // if the flow id does not match, this execution id is not for this flow
  if (!flowId || (executionFlowId && executionFlowId !== flowId)) {
    executionId = '';
    stepId = '';
  }

  return { executionId, stepId, executionFlowId };
};

export const setRunIdsOnUrl = (executionId: string, stepId: string) => {
  setFlowUrlParam([executionId, stepId].join('_'));
};

export function isChromium() {
  return (
    /Chrome/.test(navigator.userAgent) && /Google Inc/.test(navigator.vendor)
  );
}

// Detect Safari running on iPhone specifically.
function isIphoneSafari() {
  const ua = navigator.userAgent || '';
  const isIphone = /\b(iPhone)\b/.test(ua);
  // Safari UA contains 'Safari' and usually 'Version/X', exclude other iOS browsers
  const isSafari =
    /Safari/.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS|Chrome|Chromium/.test(ua);

  return isIphone && isSafari;
}

export function clearRunIdsFromUrl() {
  resetUrlParam(URL_RUN_IDS_PARAM_NAME);
}

export function getTokenFromUrl() {
  return getUrlParam(URL_TOKEN_PARAM_NAME) || undefined;
}

export function clearTokenFromUrl() {
  resetUrlParam(URL_TOKEN_PARAM_NAME);
}

export function getCodeFromUrl() {
  return getUrlParam(URL_CODE_PARAM_NAME) || undefined;
}

export function getIsPopupFromUrl() {
  return getUrlParam(URL_REDIRECT_MODE_PARAM_NAME) === 'popup';
}

export function getExchangeErrorFromUrl() {
  return getUrlParam(URL_ERR_PARAM_NAME) || undefined;
}

function toOrigin(value?: string) {
  try {
    const { origin } = new URL(value);
    return origin === 'null' ? undefined : origin;
  } catch {
    return undefined;
  }
}

// the opener origin Descope attests for this popup, written only on the redirect it builds for a flow popup.
// more than one value means the URL was tampered with, so none of them is used
function getPopupOpenerOriginFromUrl() {
  const values = new URLSearchParams(window.location.search).getAll(
    URL_POPUP_OPENER_ORIGIN_PARAM_NAME,
  );
  return values.length === 1 ? values[0] : undefined;
}

// window.name is set by whoever opened this popup, so its origin is only a claim. We post to it only
// when it is this page's origin, or when it equals the origin Descope attested on the redirect: the
// backend writes that only after checking the flow request's Origin against the project's approved
// domains, so an opener that names its own origin gets nothing unless that origin is approved.
export function getTrustedPopupOpenerOrigin(openerOrigin: string) {
  const origin = toOrigin(openerOrigin);
  if (!origin) return undefined;
  if (origin === window.location.origin) return origin;
  return toOrigin(getPopupOpenerOriginFromUrl()) === origin
    ? origin
    : undefined;
}

export function clearCodeFromUrl() {
  resetUrlParam(URL_CODE_PARAM_NAME);
}

export function clearIsPopupFromUrl() {
  resetUrlParam(URL_REDIRECT_MODE_PARAM_NAME);
}

export function clearExchangeErrorFromUrl() {
  resetUrlParam(URL_ERR_PARAM_NAME);
}

export function getRedirectAuthFromUrl() {
  const redirectAuthCodeChallenge = getUrlParam(
    URL_REDIRECT_AUTH_CHALLENGE_PARAM_NAME,
  );
  const redirectAuthCallbackUrl = getUrlParam(
    URL_REDIRECT_AUTH_CALLBACK_PARAM_NAME,
  );
  const redirectAuthBackupCallbackUri = getUrlParam(
    URL_REDIRECT_AUTH_BACKUP_CALLBACK_PARAM_NAME,
  );
  const redirectAuthInitiator = getUrlParam(
    URL_REDIRECT_AUTH_INITIATOR_PARAM_NAME,
  );
  return {
    redirectAuthCodeChallenge,
    redirectAuthCallbackUrl,
    redirectAuthBackupCallbackUri,
    redirectAuthInitiator,
  };
}

export function getOIDCIDPParamFromUrl() {
  return getUrlParam(OIDC_IDP_STATE_ID_PARAM_NAME);
}

export function clearOIDCIDPParamFromUrl() {
  resetUrlParam(OIDC_IDP_STATE_ID_PARAM_NAME);
}

export function getSAMLIDPParamFromUrl() {
  return getUrlParam(SAML_IDP_STATE_ID_PARAM_NAME);
}

export function clearSAMLIDPParamFromUrl() {
  resetUrlParam(SAML_IDP_STATE_ID_PARAM_NAME);
}

export function getWSFedIDPParamFromUrl() {
  return getUrlParam(WSFED_IDP_STATE_ID_PARAM_NAME);
}

export function clearWSFedIDPParamFromUrl() {
  resetUrlParam(WSFED_IDP_STATE_ID_PARAM_NAME);
}

export function getSAMLIDPUsernameParamFromUrl() {
  return getUrlParam(SAML_IDP_USERNAME_PARAM_NAME);
}

export function clearSAMLIDPUsernameParamFromUrl() {
  resetUrlParam(SAML_IDP_USERNAME_PARAM_NAME);
}

export function getDescopeIDPInitiatedParamFromUrl() {
  return getUrlParam(DESCOPE_IDP_INITIATED_PARAM_NAME);
}

export function clearDescopeIDPInitiatedParamFromUrl() {
  resetUrlParam(DESCOPE_IDP_INITIATED_PARAM_NAME);
}

export function getSSOAppIdParamFromUrl() {
  return getUrlParam(SSO_APP_ID_PARAM_NAME);
}

export function getCustomAppIdParamFromUrl() {
  return getUrlParam(CUSTOM_APP_ID_PARAM_NAME);
}

export function getThirdPartyAppIdParamFromUrl() {
  return getUrlParam(THIRD_PARTY_APP_ID_PARAM_NAME);
}

export function clearSSOAppIdParamFromUrl() {
  resetUrlParam(SSO_APP_ID_PARAM_NAME);
}

export function clearCustomAppIdParamFromUrl() {
  resetUrlParam(CUSTOM_APP_ID_PARAM_NAME);
}

export function clearThirdPartyAppIdParamFromUrl() {
  resetUrlParam(THIRD_PARTY_APP_ID_PARAM_NAME);
}

export function getThirdPartyAppStateIdParamFromUrl() {
  return getUrlParam(THIRD_PARTY_APP_STATE_ID_PARAM_NAME);
}

export function clearThirdPartyAppStateIdParamFromUrl() {
  resetUrlParam(THIRD_PARTY_APP_STATE_ID_PARAM_NAME);
}

export function getApplicationScopesParamFromUrl() {
  return getUrlParam(APPLICATION_SCOPES_PARAM_NAME);
}

export function clearApplicationScopesParamFromUrl() {
  resetUrlParam(APPLICATION_SCOPES_PARAM_NAME);
}

export function getOIDCLoginHintParamFromUrl() {
  return getUrlParam(OIDC_LOGIN_HINT_PARAM_NAME);
}

export function clearOIDCLoginHintParamFromUrl() {
  resetUrlParam(OIDC_LOGIN_HINT_PARAM_NAME);
}

export function getOIDCPromptParamFromUrl() {
  return getUrlParam(OIDC_PROMPT_PARAM_NAME);
}

export function clearOIDCPromptParamFromUrl() {
  resetUrlParam(OIDC_PROMPT_PARAM_NAME);
}

export function getOIDCErrorRedirectUriParamFromUrl() {
  return getUrlParam(OIDC_ERROR_REDIRECT_URI_PARAM_NAME);
}

export function clearOIDCErrorRedirectUriParamFromUrl() {
  resetUrlParam(OIDC_ERROR_REDIRECT_URI_PARAM_NAME);
}

export function getOIDCResourceParamFromUrl() {
  return getUrlParam(OIDC_RESOURCE_PARAM_NAME);
}

export function clearOIDCResourceParamFromUrl() {
  resetUrlParam(OIDC_RESOURCE_PARAM_NAME);
}

export const camelCase = (s: string) =>
  s.replace(/-./g, (x) => x[1].toUpperCase());

export const createIsChanged =
  <T extends Record<string, any>>(state: T, prevState: T) =>
  (attrName: keyof T) =>
    state[attrName] !== prevState[attrName];

export const getElementDescopeAttributes = (ele: HTMLElement) =>
  Array.from(ele?.attributes || []).reduce((acc, attr) => {
    const descopeAttrName = new RegExp(
      `^${DESCOPE_ATTRIBUTE_PREFIX}(\\S+)$`,
    ).exec(attr.name)?.[1];

    return !descopeAttrName
      ? acc
      : Object.assign(acc, { [descopeAttrName]: attr.value });
  }, {});

export const getFlowConfig = (config: Record<string, any>, flowId: string) =>
  config?.flows?.[flowId] || {};

export const handleUrlParams = (
  flowId: string,
  projectId: string,
  logger: { debug: (...data: any[]) => void },
) => {
  const { executionId, stepId, executionFlowId } = getRunIdsFromUrl(flowId);

  // if the flow id does not match, we do not want to read & remove any query params
  // because it's probably belongs to another flow
  if (executionFlowId && flowId !== executionFlowId) {
    logger.debug(
      'Flow id does not match the execution flow id, skipping url params handling',
    );
    return { ssoQueryParams: {} };
  }

  if (executionId || stepId) {
    clearRunIdsFromUrl();
  }

  const token = getTokenFromUrl();
  if (token) {
    clearTokenFromUrl();
  }

  const code = getCodeFromUrl();
  if (code) {
    clearCodeFromUrl();
  }

  // this is used for oauth when we want to open the provider login page in a new tab
  const isPopup = getIsPopupFromUrl();
  if (isPopup) {
    clearIsPopupFromUrl();
  }

  const exchangeError = getExchangeErrorFromUrl();
  if (exchangeError) {
    clearExchangeErrorFromUrl();
  }

  // these query params are retained to allow the flow to be refreshed
  // without losing the redirect auth state
  const {
    redirectAuthCodeChallenge,
    redirectAuthCallbackUrl,
    redirectAuthBackupCallbackUri,
    redirectAuthInitiator,
  } = getRedirectAuthFromUrl();

  const oidcIdpStateId = getOIDCIDPParamFromUrl();
  if (oidcIdpStateId) {
    clearOIDCIDPParamFromUrl();
  }

  const samlIdpStateId = getSAMLIDPParamFromUrl();
  if (samlIdpStateId) {
    clearSAMLIDPParamFromUrl();
  }

  const wsfedIdpStateId = getWSFedIDPParamFromUrl();
  if (wsfedIdpStateId) {
    clearWSFedIDPParamFromUrl();
  }

  const samlIdpUsername = getSAMLIDPUsernameParamFromUrl();
  if (samlIdpStateId) {
    clearSAMLIDPUsernameParamFromUrl();
  }

  const descopeIdpInitiated = getDescopeIDPInitiatedParamFromUrl();
  if (descopeIdpInitiated) {
    clearDescopeIDPInitiatedParamFromUrl();
  }

  const ssoAppId = getSSOAppIdParamFromUrl();
  if (ssoAppId) {
    clearSSOAppIdParamFromUrl();
  }

  const customAppId = getCustomAppIdParamFromUrl();
  if (customAppId) {
    clearCustomAppIdParamFromUrl();
  }

  const thirdPartyAppId = getThirdPartyAppIdParamFromUrl();
  if (thirdPartyAppId) {
    clearThirdPartyAppIdParamFromUrl();
  }

  const thirdPartyAppStateId = getThirdPartyAppStateIdParamFromUrl();
  if (thirdPartyAppStateId) {
    clearThirdPartyAppStateIdParamFromUrl();
  }

  const applicationScopes = getApplicationScopesParamFromUrl();
  if (applicationScopes) {
    clearApplicationScopesParamFromUrl();
  }

  const oidcLoginHint = getOIDCLoginHintParamFromUrl();
  if (oidcLoginHint) {
    clearOIDCLoginHintParamFromUrl();
  }

  const oidcPrompt = getOIDCPromptParamFromUrl();
  if (oidcPrompt) {
    clearOIDCPromptParamFromUrl();
  }

  const oidcErrorRedirectUri = getOIDCErrorRedirectUriParamFromUrl();
  if (oidcErrorRedirectUri) {
    clearOIDCErrorRedirectUriParamFromUrl();
  }

  const oidcResource = getOIDCResourceParamFromUrl();
  if (oidcResource) {
    clearOIDCResourceParamFromUrl();
  }

  const idpInitiatedVal = descopeIdpInitiated === 'true';

  const ssoQueryParams = {
    oidcIdpStateId,
    samlIdpStateId,
    wsfedIdpStateId,
    samlIdpUsername,
    descopeIdpInitiated: idpInitiatedVal,
    ssoAppId,
    customAppId,
    oidcLoginHint,
    oidcPrompt,
    oidcErrorRedirectUri,
    oidcResource,
    thirdPartyAppId,
    thirdPartyAppStateId,
    applicationScopes,
  };

  // The params above have just been stripped from the URL, so a refresh would
  // lose the OIDC context and the user would never be redirected back to the
  // app that sent them here. Keep a tab-scoped copy and hand it back, but only
  // on a genuine reload. See oidcSession.ts for why that guard is the whole
  // security argument.
  // `executionFlowId` means a flow is already in progress, which is not the
  // empty-URL refresh this is for. It is read above, before the run ids are
  // cleared from the URL, which is why this has to live here and not at the
  // call site.
  // Taken on EVERY init, including the one that stores, so that a first load
  // carrying the params cannot leave a credit behind for a later remount.
  const firstInitForScope = markScopeFirstInit(projectId, flowId);

  let effectiveSsoQueryParams: Partial<SSOQueryParams> = ssoQueryParams;
  // a page opened from this flow's magic link or OAuth return continues a run
  // and has no OIDC params of its own. Its run may have been started with them
  // in another tab, so copy that context here for a later refresh of this page.
  // Not used for this load, which behaves exactly as before.
  let adoptedSsoQueryParams: Partial<SSOQueryParams> | null = null;
  // every flow load, so run entries of logins that never finished do not wait
  // for the next OIDC login to be removed
  sweepExpiredRunEntries();
  if (hasAnySsoQueryParam(ssoQueryParams)) {
    storeSsoQueryParams(ssoQueryParams, projectId, flowId);
  } else if (executionId) {
    adoptedSsoQueryParams = adoptRunSsoContext(
      getIdFromExecId(executionId),
      projectId,
      flowId,
    );
  } else if (!executionFlowId) {
    const restored = firstInitForScope
      ? restoreSsoQueryParams(projectId, flowId)
      : null;
    if (restored) {
      logger.debug('Restored SSO query params after a page reload');
      effectiveSsoQueryParams = restored;
    } else {
      // not a reload of this page, so anything stored for it is abandoned
      dropStaleSsoQueryParams(projectId, flowId);
    }
  }

  return {
    executionId,
    stepId,
    token,
    code,
    isPopup,
    exchangeError,
    redirectAuthCodeChallenge,
    redirectAuthCallbackUrl,
    redirectAuthBackupCallbackUri,
    redirectAuthInitiator,
    ssoQueryParams: effectiveSsoQueryParams,
    adoptedSsoQueryParams,
  };
};

export const loadFont = (url: string) => {
  if (!url) return;

  const font = document.createElement('link');
  font.href = url;
  font.rel = 'stylesheet';
  document.head.appendChild(font);
};

const compareArrays = (array1: any[], array2: any[]) =>
  array1.length === array2.length &&
  array1.every((value: any, index: number) => value === array2[index]);

export const withMemCache = <I extends any[], O>(fn: (...args: I) => O) => {
  let prevArgs: any[];
  let cache: any;
  return Object.assign(
    (...args: I) => {
      if (prevArgs && compareArrays(prevArgs, args)) return cache as O;

      prevArgs = args;
      cache = fn(...args);

      return cache as O;
    },
    {
      reset: () => {
        prevArgs = undefined;
        cache = undefined;
      },
    },
  );
};

export const FOCUSABLE_INPUTS_SELECTOR =
  '*[name]:not([auto-focus="false"]):not([aria-hidden="true"])';

export const handleAutoFocus = (
  ele: HTMLElement,
  autoFocus: AutoFocusOptions,
  isFirstScreen: boolean,
) => {
  if (
    autoFocus === true ||
    (autoFocus === 'skipFirstScreen' && !isFirstScreen)
  ) {
    // Focus the first visible input. A condition can hide the container
    // holding the first match, and the selector cannot see that, so skip
    // those here rather than focusing something the user cannot see. In a
    // real browser focusing a display:none element silently does nothing,
    // which left the screen with no focus at all.
    const firstVisibleInput = Array.from(
      ele.querySelectorAll<HTMLInputElement>(FOCUSABLE_INPUTS_SELECTOR),
    ).find((input) => !isHiddenByCondition(input, ele));
    setTimeout(() => {
      firstVisibleInput?.focus();
    });
  }
};

export const handleReportValidityOnBlur = (
  rootEle: HTMLElement,
  // Best-effort callback invoked with the input that failed validation on
  // blur, so callers can track client-side validation errors. Never throws
  // into the blur handler.
  onInvalid?: (input: HTMLInputElement) => void,
) => {
  rootEle.querySelectorAll('*[name]').forEach((ele: HTMLInputElement) => {
    ele.addEventListener('blur', () => {
      // Checked here and not when the listener is attached: a real-time rule
      // can hide the field later, and hiding a focused field is exactly what
      // fires this blur. Reporting then puts an error on something the user
      // cannot see.
      if (isHiddenByCondition(ele, rootEle)) {
        return;
      }
      const onBlur = () => {
        // reportValidity also focus the element if it's invalid
        // in order to prevent this we need to override the focus method
        const origFocus = ele.focus;
        // eslint-disable-next-line no-param-reassign
        ele.focus = () => {};
        const valid = ele.reportValidity?.();
        if (onInvalid && valid === false) {
          onInvalid(ele);
        }
        setTimeout(() => {
          // eslint-disable-next-line no-param-reassign
          ele.focus = origFocus;
        });
      };

      const isInputAlreadyInErrorState = ele.getAttribute('invalid') === 'true';

      if (isInputAlreadyInErrorState || ele.value?.length) {
        onBlur();
        return;
      }

      // If the input is not in an error state, has no value, and a `formnovalidate` button was clicked,
      // we want to prevent triggering validation.
      // This handles a case where a required input was focused, and the user then clicked a social login button —
      // in that case, we don't want the required error message to flash for a split second.
      const ref = { timer: undefined };

      const onClick = (e: MouseEvent) => {
        const target = e.target as HTMLElement;

        if (target.getAttribute('formnovalidate') === 'true') {
          clearTimeout(ref.timer);
          ref.timer = undefined;
        }
      };

      ref.timer = setTimeout(() => {
        rootEle.removeEventListener('click', onClick);
        onBlur();
        ref.timer = undefined;
      }, 150);

      rootEle.addEventListener('click', onClick, { once: true });
    });
  });
};

/**
 * To return a fallback value in case the timeout expires and the promise
 * isn't fulfilled:
 *
 *   const promise = loadUserCount();
 *   const count = await timeoutPromise(2000, promise, 0);
 *
 * Or without a fallback value to just throw an error if the timeout expires:
 *
 *   try {
 *     count = await timeoutPromise(2000, promise);
 *   }
 *
 * Fallback is returned only in case of timeout, so if the passed promise rejects
 * the fallback value is not used, and the returned promise will throw as well.
 */
export function timeoutPromise<T>(
  timeout: number,
  promise: Promise<T>,
  fallback?: T,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      if (fallback !== undefined) {
        resolve(fallback);
      } else {
        reject(new Error(`Promise timed out after ${timeout} ms`));
      }
    }, timeout);

    promise
      .then((value) => {
        if (!expired) {
          clearTimeout(timer);
          resolve(value);
        }
      })
      .catch((error) => {
        if (!expired) {
          clearTimeout(timer);
          reject(error);
        }
      });
  });
}

// other Chromium based browsers (Edge, Brave, Opera) list their own brand
export const isChrome = (): boolean =>
  !!(navigator as any)?.userAgentData?.brands?.some(
    ({ brand }) => brand === 'Google Chrome',
  );

export const getChromiumVersion = (): number => {
  const brands = (navigator as any)?.userAgentData?.brands;
  const found = brands?.find(
    ({ brand, version }) => brand === 'Chromium' && parseFloat(version),
  );
  return found ? found.version : 0;
};

// As an optimization - We can show first screen if we have startScreenId and we don't have any other of the ssoAppId/oidcIdpStateId/samlIdp params
// - If there startScreenId it means that the sdk can show the first screen and we don't need to wait for the sdk to return the first screen
// - If there is any one else of the other params (like oidcIdpStateId, ..) - we can't skip this call because descope may decide not to show the first screen (in cases like a user is already logged in)
export const showFirstScreenOnExecutionInit = (
  startScreenId: string,
  {
    oidcIdpStateId,
    samlIdpStateId,
    wsfedIdpStateId,
    samlIdpUsername,
    ssoAppId,
    customAppId,
    oidcLoginHint,
    oidcPrompt,
    oidcErrorRedirectUri,
    oidcResource,
    thirdPartyAppId,
    thirdPartyAppStateId,
    applicationScopes,
  }: SSOQueryParams,
): boolean =>
  !!startScreenId &&
  !oidcIdpStateId &&
  !samlIdpStateId &&
  !wsfedIdpStateId &&
  !samlIdpUsername &&
  !ssoAppId &&
  !customAppId &&
  !oidcLoginHint &&
  !oidcPrompt &&
  !oidcErrorRedirectUri &&
  !oidcResource &&
  !thirdPartyAppId &&
  !thirdPartyAppStateId &&
  !applicationScopes;

// DOM APIs only, never innerHTML: these values are attacker-controllable
// (SAML RelayState), so interpolating them into markup is HTML injection.
// Do not escape either - they must round-trip byte for byte.
const createHiddenInput = (name: string, value: string, role?: string) => {
  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = name;
  input.value = value;
  if (role) {
    input.setAttribute('role', role);
  }
  return input;
};

const UNSAFE_URL_PROTOCOLS = [
  // eslint-disable-next-line no-script-url
  'javascript:',
  'data:',
  'vbscript:',
  'file:',
  'blob:',
];

export const isUnsafeNavigationUrl = (value: string) => {
  try {
    // strip leading whitespace/control chars and inner tab/newline like browsers do
    const cleaned = String(value)
      // eslint-disable-next-line no-control-regex
      .replace(/^[\u0000-\u0020]+/, '')
      .replace(/[\t\n\r]/g, '');
    const { protocol } = new URL(cleaned, window.location.href);
    return UNSAFE_URL_PROTOCOLS.includes(protocol.toLowerCase());
  } catch {
    return true;
  }
};

export const injectSamlIdpForm = (
  url: string,
  samlResponse: string,
  relayState: string,
  submitCallback: (form: HTMLFormElement) => void,
) => {
  const formEle = document.createElement('form');
  formEle.method = 'POST';
  formEle.action = url;

  formEle.appendChild(
    createHiddenInput('SAMLResponse', samlResponse, 'saml-response'),
  );
  formEle.appendChild(
    createHiddenInput('RelayState', relayState, 'saml-relay-state'),
  );

  document.body.appendChild(formEle);

  submitCallback(formEle);
};

export const injectWsFedIdpForm = (
  url: string,
  wresult: string,
  wctx: string,
  submitCallback: (form: HTMLFormElement) => void,
) => {
  const formEle = document.createElement('form');
  formEle.method = 'POST';
  formEle.action = url;

  formEle.appendChild(createHiddenInput('wa', 'wsignin1.0'));
  formEle.appendChild(createHiddenInput('wresult', wresult));
  formEle.appendChild(createHiddenInput('wctx', wctx));

  document.body.appendChild(formEle);

  submitCallback(formEle);
};

export const submitForm = (formEle: HTMLFormElement) => formEle?.submit();

export const getFirstNonEmptyValue = (obj: object, keys: string[]) => {
  const firstNonEmptyKey = keys.find((key) => obj[key]);
  return firstNonEmptyKey ? obj[firstNonEmptyKey] : null;
};

export const leadingDebounce = <T extends (...args: any[]) => void>(
  func: T,
  wait = 100,
) => {
  let timeout: NodeJS.Timeout;
  return function executedFunction(...args) {
    if (!timeout) func.apply(this, args);
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      timeout = null;
    }, wait);
  } as T;
};

export const clearPreviousExternalInputs = () => {
  document
    .querySelectorAll('[data-hidden-input="true"]')
    .forEach((ele) => ele.remove());
};

export const shouldHandleMarkdown = (compName: string) =>
  MD_COMPONENTS.includes(compName);

const omitBy = <T extends Record<string, any>>(
  obj: T,
  predicate: (value: any, key: keyof T) => boolean,
): T =>
  Object.fromEntries(
    Object.entries(obj).filter(
      ([key, value]) => !predicate(value, key as keyof T),
    ),
  ) as T;

// Reads the `data-name` value out of a `[data-name="x"]` selector (either quote style).
const dataNameOf = (selector: string): string | undefined =>
  selector.match(/\[data-name=["']([^"']+)["']\]/)?.[1];

const PASSWORD_POLICY_KEYS: Record<string, string> = {
  minLength: 'data-password-policy-value-minlength',
  strength: 'data-password-policy-value-passwordstrength',
  disallowedChars: 'data-password-policy-value-disallowedchars',
  email: 'data-password-policy-value-email',
  reuse: 'data-password-policy-value-reuse',
  activePolicies: 'active-policies',
  availablePolicies: 'available-policies',
};

// Renames the backend's password-policy attribute keys to clean names.
// Returns undefined when the screen has no password policy.
const normalizePasswordPolicy = (
  newPassword: Record<string, any> | undefined,
): Record<string, unknown> | undefined => {
  if (!newPassword) return undefined;
  const policy = Object.fromEntries(
    Object.entries(PASSWORD_POLICY_KEYS)
      .map(([clean, raw]) => [clean, newPassword[raw]])
      .filter(([, v]) => v !== undefined),
  );
  return Object.keys(policy).length ? policy : undefined;
};

// Reads one `componentsDynamicAttrs` entry by its `[data-name="…"]` name. The backend
// keys these by CSS selector, so we match on the data-name rather than the raw key.
const dynamicAttrsOf = (
  componentsConfig: ComponentsConfig | undefined,
  name: string,
): Record<string, any> | undefined => {
  const entries = componentsConfig?.componentsDynamicAttrs;
  if (!entries) return undefined;
  const match = Object.entries(entries).find(
    ([selector]) => dataNameOf(selector) === name,
  );
  return match?.[1]?.attributes;
};

const recoveryCodesOf = (componentsConfig: ComponentsConfig | undefined) => {
  const attributes = dynamicAttrsOf(componentsConfig, 'recoveryCodes');
  if (!attributes) return undefined;
  return Array.isArray(attributes.data)
    ? attributes.data.map((code: { value: string }) => code.value)
    : [];
};

const outboundAppOf = (componentsConfig: ComponentsConfig | undefined) => {
  const attributes = dynamicAttrsOf(componentsConfig, 'outboundApp');
  if (!attributes) return undefined;
  return {
    label: attributes.label,
    iconSrc: attributes['icon-src'],
    appId: attributes['data-descope-outbound-oauth-app-id'],
  };
};

// The complete, allow-listed contract for `context.data`: one entry per `data` field,
// each with the `data` key and a `from` reader over the raw screen state. Every field
// is defined the same way and at the same level. Because we only read the fields listed
// here, all other screen-state data is left out by construction — internal backend
// fields, and dynamic-select options (which the backend spreads into componentsConfig
// under arbitrary flow-defined keys). Exposing those is reserved for a future
// `data.selects` map. Mirrors the backend `ExternalStateContext` / `ComponentsConfig`
// structs (orchestrationservice .../domain/context.go).
const DATA_FIELDS: {
  key: string;
  from: (screenState: ScreenState) => unknown;
}[] = [
  // moved verbatim from the top level of the screen state
  { key: 'totp', from: (s) => s.totp },
  { key: 'notp', from: (s) => s.notp },
  { key: 'sentTo', from: (s) => s.sentTo },
  { key: 'sso', from: (s) => s.sso },
  { key: 'selfProvisionDomains', from: (s) => s.selfProvisionDomains },
  // from componentsConfig — renamed, most unwrapped from a `{ data }` / `{ options }` wrapper
  {
    key: 'inboundAppApproveScopes',
    from: (s) => s.componentsConfig?.thirdPartyAppApproveScopes?.data,
  },
  { key: 'securityQuestionsSetup', from: (s) => s.componentsConfig?.sqSetup },
  { key: 'securityQuestionsVerify', from: (s) => s.componentsConfig?.sqVerify },
  {
    key: 'userTenants',
    from: (s) => s.componentsConfig?.userSelectedTenant?.data,
  },
  { key: 'userRoles', from: (s) => s.componentsConfig?.userRoles?.data },
  {
    key: 'ssoApplications',
    from: (s) => s.componentsConfig?.ssoApplications?.data,
  },
  {
    key: 'ssoConfigurations',
    from: (s) => s.componentsConfig?.ssoConfigurations?.data,
  },
  {
    key: 'samlAttributeMappings',
    from: (s) => s.componentsConfig?.samlMappings?.options,
  },
  {
    key: 'oidcAttributeMappings',
    from: (s) => s.componentsConfig?.oidcMappings?.options,
  },
  {
    key: 'samlGroupMappings',
    from: (s) => s.componentsConfig?.samlGroupMappings?.options,
  },
  {
    key: 'passwordPolicy',
    from: (s) => normalizePasswordPolicy(s.componentsConfig?.newPassword),
  },
  // from componentsConfig.componentsDynamicAttrs, matched by [data-name="…"]
  { key: 'recoveryCodes', from: (s) => recoveryCodesOf(s.componentsConfig) },
  { key: 'outboundApp', from: (s) => outboundAppOf(s.componentsConfig) },
];

/**
 * Build the custom-screen `data` field — all server-produced screen data in one place.
 * Every field is declared in DATA_FIELDS as a `data` key + a reader over the raw screen
 * state; this function just applies them and skips any whose reader returns undefined.
 * Returns undefined when nothing was produced.
 */
const buildCustomScreenData = (
  screenState: ScreenState | undefined,
): CustomScreenData | undefined => {
  if (!screenState) return undefined;

  const data: Record<string, unknown> = {};
  DATA_FIELDS.forEach(({ key, from }) => {
    const value = from(screenState);
    if (value !== undefined) data[key] = value;
  });

  return Object.keys(data).length ? (data as CustomScreenData) : undefined;
};

export const transformStepStateForCustomScreen = (
  state: Partial<StepState>,
) => {
  const sanitizedState: CustomScreenState = omitBy(
    state.screenState,
    (_, key) => EXCLUDED_STATE_KEYS.includes(key) || key.startsWith('_'),
  );

  const {
    screenState: { errorText, errorType },
  } = state;

  if (errorText || errorType) {
    sanitizedState.error = { text: errorText, type: errorType };
  }

  if (state.action) {
    sanitizedState.action = state.action;
  }

  // `data` is SDK-owned and stripped from the raw state via EXCLUDED_STATE_KEYS,
  // so a backend-provided `data` never leaks through — we always set our own below.
  const data = buildCustomScreenData(state.screenState);
  if (data) {
    sanitizedState.data = data;
  }

  return sanitizedState;
};

export const transformScreenInputs = (inputs: Record<string, any>) => {
  const res = { ...inputs };

  if (inputs.inboundAppApproveScopes) {
    res.thirdPartyAppApproveScopes = inputs.inboundAppApproveScopes;
  }

  return res;
};

export function getScriptResultPath(scriptId: string, resultKey?: string) {
  const path = resultKey ? `${scriptId}_${resultKey}` : scriptId;
  return `${SDK_SCRIPT_RESULTS_KEY}.${path}`;
}

export const openCenteredPopup = (
  url: string,
  title: string,
  w: number,
  h: number,
) => {
  const dualScreenLeft =
    window.screenLeft !== undefined
      ? window.screenLeft
      : (window.screen as any).left;
  const dualScreenTop =
    window.screenTop !== undefined
      ? window.screenTop
      : (window.screen as any).top;

  const width =
    window.innerWidth ||
    document.documentElement.clientWidth ||
    window.screen.width;
  const height =
    window.innerHeight ||
    document.documentElement.clientHeight ||
    window.screen.height;

  const left = (width - w) / 2 + dualScreenLeft;
  const top = (height - h) / 2 + dualScreenTop;

  // Safari on Mac may detect authentication URLs and replace the popup with a native macOS auth dialog.
  // To avoid that, we open the popup with empty string as URL and then populate it with the needed URL.
  // This avoids the native dialog, and uses the web interface for authentication.
  const initialUrl = isIphoneSafari() ? 'about:blank' : '';
  const popup = window.open(
    initialUrl,
    title,
    `width=${w},height=${h},top=${top},left=${left},scrollbars=yes,resizable=yes`,
  );

  popup.location.href = url;
  popup.focus();

  return popup;
};

const SEGMENT_ANONYMOUS_ID_COOKIE = 'ajs_anonymous_id';
const SEGMENT_ANONYMOUS_ID_WAIT_MS = 1000;
const SEGMENT_ANONYMOUS_ID_POLL_MS = 50;

const hasSegmentAnonymousIdCookie = () =>
  document.cookie
    .split('; ')
    .some((c) => c.startsWith(`${SEGMENT_ANONYMOUS_ID_COOKIE}=`));

// the flow script only mints an id when none is kept, so a stored id means no cookie is coming
const hasStoredSegmentAnonymousId = () => {
  try {
    return !!localStorage.getItem(SEGMENT_ANONYMOUS_ID_COOKIE);
  } catch {
    // storage blocked, so the cookie is not coming either
    return true;
  }
};

// true when the flow loads analytics.js and the visitor has no id yet, so a cookie is coming
export const needsSegmentAnonymousIdWait = (scripts: ClientScript[]) => {
  const segment = scripts.find((script) => script.id === 'segment');
  return (
    !!segment?.initArgs?.browserAnalytics &&
    !!segment.initArgs.publicWriteKey &&
    !hasSegmentAnonymousIdCookie() &&
    !hasStoredSegmentAnonymousId()
  );
};

// the backend reads this cookie on flow start; polls, as not every browser has a cookie change event
export const waitForSegmentAnonymousId = async () => {
  const deadline = Date.now() + SEGMENT_ANONYMOUS_ID_WAIT_MS;
  // analytics.js mints the cookie before it reports initialized, so after that it is not coming
  while (
    !hasSegmentAnonymousIdCookie() &&
    !(window as any).analytics?.initialized &&
    Date.now() < deadline
  ) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => {
      setTimeout(resolve, SEGMENT_ANONYMOUS_ID_POLL_MS);
    });
  }
};
