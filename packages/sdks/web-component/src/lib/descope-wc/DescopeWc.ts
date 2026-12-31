import {
  getUserLocale,
  parseLocales,
  resolveUserLocale,
} from '@descope/sdk-helpers';
import {
  clearFingerprintData,
  ensureFingerprintIds,
} from '@descope/web-js-sdk';
import {
  CLIENT_SIGNALS_SCRIPT_ID,
  CUSTOM_INTERACTIONS,
  DESCOPE_ATTRIBUTE_EXCLUDE_FIELD,
  DESCOPE_ATTRIBUTE_EXCLUDE_NEXT_BUTTON,
  DESCOPE_ATTRIBUTE_OPT_IN_LAST_USED,
  DESCOPE_LAST_AUTH_BADGE_COMPONENT,
  ELEMENT_TYPE_ATTRIBUTE,
  FETCH_ERROR_RESPONSE_ERROR_CODE,
  FETCH_EXCEPTION_ERROR_CODE,
  FLOW_REQUESTED_IS_IN_OLD_VERSION_ERROR_CODE,
  FLOW_TIMED_OUT_ERROR_CODE,
  NONCE_VALIDATION_ERROR_CODE,
  POLLING_STATUS_NOT_FOUND_ERROR_CODE,
  REDIRECT_UNLOCK_TIMEOUT_MS,
  RESPONSE_ACTIONS,
  SDK_SCRIPTS_LOAD_TIMEOUT,
  URL_CODE_PARAM_NAME,
  URL_ERR_PARAM_NAME,
  URL_RUN_IDS_PARAM_NAME,
  URL_TOKEN_PARAM_NAME,
  WEBAUTHN_TIMEOUT,
} from '../constants';
import {
  clearPreviousExternalInputs,
  clearSsoContextOnAppRedirect,
  clearSsoQueryParams,
  getAnimationDirection,
  getElementDescopeAttributes,
  getIdFromExecId,
  getScriptResultPath,
  getTrustedPopupOpenerOrigin,
  handleAutoFocus,
  handleReportValidityOnBlur,
  injectSamlIdpForm,
  injectWsFedIdpForm,
  isConditionalLoginSupported,
  leadingDebounce,
  linkRunToSsoContext,
  openCenteredPopup,
  isUnsafeNavigationUrl,
  pickSsoQueryParams,
  setTOTPVariable,
  showFirstScreenOnExecutionInit,
  State,
  submitForm,
  timeoutPromise,
  transformScreenInputs,
  transformStepStateForCustomScreen,
  updateScreenFromScreenState,
  updateTemplateFromScreenState,
  withMemCache,
} from '../helpers';
import { getABTestingKey } from '../helpers/abTestingKey';
import { trackRenderedNodes, reconcileScreen } from '../helpers/reconcile';
import { calculateCondition, calculateConditions } from '../helpers/conditions';
import {
  clearInFlightLastAuth,
  getInFlightLastUsedPerScreen,
  getLastAuth,
  setLastAuth,
  updateLastUsedPerScreen,
} from '../helpers/lastAuth';
import { isHiddenByCondition } from '../helpers/realtime-conditions/applier';
import { IsChanged } from '../helpers/state';
import {
  disableWebauthnButtons,
  replaceElementMessage,
  setCssVars,
  setNOTPVariable,
  setComponentsAutoDetectByGeo,
  setComponentsAutoDetectByLocale,
} from '../helpers/templates';
import {
  ClientScript,
  ComponentsConfig,
  CustomScreenState,
  FlowConfig,
  FlowState,
  NextFn,
  NextFnReturnPromiseValue,
  ScreenState,
  ScriptElement,
  ScriptModule,
  Sdk,
  SdkConfig,
  StepState,
  FlowJWTResponse,
} from '../types';
import { createDataSources, DATA_SOURCE_EVENT } from '../helpers/dataSources';
import BaseDescopeWc from './BaseDescopeWc';

// Resolved with, not thrown: timeoutPromise rejects with a plain Error, which
// is exactly what some password manager extensions throw.
const WEBAUTHN_TIMED_OUT = '__descope_webauthn_timed_out__';

// What a passkey attempt reports back to the flow: a response on success, the
// failure fields otherwise.
type WebauthnCeremonyOutcome = {
  response?: string;
  failure?: string;
  failureReason?: string;
  failureMessage?: string;
};

// conditional UI does not open on every input name, so the input gets this prefix
// until the user types in it
const CONDITIONAL_UI_NAME_PREFIX = 'user-';

// this class is responsible for WC flow execution
class DescopeWc extends BaseDescopeWc {
  errorTransformer:
    | ((error: { text: string; type: string }) => string)
    | undefined;

  static set sdkConfigOverrides(config: Partial<SdkConfig>) {
    BaseDescopeWc.sdkConfigOverrides = config;
  }

  static get sdkConfigOverrides() {
    return BaseDescopeWc.sdkConfigOverrides;
  }

  flowState: State<FlowState>;

  stepState = new State<StepState>({} as StepState);

  #pollingTimeout: NodeJS.Timeout;

  #conditionalUiAbortController = null;

  onScreenUpdate?: (
    screenName: string,
    context: CustomScreenState,
    next: StepState['next'],
    ref: typeof this,
  ) => boolean | Promise<boolean>;

  // opt-in redirect origin allowlist. When non-empty, flow redirects may only go to
  // these origins, the page origin, or the redirect-url origin. Entries must be
  // full origins (for example, https://accounts.example.com), not URL paths.
  allowedRedirectOrigins: string[] = [];

  #sdkScriptsLoading = null;

  // script id -> its flow-scripts download, while it is still downloading
  #sdkScriptDownloads = new Map<string, Promise<unknown>>();

  constructor() {
    const flowState = new State<FlowState>({
      deferredRedirect: false,
      deferredPolling: false,
    } as FlowState);

    super(flowState.update.bind(flowState));

    this.flowState = flowState;

    // The validation-tracking mixin captures and batches; delivery is ours, so
    // validation events go out over the same SDK that runs flow.start and
    // flow.next. `this.sdk` is read when a batch is actually sent, by which
    // point it exists. A 4xx will never turn into a 2xx, so only 5xx and 429
    // are worth another attempt.
    this.setValidationTrackingSender(
      async ({ executionId, events }, { keepalive }) => {
        const res = await this.sdk.flow.event(executionId, events, keepalive);
        return { ok: res.ok, retryable: res.code >= 500 || res.code === 429 };
      },
    );

    // Live conditions are re-evaluated by the server for the current step
    // while the user types. Any failure resolves to undefined, so the mixin goes
    // back to the render-time answers.
    this.setLiveConditionsSender(async (inputs) => {
      const { executionId, stepId } = this.flowState.current;
      const res = await this.sdk.flow.evaluateScreenConditions(
        executionId,
        stepId,
        inputs as Parameters<Sdk['flow']['evaluateScreenConditions']>[2],
      );
      return res.ok ? res.data?.values : undefined;
    });
  }

  // true while a redirect is unloading the page, components stay locked until then
  #isLeavingPage = false;

  #redirectUnlockTimeout: ReturnType<typeof setTimeout>;

  #eventsCbRefs = {
    visibilitychange: this.#syncStateWithVisibility.bind(this),
    dataSource: (e: CustomEvent) => this.#dataSources.handleEvent(e),
  };

  // Screen components get data through the data sources they ship with
  // (@descope/components-data-sources). The components run them; the SDK only sends their
  // requests to /v1/flow/ds/<name> with the flow and component identity.
  #dataSources = createDataSources({
    getFlowState: () => this.flowState.current,
    post: (path, body) =>
      this.sdk.httpClient.post(path, body, { disableRetry: true }),
    logger: this.loggerWrapper,
  });

  #syncStateWithVisibility() {
    if (!document.hidden) {
      // a mobile browser may open the url in another app and keep this page
      // iPadOS sends a Mac user agent, only the touch points tell it apart
      const isIpad =
        /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
      if (this.#isLeavingPage && (this.#isMobileOrTablet() || isIpad)) {
        this.#isLeavingPage = false;
        clearTimeout(this.#redirectUnlockTimeout);
        this.#dispatch('popupclosed', {});
      }

      // Defer the update a bit, it won't work otherwise
      setTimeout(() => {
        // Trigger state update that will redirect/resume polling and pending deferred actions
        this.flowState.update({
          deferredRedirect: false,
          deferredPolling: false,
        });
      }, 300);
    }
  }

  // bridgeVersion tracks compatibility with the native SDK bridges.
  // v3: support multiple WCs in a single page via new registration mechanism (User Profile Widget)
  static readonly bridgeVersion = 3; // readable off the constructor before any wc mounts

  bridgeVersion = DescopeWc.bridgeVersion; // readable off a live instance

  // Key returned from `descopeBridge.registerFlow(this)`; used to unregister on disconnect.
  #bridgeKey?: string;

  // A collection of callbacks that are maintained as part of the web-component state
  // when it's connected to a native bridge.
  nativeCallbacks: {
    // This callback will be initialized once a 'nativeBridge' action is
    // received from a start or next request. It will then be called by
    // nativeResume if appropriate as part of handling some payload types.
    complete?: (input: Record<string, any>) => Promise<void>;

    // This callback is invoked when 'nativeResume' is called with a 'beforeScreen'
    // type, so the native bridge can resolve the async call to 'nativeBeforeScreen'
    // and tell the web-component whether it wants a custom screen or not.
    screenResolve?: (value: boolean) => void;

    // This callback it kept until 'nativeResume' is called with a 'resumeScreen'
    // type, so the native bridge can submit the result of a custom screen.
    screenNext?: StepState['next'];
  } = {};

  // Notifies the native bridge that we're about to show a new screen and lets it
  // override it by showing a native screen instead.
  async #nativeBeforeScreen(
    screen: string,
    context: CustomScreenState,
    next: StepState['next'],
  ): Promise<boolean> {
    if (this.nativeOptions?.bridgeVersion >= 2) {
      return new Promise<boolean>((resolve) => {
        this.nativeCallbacks.screenNext = next;
        this.nativeCallbacks.screenResolve = resolve;
        this.#nativeNotifyBridge('beforeScreen', { screen, context });
      });
    }
    return false;
  }

  // Notifies the native bridge that a screen has been shown.
  #nativeAfterScreen(screen: string) {
    if (this.nativeOptions?.bridgeVersion >= 2) {
      this.#nativeNotifyBridge('afterScreen', { screen });
    }
  }

  // This callback is called by the native layer to resume a flow
  // that's waiting for some external trigger, such as a magic link
  // redirect or native OAuth authentication.
  nativeResume(type: string, payload: string) {
    const response = JSON.parse(payload);
    if (type === 'oauthWeb' || type === 'sso') {
      let { exchangeCode } = response;
      let exchangeError: string | undefined;
      if (!exchangeCode) {
        const url = new URL(response.url);
        exchangeCode = url.searchParams?.get(URL_CODE_PARAM_NAME);
        exchangeError = url.searchParams?.get(URL_ERR_PARAM_NAME) || undefined;
      }
      this.nativeCallbacks.complete?.({
        exchangeCode,
        exchangeError,
        idpInitiated: true,
      });
    } else if (type === 'magicLink') {
      const url = new URL(response.url);
      const token = url.searchParams.get(URL_TOKEN_PARAM_NAME);
      const stepId = url.searchParams
        .get(URL_RUN_IDS_PARAM_NAME)
        .split('_')
        .pop();
      this.#resetPollingTimeout();
      // update the state along with cancelling out the action to abort the polling mechanism
      this.flowState.update({ token, stepId, action: undefined });
    } else if (type === 'beforeScreen') {
      const { screenResolve } = this.nativeCallbacks;
      this.nativeCallbacks.screenResolve = null;
      const { override } = response;
      if (!override) {
        this.nativeCallbacks.screenNext = null;
      }
      screenResolve?.(override);
    } else if (type === 'resumeScreen') {
      const { interactionId, form } = response;
      const { screenNext } = this.nativeCallbacks;
      this.nativeCallbacks.screenNext = null;
      screenNext?.(interactionId, form);
    } else {
      // expected: 'oauthNative', 'webauthnCreate', 'webauthnGet', 'walletGet', 'failure'
      this.nativeCallbacks.complete?.(response);
    }
  }

  // Utility function for sending a generic message to the native bridge.
  #nativeNotifyBridge(type: string, payload: Record<string, any>) {
    this.#dispatch('bridge', {
      type,
      payload,
    });
  }

  // This object is set by the native layer to
  // inject native specific data into the 'flowState'.
  nativeOptions?: {
    platform: 'ios' | 'android';
    bridgeVersion: number;
    oauthProvider?: string;
    oauthRedirect?: string;
    magicLinkRedirect?: string;
    ssoRedirect?: string;
    externalAuthRedirect?: string;
    origin?: string;
  };

  /**
   * Get all loaded SDK script modules from elements with data-script-id attribute
   * @returns Array of script modules that can be refreshed before form submission
   */
  loadSdkScriptsModules() {
    // Get all modules from the data-script-id elements
    const scriptElements = this.shadowRoot.querySelectorAll(
      'div[data-script-id]',
    );

    // Filter out elements without moduleRes property
    return Array.from(scriptElements)
      .map((el) => (el as ScriptElement).moduleRes)
      .filter((module): module is ScriptModule => !!module);
  }

  loadSdkScripts(requestedScripts: ClientScript[]) {
    // A preview (the console flow editor) runs in the admin's own browser, so
    // client signals collected there would describe the admin, not an end user.
    // Every script load goes through here, so this one check covers them all.
    const scripts = this.preview
      ? requestedScripts?.filter(
          (script) => script.id !== CLIENT_SIGNALS_SCRIPT_ID,
        )
      : requestedScripts;
    if (!scripts?.length) {
      return null;
    }

    const createScriptCallback =
      (
        script: {
          id: string;
          resultKey?: string;
        },
        resolve: (value: any) => void,
      ) =>
      (result: string) => {
        this.dispatchEvent(
          // update the context with the result, under the `resultKey` key
          new CustomEvent('components-context', {
            detail: {
              // we store the result with script.id prefix to avoid conflicts with other scripts results
              // that may have the same key
              [getScriptResultPath(script.id, script.resultKey)]: result,
            },
            bubbles: true,
            composed: true,
          }),
        );
        resolve(script.id);
      };

    this.loggerWrapper.debug(
      `Preparing to load scripts: ${scripts.map((s) => s.id).join(', ')}`,
    );
    const loadScript = async (script: ClientScript): Promise<unknown> => {
      const scriptElement = this.shadowRoot.querySelector(
        `[data-script-id="${script.id}"]`,
      ) as ScriptElement;
      if (scriptElement) {
        this.loggerWrapper.debug('Script already loaded', script.id);
        const { moduleRes } = scriptElement;
        moduleRes?.start?.();
        return moduleRes;
      }
      if (!globalThis.descope?.[script.id]) {
        // The script element above is only added once the download is done, so a
        // second load of the same script during the download (e.g. the flow
        // config and the first screen both list it) waits for that download and
        // then reuses the element the first load created.
        const pendingDownload = this.#sdkScriptDownloads.get(script.id);
        if (pendingDownload) {
          await pendingDownload;
          return loadScript(script);
        }
        const download = this.injectNpmLib(
          '@descope/flow-scripts',
          '1.0.34', // currently using a fixed version when loading scripts
          `dist/${script.id}.js`,
        );
        this.#sdkScriptDownloads.set(script.id, download);
        try {
          await download;
        } finally {
          this.#sdkScriptDownloads.delete(script.id);
        }
      }
      const module = globalThis.descope?.[script.id];
      return new Promise((resolve, reject) => {
        try {
          // call the module loading function
          const moduleRes = module(
            script.initArgs as any,
            { baseUrl: this.baseUrl, ref: this },
            createScriptCallback(script, resolve),
            this.loggerWrapper,
          );
          // some modules do not return a ScriptModule object
          if (moduleRes) {
            const newScriptElement = document.createElement(
              'div',
            ) as ScriptElement;
            newScriptElement.setAttribute('data-script-id', script.id);
            newScriptElement.moduleRes = moduleRes;
            this.shadowRoot.appendChild(newScriptElement);
            const subscriptionToken = this.nextRequestStatus.subscribe(() => {
              this.loggerWrapper.debug('Stopping script', script.id);
              // if the script is stopped successfully, we want to remove it from the DOM
              // to allow the script element to be re-created on the next request
              if (moduleRes.stop?.()) {
                this.nextRequestStatus.unsubscribe(subscriptionToken);
                this.loggerWrapper.debug('Removing script', script.id);
                this.shadowRoot.removeChild(newScriptElement);
              }
            });
            // Modules that implement `present` mint their token when presented
            // (awaited before the next call), not while loading, so they never
            // invoke the callback here. Consider them loaded once constructed,
            // otherwise loading always races SDK_SCRIPTS_LOAD_TIMEOUT and the
            // first submit is delayed by the remainder of that timeout.
            if (typeof moduleRes.present === 'function') {
              resolve(script.id);
            }
          }
        } catch (e) {
          reject(e);
        }
      });
    };

    const promises = Promise.all(
      (scripts ?? []).map((script) =>
        // One blocked script must not cut the batch short. Promise.all rejects on
        // the first failure, which would settle the whole load while healthy
        // scripts are still downloading, so those never get refreshed and their
        // results never reach the first submit.
        loadScript(script).catch((e) => {
          this.loggerWrapper.warn(
            `Sdk script ${script.id} failed to load, continuing without it`,
            (e as Error)?.message,
          );
          return null;
        }),
      ),
    );

    let timeoutId: ReturnType<typeof setTimeout>;
    const toPromise = new Promise((resolve) => {
      timeoutId = setTimeout(() => {
        this.loggerWrapper.warn('SDK scripts loading timeout');
        resolve(true);
      }, SDK_SCRIPTS_LOAD_TIMEOUT);
    });

    // clear the timer once scripts load, otherwise the timeout warning is logged even on success
    return Promise.race([promises, toPromise])
      .finally(() => clearTimeout(timeoutId))
      .catch((e) => {
        // Last resort. Each script already carries its own catch above, so this
        // should not fire - but a rejection here would be unrecoverable. Callers
        // either await this through `#sdkScriptsLoading` before a submit, where a
        // rejection leaves the submit button stuck in its loading state with no
        // way back, or do not await it at all, where it becomes an unhandled
        // rejection. Carry on without the scripts: the backend already handles a
        // missing token.
        this.loggerWrapper.warn(
          'Sdk scripts failed to load, continuing without them',
          (e as Error)?.message,
        );
        return null;
      });
  }

  get isDismissScreenErrorOnInput() {
    return this.getAttribute('dismiss-screen-error-on-input') === 'true';
  }

  #handleGlobalErrors({
    errorText,
    errorType,
  }: {
    errorText: string;
    errorType: string;
  }) {
    const updateGlobalError = () => {
      let transformedErrorText = errorText;
      try {
        transformedErrorText =
          this.errorTransformer?.({
            text: errorText,
            type: errorType,
          }) || errorText;
      } catch (e) {
        this.loggerWrapper.error('Error transforming error message', e.message);
      }
      replaceElementMessage(
        this.contentRootElement,
        'error-message',
        transformedErrorText,
      );
    };

    // we do not know if the page is going to be updated or not,
    // so we are updating the error message component before and after the screen update
    this.addEventListener('screen-updated', updateGlobalError, { once: true });
    updateGlobalError();
  }

  init() {
    // when running in a webview (mobile SDK) we want to lazy init the component
    // so the mobile SDK will be able to register all the necessary callbacks
    // before the component will start loading the flow
    if (!(window as any).descopeBridge) {
      // eslint-disable-next-line no-underscore-dangle
      return this._init();
    }
    // eslint-disable-next-line no-underscore-dangle
    (this as any).lazyInit = this._init;
    // from bridge version 3 onwards, wc registers itself with the descopeBridge instead
    // of the previous polling mechanism, which still works for backwards compat
    this.#bridgeKey = (window as any)?.descopeBridge?.registerFlow?.(this);
    return undefined;
  }

  #subscribeStepState() {
    this.stepState?.subscribe(
      this.onStepChange.bind(this),
      // direction only picks the transition animation - on its own it must not re-render the
      // screen, e.g. a failed verify returning the same step would restart the screen's timers
      ({
        screenState: { errorText, errorType, ...screenState } = {},
        direction,
        ...state
      }) => ({ ...state, screenState }),
    );

    this.stepState?.subscribe(
      this.#handleGlobalErrors.bind(this),
      (state) => ({
        errorText: state?.screenState?.errorText,
        errorType: state?.screenState?.errorType,
      }),
      { forceUpdate: true },
    );

    this.stepState?.subscribe(
      this.#handlePasscodeCleanup.bind(this),
      (state) => ({
        errorText: state?.screenState?.errorText,
        errorType: state?.screenState?.errorType,
      }),
      { forceUpdate: true },
    );

    // Track screenId & executionId changes for telemetry
    this.flowState?.subscribe(
      ({ screenId, executionId }) => {
        try {
          this.updateTelemetryContext({ screenId, executionId });
        } catch (error) {
          // Fail silently - telemetry errors should never break the web-component
          this.logger?.error('Error updating telemetry screenId:', error);
        }
      },
      (state) => ({ screenId: state.screenId, executionId: state.executionId }),
    );
  }

  // because the screen does not re-render,
  // in case of an OTP code error, we want to clean the invalid code
  #handlePasscodeCleanup({ errorText, errorType }) {
    if (errorType || errorText) {
      this.contentRootElement
        .querySelectorAll('descope-passcode[data-auto-submit="true"]')
        .forEach((passcodeEle: HTMLInputElement) => {
          // currently we do not have a way to reset the code value
          // so we are clearing the inputs
          passcodeEle.shadowRoot
            .querySelectorAll('descope-text-field[data-id]')
            .forEach((input: HTMLInputElement) => {
              // eslint-disable-next-line no-param-reassign
              input.value = '';
            });
        });

      // this should not be handled here, it's a workaround for focusing the code component on error
      // maybe it's about time to refactor this sdk
      handleAutoFocus(this.contentRootElement, this.autoFocus, false);
    }
  }

  // eslint-disable-next-line no-underscore-dangle
  async _init() {
    if (this.shadowRoot.isConnected) {
      this.flowState?.subscribe(this.onFlowChange.bind(this));
      this.#subscribeStepState();

      window.addEventListener(
        'visibilitychange',
        this.#eventsCbRefs.visibilitychange,
      );

      // contentRootElement outlives screen changes, so one delegated listener
      // serves every render; the stable ref makes a re-init a no-op
      this.contentRootElement.addEventListener(
        DATA_SOURCE_EVENT,
        this.#eventsCbRefs.dataSource,
      );
    }
    await super.init?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();

    // Flush + detach any client-side validation tracking (validationTrackingMixin).
    this.teardownValidationTracking();

    // Drop our handle from the native bridge (mirror of the init-time register).
    if (this.#bridgeKey) {
      (window as any).descopeBridge?.unregisterFlow?.(this.#bridgeKey);
      this.#bridgeKey = undefined;
    }

    this.flowState.unsubscribeAll();
    this.stepState.unsubscribeAll();
    this.#resetPollingTimeout();
    clearTimeout(this.#redirectUnlockTimeout);
    this.#conditionalUiAbortController?.abort();
    this.#conditionalUiAbortController = null;
    this.clearEmailVerification();

    window.removeEventListener(
      'visibilitychange',
      this.#eventsCbRefs.visibilitychange,
    );
    this.contentRootElement.removeEventListener(
      DATA_SOURCE_EVENT,
      this.#eventsCbRefs.dataSource,
    );

    // Tell the SDK script modules that want it. Other modules are left running, because
    // nothing calls start() again when the element is attached again.
    try {
      this.loadSdkScriptsModules().forEach((module) => {
        try {
          module.onDisconnect?.();
        } catch (e) {
          this.loggerWrapper.error(
            `Failed to run onDisconnect of ${module.id} script module`,
            e?.message,
          );
        }
      });
    } catch (e) {
      this.loggerWrapper.error(
        'Failed to run onDisconnect of script modules',
        e?.message,
      );
    }
  }

  async getPageContent(htmlFilename: string, htmlLocaleFilename: string) {
    if (htmlLocaleFilename) {
      // try first locale url, if can't get for some reason, fallback to the original html url (the one without locale)
      try {
        const { body } = await this.fetchStaticResource(
          htmlLocaleFilename,
          'text',
        );
        return body;
      } catch (ex) {
        this.loggerWrapper.error(
          `Failed to fetch flow page from ${htmlLocaleFilename}. Fallback to url ${htmlFilename}`,
          ex,
        );
      }
    }

    try {
      const { body } = await this.fetchStaticResource(htmlFilename, 'text');
      return body;
    } catch (ex) {
      this.loggerWrapper.error(`Failed to fetch flow page`, ex.message);
    }
    return null;
  }

  async #handleFlowRestart() {
    this.loggerWrapper.debug('Trying to restart the flow');
    const prevCompVersion = await this.getComponentsVersion();
    this.reset();
    const compVersion = await this.getComponentsVersion();

    if (prevCompVersion === compVersion) {
      this.loggerWrapper.debug(
        'Components version was not changed, restarting flow',
      );
      this.flowState.update({
        stepId: null,
        executionId: null,
        // a page continuing a run from a magic link has no OIDC params in flow
        // state, so a restart would lose the context. Use the adopted one
        // (only ever set on such a page, null everywhere else).
        ...this.adoptedSsoQueryParams,
      });
    } else {
      this.loggerWrapper.error(
        'Components version mismatch, please reload the page',
      );
    }
  }

  #isPrevCustomScreen = false;

  async #handleCustomScreen(stepStateUpdate: Partial<StepState>) {
    const { next, stepName, ...state } = {
      ...this.stepState.current,
      ...stepStateUpdate,
    };

    const context = transformStepStateForCustomScreen(state);

    // first check if we're running in a native bridge and the app wants a custom screen
    let isCustomScreen = await this.#nativeBeforeScreen(
      stepName,
      context,
      next,
    );
    if (!isCustomScreen) {
      // now check any custom callbacks that have been set on the component itself
      isCustomScreen = Boolean(
        await this.onScreenUpdate?.(stepName, context, next, this),
      );
    }

    const isFirstScreen = !this.stepState.current.htmlFilename;
    this.#toggleScreenVisibility(isCustomScreen);

    // Store the current custom screen state
    if (next) {
      next.isCustomScreen = isCustomScreen;
    }

    // if we switched from a custom screen to a regular screen or the other way around
    if (this.#isPrevCustomScreen !== isCustomScreen) {
      const [currentMode, prevMode] = ['flow', 'custom'].sort(() =>
        isCustomScreen ? -1 : 1,
      );
      this.loggerWrapper.debug(
        `Switching from ${prevMode} screen to ${currentMode} screen`,
      );

      this.#isPrevCustomScreen = isCustomScreen;

      if (isCustomScreen) {
        // we are unsubscribing all the listeners because we are going to render a custom screen
        // and we do not want that onStepChange will be called
        this.stepState.unsubscribeAll();
      } else {
        // we are subscribing to the step state again because we are going to render a regular screen
        this.#subscribeStepState();
      }
    }

    if (isCustomScreen) {
      this.loggerWrapper.debug('Showing a custom screen');
      this.#dispatchPageEvents({
        isFirstScreen,
        isCustomScreen,
        stepName: stepStateUpdate.stepName,
      });

      // disable key press handler
      this.disableKeyPressHandler();
    } else {
      // enable key press handler
      this.handleKeyPress();
    }

    this.stepState.forceUpdate = isCustomScreen;
  }

  // Runs the browser's passkey call and turns it into what flow.next expects:
  // either a response, or the failure fields describing what went wrong.
  async #runWebauthnCeremony(
    action: string,
    webauthnOptions: string,
  ): Promise<WebauthnCeremonyOutcome> {
    const abortController = new AbortController();

    try {
      const ceremony =
        action === RESPONSE_ACTIONS.webauthnCreate
          ? this.sdk.webauthn.helpers.create(webauthnOptions, abortController)
          : this.sdk.webauthn.helpers.get(webauthnOptions, abortController);

      const outcome = await timeoutPromise(
        WEBAUTHN_TIMEOUT,
        ceremony,
        WEBAUTHN_TIMED_OUT,
      );

      if (outcome !== WEBAUTHN_TIMED_OUT) {
        return { response: outcome };
      }

      // We gave up, the browser did not. Asking it to stop is honoured by some
      // extensions and ignored by others, so it is cleanup rather than the
      // mechanism.
      abortController.abort();
      this.loggerWrapper.warn(
        `WebAuthn operation timed out after ${WEBAUTHN_TIMEOUT}ms`,
      );
      // Report it as an abort, which is what it is from the flow's side and a
      // value the SDK already produces (see identifyWebauthnError).
      return {
        failure: 'AbortError',
        failureReason: 'aborted',
        failureMessage: 'Passkey operation timed out',
      };
    } catch (e) {
      if (e.name === 'InvalidStateError') {
        // currently returned in Chrome when trying to register a WebAuthn device
        // that's already registered for the user
        this.loggerWrapper.warn('WebAuthn operation failed', e.message);
      } else if (e.name !== 'NotAllowedError') {
        // shouldn't happen in normal usage ('AbortError' is only when setting an AbortController)
        this.loggerWrapper.error(e.message);
      }
      return {
        failure: e.name,
        failureReason: e.reason,
        failureMessage: e.message,
      };
    }
  }

  async #runWalletRequest(requests: FlowState['walletRequests']) {
    const outcome = await this.sdk.wallet.helpers.get(requests);
    if (outcome.failure === 'WalletFailed') {
      this.loggerWrapper.warn('Wallet request failed', outcome.failureMessage);
    }
    return outcome;
  }

  async onFlowChange(
    currentState: FlowState,
    prevState: FlowState,
    isChanged: IsChanged<FlowState>,
  ) {
    const {
      projectId,
      flowId,
      tenant,
      stepId,
      executionId,
      action,
      screenId,
      screenState,
      redirectTo,
      redirectIsPopup,
      redirectUrl,
      token,
      code,
      isPopup,
      exchangeError,
      webauthnTransactionId,
      webauthnOptions,
      walletTransactionId,
      walletRequests,
      redirectAuthCodeChallenge,
      redirectAuthCallbackUrl,
      redirectAuthBackupCallbackUri,
      redirectAuthInitiator,
      locale,
      locales,
      samlIdpResponseUrl,
      samlIdpResponseSamlResponse,
      samlIdpResponseRelayState,
      wsFedIdpResponseUrl,
      wsFedIdpResponseWresult,
      wsFedIdpResponseWctx,
      nativeResponseType,
      nativePayload,
      reqTimestamp,
      ...ssoQueryParams
    } = currentState;

    // a run started with an OIDC context: remember it for the run, so a page
    // that continues this run from a magic link can recover it on a refresh
    if (isChanged('executionId') && executionId) {
      linkRunToSsoContext(
        getIdFromExecId(executionId),
        pickSsoQueryParams(ssoQueryParams),
        projectId,
        flowId,
      );
    }

    let startScreenId: string;
    let startScreenName: string;
    let conditionInteractionId: string;
    const abTestingKey = getABTestingKey();
    const { outboundAppId, outboundAppScopes } = this;
    const thirdPartyAppId =
      this.thirdPartyAppId || ssoQueryParams.thirdPartyAppId;
    const loginId = this.sdk.getLastUserLoginId();
    // Switching flows: turn tracking off before we know the new flow's setting,
    // so the previous flow's "on" cannot carry over while the config resolves.
    if (isChanged('flowId')) {
      this.setValidationTrackingEnabled(false);
    }
    const flowConfig = await this.getFlowConfig();
    this.#syncValidationTracking(flowConfig, executionId, isChanged);
    this.#isSameScreenUpdateDisabled = !!flowConfig.sameScreenUpdateDisabled;
    const projectConfig = await this.getProjectConfig();
    // resolve the locales preference list, otherwise the provided locale or the browser locale, against the flow target locales
    const resolvedLocale = resolveUserLocale(
      locale,
      locales,
      await this.getTargetLocales(),
    );
    // the locale reported to the server and to the screen: the entry picked from the locales preference list,
    // otherwise the provided locale or the full browser locale (all keep their region even when only their language part is a target locale)
    const userLocale = parseLocales(locales).length
      ? resolvedLocale.requestedLocale
      : getUserLocale(locale).locale;
    const flowVersions = Object.entries(projectConfig.flows || {}).reduce(
      // pass also current versions for all flows, it may be used as a part of the current flow
      (acc, [key, value]) => {
        acc[key] = value.version;
        return acc;
      },
      {} as Record<string, number>,
    );
    const redirectAuth =
      redirectAuthCallbackUrl && redirectAuthCodeChallenge
        ? {
            callbackUrl: redirectAuthCallbackUrl,
            codeChallenge: redirectAuthCodeChallenge,
            backupCallbackUri: redirectAuthBackupCallbackUri,
          }
        : undefined;
    const nativeOptions = this.nativeOptions
      ? {
          platform: this.nativeOptions.platform,
          bridgeVersion: this.nativeOptions.bridgeVersion,
          oauthProvider: this.nativeOptions.oauthProvider,
          oauthRedirect: this.nativeOptions.oauthRedirect,
          magicLinkRedirect: this.nativeOptions.magicLinkRedirect,
          ssoRedirect: this.nativeOptions.ssoRedirect,
          externalAuthRedirect: this.nativeOptions.externalAuthRedirect,
        }
      : undefined;
    let conditionComponentsConfig: ComponentsConfig = {};

    // if there is no execution id we should start a new flow
    if (!executionId) {
      clearInFlightLastAuth(this.loggerWrapper);
      const clientScripts = [
        ...(flowConfig.clientScripts || []),
        ...(flowConfig.sdkScripts || []),
      ];

      if (flowConfig.conditions) {
        let conditionScripts = [];
        ({
          startScreenId,
          conditionInteractionId,
          startScreenName,
          clientScripts: conditionScripts,
          componentsConfig: conditionComponentsConfig,
        } = calculateConditions(
          {
            loginId,
            code,
            token,
            abTestingKey,
            lastAuth: getLastAuth(loginId, this.loggerWrapper),
          },
          flowConfig.conditions,
        ));
        clientScripts.push(...(conditionScripts || []));
      } else if (flowConfig.condition) {
        ({ startScreenId, startScreenName, conditionInteractionId } =
          calculateCondition(flowConfig.condition, {
            loginId,
            code,
            token,
            abTestingKey,
            lastAuth: getLastAuth(loginId, this.loggerWrapper),
          }));
      } else {
        startScreenName = flowConfig.startScreenName;
        startScreenId = flowConfig.startScreenId;
      }

      // Which screen the config actually renders first is only known here: with
      // conditions, it is chosen above rather than read from the flow config.
      // Validation errors on that screen are held until the flow starts, so the
      // identity they carry has to be the resolved one.
      this.#startScreenId = startScreenId;
      this.#startScreenName = startScreenName;

      this.#sdkScriptsLoading = this.loadSdkScripts(clientScripts);
      if (flowConfig.fingerprintEnabled && flowConfig.fingerprintKey) {
        await ensureFingerprintIds(flowConfig.fingerprintKey, this.baseUrl);
      } else {
        clearFingerprintData();
      }

      // As an optimization - we want to show the first screen if it is possible
      if (
        !showFirstScreenOnExecutionInit(startScreenId, {
          ...ssoQueryParams,
          thirdPartyAppId,
        })
      ) {
        const sdkResp = await this.sdk.flow.start(
          flowId,
          {
            tenant,
            redirectAuth,
            ...ssoQueryParams,
            thirdPartyAppId,
            client: this.client,
            ...(redirectUrl && { redirectUrl }),
            lastAuth: getLastAuth(loginId, this.loggerWrapper),
            preview: this.preview,
            abTestingKey,
            locale: userLocale,
            nativeOptions,
            outboundAppId,
            outboundAppScopes,
          },
          conditionInteractionId,
          '',
          projectConfig.componentsVersion,
          flowVersions,
          {
            origin: this.#origin,
            ...this.#passkeyDomainInput,
            ...this.formConfigValues,
            ...(code ? { exchangeCode: code, idpInitiated: true } : {}),
            ...(ssoQueryParams.descopeIdpInitiated && { idpInitiated: true }),
            ...(token ? { token } : {}),
            ...(ssoQueryParams.oidcLoginHint
              ? { externalId: ssoQueryParams.oidcLoginHint }
              : {}),
          },
        );

        this.#handleSdkResponse(sdkResp);
        if (sdkResp?.data?.status !== 'completed') {
          this.flowState.update({ code: undefined, token: undefined });
        }
        return;
      }
    }

    this.loggerWrapper.debug(
      'Before popup postmessage send',
      JSON.stringify({
        isPopup,
        code,
        exchangeError,
        isCodeChanged: isChanged('code'),
        isExchangeErrorChanged: isChanged('exchangeError'),
      }),
    );
    if (
      isPopup &&
      ((isChanged('code') && code) ||
        (isChanged('exchangeError') && exchangeError))
    ) {
      // Sending data back from popup to opener (code / exchangeError)
      this.#notifyOpener(executionId, code, exchangeError);
      return;
    }

    // if there is a descope url param on the url its because the user clicked on email link or redirected back to the app
    // we should call next with the params
    if (
      executionId &&
      ((isChanged('token') && token) ||
        (isChanged('code') && code) ||
        (isChanged('exchangeError') && exchangeError))
    ) {
      const sdkResp = await this.sdk.flow.next(
        executionId,
        stepId,
        CUSTOM_INTERACTIONS.submit,
        flowConfig.version,
        projectConfig.componentsVersion,
        {
          token,
          exchangeCode: code,
          exchangeError,
          origin: this.#origin,
          ...this.#passkeyDomainInput,
        },
      );
      this.#handleSdkResponse(sdkResp);
      this.flowState.update({
        token: undefined,
        code: undefined,
        exchangeError: undefined,
      }); // should happen after handleSdkResponse, otherwise we will not have screen id on the next run
      return;
    }

    const samlProps = [
      'samlIdpResponseUrl',
      'samlIdpResponseSamlResponse',
      'samlIdpResponseRelayState',
    ];
    if (
      action === RESPONSE_ACTIONS.loadForm &&
      samlIdpResponseUrl &&
      samlProps.some((samlProp) => isChanged(samlProp))
    ) {
      if (this.#skipUnsafeNavigation(samlIdpResponseUrl)) return;
      if (!samlIdpResponseSamlResponse) {
        this.loggerWrapper.error('Did not get saml idp params data to load');
        return;
      }

      // Handle SAML IDP end of flow ("redirect like" by using html form with hidden params)
      injectSamlIdpForm(
        samlIdpResponseUrl,
        samlIdpResponseSamlResponse,
        samlIdpResponseRelayState || '',
        submitForm,
      ); // will redirect us to the saml acs url
    }

    const wsFedProps = [
      'wsFedIdpResponseUrl',
      'wsFedIdpResponseWresult',
      'wsFedIdpResponseWctx',
    ];
    if (
      action === RESPONSE_ACTIONS.loadForm &&
      wsFedIdpResponseUrl &&
      wsFedProps.some((wsFedProp) => isChanged(wsFedProp))
    ) {
      if (this.#skipUnsafeNavigation(wsFedIdpResponseUrl)) return;
      if (!wsFedIdpResponseWresult) {
        this.loggerWrapper.error('Did not get wsfed idp params data to load');
        return;
      }

      // Handle WS-Fed IDP end of flow ("redirect like" by using html form with hidden params)
      injectWsFedIdpForm(
        wsFedIdpResponseUrl,
        wsFedIdpResponseWresult,
        wsFedIdpResponseWctx || '',
        submitForm,
      ); // will redirect us to the wsfed reply url
    }

    if (
      action === RESPONSE_ACTIONS.redirect &&
      (isChanged('redirectTo') || isChanged('deferredRedirect'))
    ) {
      if (!redirectTo) {
        this.loggerWrapper.error('Did not get redirect url');
        return;
      }
      if (redirectTo === 'no-op') {
        // this is part of the state update mechanism that allows multiple clicks
        // on the same button on mobile devices
        return;
      }
      if (redirectAuthInitiator === 'android' && document.hidden) {
        // on android native flows, defer redirects until in foreground
        this.flowState.update({
          deferredRedirect: true,
        });
        return;
      }
      if (this.#skipUnsafeNavigation(redirectTo)) {
        this.flowState.update({ redirectTo: 'no-op' });
        return;
      }

      this.loggerWrapper.debug(`Redirect is popup ${redirectIsPopup}`);
      if (redirectIsPopup) {
        // this width is below the breakpoint of most providers
        this.loggerWrapper.debug('Opening redirect in popup');
        const popup = openCenteredPopup(redirectTo, '?', 598, 700);
        const usePostMessageFallback = this.shouldUsePopupPostMessage();
        // mark popup so sending side knows to use postMessage and what origin to send to
        if (usePostMessageFallback) {
          popup.name = `descope-wc|${window.location.origin}`;
        }
        this.loggerWrapper.debug(
          `Popup communication method: ${
            usePostMessageFallback ? 'postMessage' : 'BroadcastChannel'
          }`,
        );

        // whether the popup sent a response back (code or exchange error) before
        // it closed. if it did, the popup was NOT abandoned - so we should not
        // regenerate the risk token on close. this is a per-popup signal, kept
        // local on purpose (reading the global flowState.code would false-positive
        // after any earlier successful OAuth, since it is never cleared).
        let receivedCode = false;

        const onPostMessage = (event: MessageEvent) => {
          this.loggerWrapper.debug(
            'Received popup message',
            JSON.stringify(event.data),
          );
          // shouldUsePopupPostMessage already checked that popup-origin parses
          const expectedOrigin = usePostMessageFallback
            ? new URL(this.popupOrigin).origin
            : window.location.origin;

          if (event.origin !== expectedOrigin) {
            this.loggerWrapper.debug(
              `Ignoring message from unexpected origin. received: "${event.origin}", expected: "${expectedOrigin}"`,
            );
            return;
          }

          const { action: popupAction, data } = event.data || {};
          if (popupAction === 'code') {
            // a response came back (success code or exchange error) - the popup
            // completed, it was not abandoned.
            receivedCode = true;
            this.flowState.update({
              code: data.code,
              exchangeError: data.exchangeError,
            });
          }
        };

        let cleanup: () => void;

        this.loggerWrapper.debug('Starting popup closed detection');
        const intervalId = setInterval(() => {
          if (popup.closed) {
            this.loggerWrapper.debug(
              'Popup closed, dispatching popupclosed event',
            );
            clearInterval(intervalId);
            // mark whether the popup was abandoned (closed without sending a
            // response) so the close handler can regenerate the risk token.
            this.#dispatch('popupclosed', { abandoned: !receivedCode });

            this.loggerWrapper.debug('Cleaning up popup listeners');
            cleanup?.();
          }
        }, 1000);

        if (usePostMessageFallback) {
          window.addEventListener('message', onPostMessage);
          cleanup = () => {
            this.loggerWrapper.debug('Cleaning up popup postMessage listener');
            window.removeEventListener('message', onPostMessage);
          };
        } else {
          this.loggerWrapper.debug('Creating broadcast channel');
          const channel = new BroadcastChannel(executionId);
          channel.onmessage = onPostMessage;
          cleanup = () => {
            this.loggerWrapper.debug('Closing channel');
            channel.close();
          };
        }
      } else {
        // the final redirect back to the app ends an OIDC login, so its stored
        // context goes now, but only once the redirect passed validation. A magic
        // link page keeps its adopted context out of flow state, so it is passed in separately.
        this.#isLeavingPage = false;
        clearTimeout(this.#redirectUnlockTimeout);
        if (this.#isRedirectAllowed(redirectTo)) {
          clearSsoContextOnAppRedirect(
            redirectTo,
            getIdFromExecId(executionId),
            {
              ...this.adoptedSsoQueryParams,
              ...pickSsoQueryParams(ssoQueryParams),
            },
            projectId,
            flowId,
          );
          this.handleRedirect(redirectTo);
        }
        // otherwise a second response with the same url changes nothing and is not handled
        this.flowState.update({ redirectTo: 'no-op' });
        // unlock only if the page stays, e.g. a mobile webview opening the url in a browser tab
        if (this.#isLeavingPage) {
          this.#redirectUnlockTimeout = setTimeout(() => {
            this.#isLeavingPage = false;
            this.#dispatch('popupclosed', {});
          }, REDIRECT_UNLOCK_TIMEOUT_MS);
        } else {
          this.#dispatch('popupclosed', {});
        }
      }
      return;
    }

    if (
      action === RESPONSE_ACTIONS.webauthnCreate ||
      action === RESPONSE_ACTIONS.webauthnGet
    ) {
      if (!webauthnTransactionId || !webauthnOptions) {
        this.loggerWrapper.error(
          'Did not get webauthn transaction id or options',
        );
        return;
      }

      this.#conditionalUiAbortController?.abort();
      this.#conditionalUiAbortController = null;

      const outcome = await this.#runWebauthnCeremony(action, webauthnOptions);

      // Call next with the transactionId and the response or failure
      const sdkResp = await this.sdk.flow.next(
        executionId,
        stepId,
        CUSTOM_INTERACTIONS.submit,
        flowConfig.version,
        projectConfig.componentsVersion,
        {
          transactionId: webauthnTransactionId,
          ...outcome,
        },
      );
      this.#handleSdkResponse(sdkResp);
    }

    if (action === RESPONSE_ACTIONS.walletGet) {
      if (!walletTransactionId || !walletRequests?.length) {
        this.loggerWrapper.error(
          'Did not get wallet transaction id or requests',
        );
        return;
      }

      const outcome = await this.#runWalletRequest(walletRequests);
      const sdkResp = await this.sdk.flow.next(
        executionId,
        stepId,
        CUSTOM_INTERACTIONS.submit,
        flowConfig.version,
        projectConfig.componentsVersion,
        {
          transactionId: walletTransactionId,
          ...outcome,
        },
      );
      this.#handleSdkResponse(sdkResp);
    }

    if (action === RESPONSE_ACTIONS.nativeBridge) {
      // prepare a callback with the current flow state, and accept
      // the input to be a JSON, passed down from the native layer.
      // this function will be called as an async response to a 'bridge' event
      this.nativeCallbacks.complete = async (input: Record<string, any>) => {
        const sdkResp = await this.sdk.flow.next(
          executionId,
          stepId,
          CUSTOM_INTERACTIONS.submit,
          flowConfig.version,
          projectConfig.componentsVersion,
          input,
        );
        this.#handleSdkResponse(sdkResp);
      };
      // notify the bridging native layer that a native action is requested via 'bridge' event.
      // the response will be in the form of calling the 'nativeCallbacks.complete' callback via
      // the 'nativeResume' function.
      this.#nativeNotifyBridge(nativeResponseType, nativePayload);
      // since the native bridge takes over and will display cancelable modal UI
      // we want to reset the loading state of button components to prevent
      // endless loading state in case the user cancels the native UI
      setTimeout(() => {
        this.dispatchEvent(new Event('popupclosed'));
      }, 500);
      return;
    }

    if (isChanged('action') || isChanged('deferredPolling')) {
      this.#handlePollingResponse(
        executionId,
        stepId,
        flowConfig.version,
        projectConfig.componentsVersion,
      );
    }

    // if there is no screen id (possibly due to page refresh or no screen flow) we should get it from the server
    if (!screenId && !startScreenId) {
      this.loggerWrapper.warn('No screen was found to show');
      return;
    }

    const readyScreenId = startScreenId || screenId;

    // get the right filename according to the user locale and flow target locales
    const filenameWithLocale = resolvedLocale.available
      ? `${readyScreenId}-${resolvedLocale.locale}.html`
      : undefined;

    const {
      oidcLoginHint,
      oidcPrompt,
      oidcErrorRedirectUri,
      oidcResource,
      samlIdpUsername,
    } = ssoQueryParams;

    // generate step state update data
    const stepStateUpdate: Partial<StepState> = {
      direction: getAnimationDirection(stepId, prevState.stepId),
      screenState: {
        ...screenState,
        form: {
          ...this.formConfigValues,
          ...screenState?.form,
        },
        lastAuth: {
          loginId,
          name: this.sdk.getLastUserDisplayName() || loginId,
        },
        componentsConfig: {
          ...flowConfig.componentsConfig,
          ...conditionComponentsConfig,
          ...screenState?.componentsConfig,
        },
      },
      htmlFilename: `${readyScreenId}.html`,
      htmlLocaleFilename: filenameWithLocale,
      screenId: readyScreenId,
      stepName: currentState.stepName || startScreenName,
      samlIdpUsername,
      oidcLoginHint,
      oidcPrompt,
      oidcErrorRedirectUri,
      oidcResource,
      action,
      locale: userLocale,
    };

    const lastAuth = getLastAuth(loginId, this.loggerWrapper);

    // If there is a start screen id, next action should start the flow
    // But if any of the sso params are not empty, this optimization doesn't happen
    // because Descope may decide not to show the first screen (in cases like a user is already logged in) - this is more relevant for SSO scenarios
    if (
      showFirstScreenOnExecutionInit(startScreenId, {
        ...ssoQueryParams,
        thirdPartyAppId,
      })
    ) {
      stepStateUpdate.next = async (interactionId, inputs) => {
        const screenScripts = flowConfig?.clientScripts || [];
        await this.#runSdkScriptsModules(screenScripts);

        const res = await this.sdk.flow.start(
          flowId,
          {
            tenant,
            redirectAuth,
            ...ssoQueryParams,
            thirdPartyAppId,
            lastAuth,
            preview: this.preview,
            abTestingKey,
            client: this.client,
            ...(redirectUrl && { redirectUrl }),
            locale: userLocale,
            nativeOptions,
            outboundAppId,
            outboundAppScopes,
          },
          conditionInteractionId,
          interactionId,
          projectConfig.componentsVersion,
          flowVersions,
          {
            origin: this.#origin,
            ...this.#passkeyDomainInput,
            ...this.formConfigValues,
            ...this.getComponentsContext(),
            ...transformScreenInputs(inputs),
            ...(code && { exchangeCode: code, idpInitiated: true }),
            ...(ssoQueryParams.descopeIdpInitiated && { idpInitiated: true }),
            ...(token && { token }),
          },
          stepStateUpdate.next.isCustomScreen,
        );

        this.#handleSdkResponse(res);

        return res;
      };
    } else if (
      isChanged('projectId') ||
      isChanged('baseUrl') ||
      isChanged('executionId') ||
      isChanged('stepId')
    ) {
      stepStateUpdate.next = async (interactionId, input) => {
        const screenScripts = screenState?.clientScripts || [];
        await this.#runSdkScriptsModules(screenScripts);

        const res = await this.sdk.flow.next(
          executionId,
          stepId,
          interactionId,
          flowConfig.version,
          projectConfig.componentsVersion,
          {
            origin: this.#origin,
            ...this.#passkeyDomainInput,
            ...this.getComponentsContext(),
            ...transformScreenInputs(input),
          },
          stepStateUpdate.next.isCustomScreen,
        );

        this.#handleSdkResponse(res);

        return res;
      };
    }

    this.loggerWrapper.debug('Got a screen with id', stepStateUpdate.screenId);

    await this.#handleCustomScreen(stepStateUpdate);

    this.stepState.update(stepStateUpdate);
  }

  // non-navigable schemes and embedded credentials are always blocked. The origin
  // allowlist is opt-in: it applies only once allowedRedirectOrigins is set, and
  // then also permits the page origin and the redirect-url origin
  #isRedirectAllowed(redirectTo: string): boolean {
    let destination: URL;
    try {
      destination = new URL(redirectTo, window.location.href);
    } catch (e) {
      this.loggerWrapper.error('Blocked unsafe redirect URL');
      return false;
    }

    if (
      isUnsafeNavigationUrl(redirectTo) ||
      !!destination.username ||
      !!destination.password
    ) {
      this.loggerWrapper.error('Blocked unsafe redirect URL');
      return false;
    }

    if (
      !Array.isArray(this.allowedRedirectOrigins) ||
      !this.allowedRedirectOrigins.length
    ) {
      return true;
    }

    if (
      window.location.protocol === 'https:' &&
      destination.protocol !== 'https:'
    ) {
      this.loggerWrapper.error('Blocked unsafe redirect URL');
      return false;
    }

    let configuredOrigin: string | undefined;
    try {
      const configuredRedirect = this.redirectUrl;
      if (configuredRedirect) {
        const url = new URL(configuredRedirect, window.location.href);
        if (
          (url.protocol === 'https:' || url.protocol === 'http:') &&
          !url.username &&
          !url.password
        ) {
          configuredOrigin = url.origin;
        }
      }
    } catch (e) {
      // Ignore an invalid redirect-url; same-origin navigation remains safe.
    }
    // an opaque destination origin ("null") must never match an opaque page origin
    if (
      destination.origin === 'null' ||
      (destination.origin !== window.location.origin &&
        destination.origin !== configuredOrigin &&
        !this.allowedRedirectOrigins.includes(destination.origin))
    ) {
      this.loggerWrapper.error('Blocked redirect to untrusted origin');
      return false;
    }
    return true;
  }

  // this function is used to handle redirects in the web component
  // it can be overridden by the user to handle redirects in a custom way
  handleRedirect = (redirectTo: string) => {
    if (!this.#isRedirectAllowed(redirectTo)) return;
    // native webviews, custom app schemes and #fragment changes keep the current page
    const target = new URL(redirectTo, window.location.href);
    const isSameDocument =
      target.href.includes('#') &&
      target.href.split('#')[0] === window.location.href.split('#')[0];
    this.#isLeavingPage =
      !(window as any).descopeBridge &&
      /^https?:$/.test(target.protocol) &&
      !isSameDocument;
    window.location.assign(redirectTo);
  };

  // skips navigation to non-navigable schemes and resets the loading state
  #skipUnsafeNavigation = (url: string) => {
    if (!isUnsafeNavigationUrl(url)) return false;
    this.loggerWrapper.error('Blocked unsafe redirect URL');
    this.#dispatch('popupclosed', {});
    return true;
  };

  #toggleScreenVisibility = (isCustomScreen: boolean) => {
    if (isCustomScreen) {
      this.clearEmailVerification();
    }

    const toggleVisibility = () => {
      this.contentRootElement.classList.toggle('hidden', isCustomScreen);
      this.slotElement.classList.toggle('hidden', !isCustomScreen);
      if (isCustomScreen) {
        this.contentRootElement.innerHTML = '';
      }
    };

    if (isCustomScreen && this.contentRootElement.hasChildNodes()) {
      this.#handlePageSwitchTransition(toggleVisibility);
    } else {
      toggleVisibility();
    }
  };

  #handlePageSwitchTransition(onTransitionEnd: () => void) {
    const transitionEndHandler = () => {
      this.loggerWrapper.debug('page switch transition end');
      this.contentRootElement.classList.remove('fade-out');
      onTransitionEnd();
    };
    this.contentRootElement.addEventListener(
      'transitionend',
      transitionEndHandler,
      { once: true },
    );
    this.loggerWrapper.debug('page switch transition start');
    this.contentRootElement.classList.add('fade-out');
  }

  #handlePollingResponse = (
    executionId: string,
    stepId: string,
    flowVersion: number,
    componentsVersion: string,
    rescheduled: boolean = false,
  ) => {
    const pollingDefaultDelay = 2000;
    const pollingDefaultTimeout = 6000;
    const pollingThrottleDelay = 500;
    const pollingThrottleThreshold = 500;
    const pollingThrottleTimeout = 1000;
    const stopOnErrors = [
      FLOW_TIMED_OUT_ERROR_CODE,
      POLLING_STATUS_NOT_FOUND_ERROR_CODE,
      // A consumed/stale flow nonce (verified elsewhere or rotated) fails every
      // retry with no new nonce in the response, so retrying loops forever.
      NONCE_VALIDATION_ERROR_CODE,
    ];

    if (this.flowState.current.action === RESPONSE_ACTIONS.poll) {
      // on mobile/tablet devices, defer polling until in foreground to avoid throttling issues
      if (this.#isMobileOrTablet() && document.hidden) {
        this.logger.debug('polling - Deferring polling until in foreground');
        this.flowState.update({
          deferredPolling: true,
        });
        return;
      }

      // schedule next polling request for 2 seconds from now
      this.logger.debug('polling - Scheduling polling request');
      const scheduledAt = Date.now();
      const delay = rescheduled ? pollingThrottleDelay : pollingDefaultDelay;
      this.#pollingTimeout = setTimeout(async () => {
        this.logger.debug('polling - Calling next');

        const nextCall = this.sdk.flow.next(
          executionId,
          stepId,
          CUSTOM_INTERACTIONS.polling,
          flowVersion,
          componentsVersion,
          {},
        );

        // Try to detect whether the tab is being throttled when running in a mobile browser, specifically on iOS.
        // We check whether the tab seems to hidden and the polling callback was called much later than expected,
        // in which case we allow a much shorter timeout for the polling request. The reschedule check ensures
        // this cannot happen twice consecutively.
        const throttled =
          document.hidden &&
          !rescheduled &&
          Date.now() - scheduledAt > delay + pollingThrottleThreshold;
        if (throttled) {
          this.logger.debug('polling - The polling seems to be throttled');
        }

        let sdkResp: Awaited<typeof nextCall>;
        try {
          const timeout = throttled
            ? pollingThrottleTimeout
            : pollingDefaultTimeout;
          sdkResp = await timeoutPromise(timeout, nextCall);
        } catch (err) {
          this.logger.warn(
            `polling - The ${
              throttled ? 'throttled fetch' : 'fetch'
            } call timed out or was aborted`,
          );
          this.#handlePollingResponse(
            executionId,
            stepId,
            flowVersion,
            componentsVersion,
            throttled,
          );
          return;
        }

        if (sdkResp?.error?.errorCode === FETCH_EXCEPTION_ERROR_CODE) {
          this.logger.debug(
            'polling - Got a generic error due to exception in fetch call',
          );
          this.#handlePollingResponse(
            executionId,
            stepId,
            flowVersion,
            componentsVersion,
          );
          return;
        }

        this.logger.debug('polling - Got a response');
        if (sdkResp?.error) {
          this.logger.debug(
            'polling - Response has an error',
            JSON.stringify(sdkResp.error, null, 4),
          );
        }

        // we want to stop polling for some errors
        if (
          !sdkResp?.error?.errorCode ||
          !stopOnErrors.includes(sdkResp.error.errorCode)
        ) {
          // will poll again if needed
          // handleSdkResponse will clear the timeout if the response action is not polling response
          this.#handlePollingResponse(
            executionId,
            stepId,
            flowVersion,
            componentsVersion,
          );
        } else {
          this.logger.debug('polling - Stopping polling due to error');
        }

        this.#handleSdkResponse(sdkResp);
      }, delay);
    }
  };

  #resetPollingTimeout = () => {
    clearTimeout(this.#pollingTimeout);
    this.#pollingTimeout = null;
  };

  // Detect if running on a mobile device/tablet or in a native flow webview (mobile SDK)
  // eslint-disable-next-line class-methods-use-this
  #isMobileOrTablet = () =>
    !!(window as any).descopeBridge ||
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );

  #handleSdkResponse = (sdkResp: NextFnReturnPromiseValue) => {
    if (!sdkResp?.ok) {
      const defaultMessage = sdkResp?.response?.url;
      const defaultDescription = `${sdkResp?.response?.status} - ${sdkResp?.response?.statusText}`;

      this.#dispatch(
        'error',
        sdkResp?.error || {
          errorCode: FETCH_ERROR_RESPONSE_ERROR_CODE,
          errorDescription: defaultDescription,
          errorMessage: defaultMessage,
        },
      );

      this.loggerWrapper.error(
        sdkResp?.error?.errorDescription || defaultMessage,
        sdkResp?.error?.errorMessage || defaultDescription,
      );

      const errorCode = sdkResp?.error?.errorCode;
      if (
        (errorCode === FLOW_REQUESTED_IS_IN_OLD_VERSION_ERROR_CODE ||
          errorCode === FLOW_TIMED_OUT_ERROR_CODE ||
          errorCode === NONCE_VALIDATION_ERROR_CODE) &&
        this.isRestartOnError
      ) {
        this.#handleFlowRestart();
      }
      return;
    }

    sdkResp.data?.runnerLogs?.forEach((l) => {
      const { level, title, log } = l;
      if (level && this.loggerWrapper[level]) {
        this.loggerWrapper[level](title, log);
      } else {
        this.loggerWrapper.info(title, log);
      }
    });
    const errorText = sdkResp.data?.screen?.state?.errorText;
    if (sdkResp.data?.error) {
      this.loggerWrapper.error(
        `[${sdkResp.data.error.code}]: ${sdkResp.data.error.description}`,
        `${errorText ? `${errorText} - ` : ''}${sdkResp.data.error.message}`,
      );
    } else if (errorText) {
      this.loggerWrapper.error(errorText);
    }

    const { status, authInfo, lastAuth, action, openInNewTabUrl } =
      sdkResp.data;

    if (action !== RESPONSE_ACTIONS.poll) {
      this.#resetPollingTimeout();
    }

    if (status === 'completed') {
      if (this.storeLastAuthenticatedUser) {
        setLastAuth({
          ...lastAuth,
          lastUsedPerScreen: getInFlightLastUsedPerScreen(),
        });
      }
      clearInFlightLastAuth(this.loggerWrapper);
      const payload: FlowJWTResponse = { ...authInfo };
      // add flow output onto the jwt response itself, as opposed to changed the response object,
      // to avoid breaking existing functionality
      if (sdkResp.data.output && Object.keys(sdkResp.data.output).length > 0) {
        payload.flowOutput = sdkResp.data.output;
      }
      // A flow that completes on its first submit returns here before the
      // execution ever reaches flowState, so onFlowChange's hand-over never
      // runs. Do it here, or validation errors held from the start screen are
      // dropped when the component tears down.
      this.setValidationTrackingExecution(sdkResp.data.executionId);
      // the flow is done, so a stored OIDC context has served its purpose and
      // must not leak into an unrelated visit later in this tab.
      // Note: an OIDC flow does NOT reach here. It ends on the RESPONSE_ACTIONS
      // .redirect branch in onFlowChange with a non-completed status (measured
      // against the local stack, not assumed). That branch removes the entries
      // when the redirect goes back to the app (clearSsoContextOnAppRedirect).
      // Otherwise they expire: 10 minutes, or a day for OIDC with an error
      // redirect. That is safe because the backend deletes the state_id on
      // success, so a later restore of it cannot authorize anything, it only errors.
      clearSsoQueryParams(this.projectId, this.flowId);
      this.#dispatch('success', payload);
      return;
    }

    // setLastAuth writes to dls_last_auth from two places:
    //
    //   - Completion (above): saves once the user finishes logging in.
    //
    //   - Here (every non-completed response): a mid-flow snapshot so
    //     a future visit can pre-fill {authMethod, loginId} even if
    //     the user abandons this flow.
    //
    // Use case:
    //   user submits email@example.com → server responds with
    //   {loginId: 'email@example.com', authMethod: 'magicLink'} →
    //   user closes the tab. On the next visit the form pre-fills
    //   the email and shows magicLink, even though the flow never
    //   completed.
    //
    // The helper decides whether to write. requireLoginId=true tells
    // it to skip when loginId isn't set yet — without that guard, an
    // early-screen response could overwrite a prior user's saved
    // record with an auth-method-only entry that can't pre-fill
    // anything.
    if (this.storeLastAuthenticatedUser) {
      setLastAuth(lastAuth, true);
    }

    // we should not return here so the screen will be rendered
    if (openInNewTabUrl && isUnsafeNavigationUrl(openInNewTabUrl)) {
      this.loggerWrapper.warn(
        'Open in new tab skipped: unsupported URL scheme',
      );
    } else if (openInNewTabUrl) {
      window.open(openInNewTabUrl, '_blank');
    }

    const {
      executionId,
      stepId,
      stepName,
      screen,
      redirect,
      webauthn,
      wallet,
      error,
      samlIdpResponse,
      wsFedIdpResponse,
      nativeResponse,
    } = sdkResp.data;

    // this is used as a cache buster
    // we want to make sure the onScreenUpdate will be called after every next call even if the state was not changed
    const reqTimestamp = Date.now();

    if (action === RESPONSE_ACTIONS.poll) {
      // We only update action because the polling response action does not return extra information
      this.flowState.update({
        action,
        reqTimestamp,
      });
      return;
    }

    this.loggerWrapper.info(
      `Step "${stepName || `#${stepId}`}" is ${status}`,
      '',
      {
        screen,
        status,
        stepId,
        stepName,
        action,
        error,
      },
    );

    if (screen.state?.clientScripts) {
      this.#sdkScriptsLoading = this.loadSdkScripts(screen.state.clientScripts);
    }

    this.flowState.update({
      stepId,
      stepName,
      executionId,
      action,
      redirectTo: redirect?.url,
      redirectIsPopup: redirect?.isPopup,
      screenId: screen?.id,
      screenState: screen?.state,
      webauthnTransactionId: webauthn?.transactionId,
      webauthnOptions: webauthn?.options,
      walletTransactionId: wallet?.transactionId,
      walletRequests: wallet?.requests,
      samlIdpResponseUrl: samlIdpResponse?.url,
      samlIdpResponseSamlResponse: samlIdpResponse?.samlResponse,
      samlIdpResponseRelayState: samlIdpResponse?.relayState,
      wsFedIdpResponseUrl: wsFedIdpResponse?.url,
      wsFedIdpResponseWresult: wsFedIdpResponse?.wresult,
      wsFedIdpResponseWctx: wsFedIdpResponse?.wctx,
      nativeResponseType: nativeResponse?.type,
      nativePayload: nativeResponse?.payload,
      reqTimestamp,
    });
  };

  // we want to get the start params only if we don't have it already for this passkey domain
  #getWebauthnConditionalUiStartParams = withMemCache(
    async (passkeyDomain?: string) => {
      try {
        const startResp = await this.sdk.webauthn.signIn.start(
          '',
          window.location.origin,
          undefined,
          undefined,
          undefined,
          passkeyDomain,
        ); // when using conditional UI we need to call start without identifier
        if (!startResp.ok) {
          this.loggerWrapper.warn(
            'Webauthn start failed',
            startResp?.error?.errorMessage,
          );
        }
        return startResp.data;
      } catch (err) {
        this.loggerWrapper.warn('Webauthn start failed', err.message);
      }

      return undefined;
    },
  );

  /**
   * this is needed because Conditional UI does not work on all input names
   * we need to add a prefix to the input name so it will trigger the autocomplete dialog
   * but we want to remove it once the user starts typing because we want this field to be sent to the server with the correct name
   */

  // the names #handleConditionalUiInput gave the conditional UI input
  #conditionalUiName?: { orig: string; prefixed: string };

  // A reconciled screen keeps the live conditional UI input, so what this render
  // did on its clone (#handleConditionalUiInput) is done on the live input too: it
  // got the prefixed name from the clone, so give back the real name when it already
  // has a value, and listen for typing (conditional UI may have started only on this
  // render, so the live input may have no listener yet). Only the name we set is
  // touched: a field whose own name starts with the prefix stays
  #syncConditionalUiInput() {
    const { orig, prefixed } = this.#conditionalUiName || {};
    if (!prefixed) return;
    this.contentRootElement
      .querySelectorAll('[autocomplete="webauthn"]')
      .forEach((ele: HTMLInputElement) => {
        if (ele.getAttribute('name') !== prefixed) return;
        if (ele.value) ele.setAttribute('name', orig);
        this.#addRenderListener(ele, 'input', () =>
          ele.setAttribute('name', ele.value ? orig : prefixed),
        );
      });
  }

  #handleConditionalUiInput(inputEle: HTMLInputElement) {
    const ignoreList = ['email'];
    const origName = inputEle.getAttribute('name');

    if (!ignoreList.includes(origName)) {
      const conditionalUiSupportName = `${CONDITIONAL_UI_NAME_PREFIX}${origName}`;
      this.#conditionalUiName = {
        orig: origName,
        prefixed: conditionalUiSupportName,
      };

      // eslint-disable-next-line no-param-reassign
      inputEle.setAttribute('name', conditionalUiSupportName);

      inputEle.addEventListener('input', () => {
        // eslint-disable-next-line no-param-reassign
        inputEle.setAttribute(
          'name',
          inputEle.value ? origName : conditionalUiSupportName,
        );
      });
    }
  }

  async #handleWebauthnConditionalUi(fragment: DocumentFragment, next: NextFn) {
    this.#conditionalUiAbortController?.abort();

    const conditionalUiInput = fragment.querySelector(
      '*[autocomplete="webauthn"]',
    ) as HTMLInputElement;

    if (conditionalUiInput && (await isConditionalLoginSupported())) {
      const { options, transactionId } =
        (await this.#getWebauthnConditionalUiStartParams(this.passkeyDomain)) ||
        {};

      if (options && transactionId) {
        this.#handleConditionalUiInput(conditionalUiInput);

        // we need the abort controller so we can cancel the current webauthn session in case the user clicked on a webauthn button, and we need to start a new session
        this.#conditionalUiAbortController = new AbortController();

        // we should not wait for this fn, it will call next when the user uses his passkey on the input
        this.sdk.webauthn.helpers
          .conditional(options, this.#conditionalUiAbortController)
          .then(async (response) => {
            next(conditionalUiInput.id, {
              transactionId,
              response,
            });
          })
          .catch((err) => {
            if (err.name !== 'AbortError') {
              this.loggerWrapper.error('Conditional login failed', err.message);
            }
          });
      }
    }
  }

  #dispatchPageEvents({
    isFirstScreen,
    isCustomScreen,
    stepName,
  }: {
    isFirstScreen: boolean;
    isCustomScreen: boolean;
    stepName: string;
  }) {
    if (isFirstScreen) {
      // Dispatch when the first page is ready
      // So user can show a loader until his event is triggered
      this.#dispatch('ready', {});
    }

    if (!isCustomScreen) {
      this.#nativeAfterScreen(stepName);
    }

    this.#dispatch('page-updated', { screenName: stepName });
    this.#dispatch('screen-updated', { screenName: stepName });
  }

  async onStepChange(currentState: StepState, prevState: StepState) {
    const { htmlFilename, htmlLocaleFilename, next, screenState, screenId } =
      currentState;
    // left out of the subscription selector, so read them from the full state.
    // Read the error now: the user can dismiss it while the page loads below
    const {
      direction,
      screenState: { errorText, errorType } = {} as ScreenState,
    } = this.stepState.current;

    this.loggerWrapper.debug('Rendering a flow screen');

    this.clearEmailVerification();

    this.updateScreenUser(screenState?.user);

    const stepTemplate = document.createElement('template');
    stepTemplate.innerHTML = await this.getPageContent(
      htmlFilename,
      htmlLocaleFilename,
    );

    const clone = stepTemplate.content.cloneNode(true) as DocumentFragment;

    const loadDescopeUiComponents = this.loadDescopeUiComponents(stepTemplate);

    // we want to disable the webauthn buttons if it's not supported on the browser
    if (!this.sdk.webauthn.helpers.isSupported()) {
      disableWebauthnButtons(clone);
    } else {
      await this.#handleWebauthnConditionalUi(clone, next);
    }

    if (
      currentState.samlIdpUsername &&
      !screenState.form?.loginId &&
      !screenState.form?.email
    ) {
      if (!screenState.form) {
        screenState.form = {};
      }
      screenState.form.loginId = currentState.samlIdpUsername;
      screenState.form.email = currentState.samlIdpUsername;
    }

    updateTemplateFromScreenState(
      clone,
      screenState,
      this.formConfig,
      this.loggerWrapper,
    );

    // Apply on the fragment before mount so the first paint shows the right
    // state (otherwise the user briefly sees unhidden/enabled components).
    this.applyComponentsState(clone, screenState?.componentsState);

    // not awaited, so the nonce fetch does not delay the screen render
    this.startEmailVerification(clone);

    // set auto-detect attributes (country code from geo, lang from locale)
    const { geo } = (await this.getExecutionContext()) ?? {};
    setComponentsAutoDetectByGeo(clone, geo);
    setComponentsAutoDetectByLocale(clone, currentState.locale);

    const injectNextPage = async () => {
      await loadDescopeUiComponents;

      // put the totp and notp variable on the root element, which is the top level 'div' inside the shadowRoot
      const rootElement = this.contentRootElement;
      setTOTPVariable(rootElement, screenState?.totp?.image);

      setNOTPVariable(rootElement, screenState?.notp?.image);

      // set dynamic css variables that should be set at runtime
      setCssVars(rootElement, clone, screenState.cssVars, this.loggerWrapper);

      // remove the listeners the previous render added, so a screen that is
      // reconciled below does not get them twice (or with an outdated next)
      this.#renderAbortController?.abort();
      this.#renderAbortController = new AbortController();
      // read now: the timeout below can run after the next render has started
      const { signal } = this.#renderAbortController;

      // a failed attempt that returns the same screen updates the mounted screen in
      // place, so components keep what the user typed. Any other render, and a flow
      // whose config turns this off, replaces the screen
      const isSameScreenUpdate =
        prevState.htmlFilename === htmlFilename &&
        prevState.htmlLocaleFilename === htmlLocaleFilename &&
        !!(errorText || errorType) &&
        !this.#isSameScreenUpdateDisabled;
      trackRenderedNodes(clone);
      if (isSameScreenUpdate) {
        this.#restoreLastAuthBadge();
        this.clearRealtimeActions();
        reconcileScreen(rootElement, clone);
        // clearRealtimeActions may have undone what the server's state also asks
        // for, and reconcile writes only what changed since the previous render
        this.applyComponentsState(rootElement, screenState?.componentsState);
        this.#syncConditionalUiInput();
      } else {
        this.#lastAuthBadgeMove = undefined;
        rootElement.replaceChildren(clone);
      }

      // If before html url was empty, we deduce its the first time a screen is shown
      const isFirstScreen = !prevState.htmlFilename;

      // we need to wait for all components to render before we can set its value
      setTimeout(() => {
        this.#updateExternalInputs(isSameScreenUpdate);
        this.updateUsernameAnchor();

        if (this.validateOnBlur) {
          handleReportValidityOnBlur(
            rootElement,
            (input) =>
              this.trackValidationErrors([input], this.#currentFlowContext),
            signal,
          );
        }

        // we need to wait for all components to render before we can set its value
        updateScreenFromScreenState(rootElement, screenState);

        // Runs after updateScreenFromScreenState so the realtime layer reads the
        // populated .value / .checked properties rather than the unpopulated DOM
        // at mount — otherwise on screen N a form key carried over from screen
        // N-1 (e.g. `form.text`) reads as empty and conditions evaluate wrong.
        this.initRealtimeConditions(rootElement, screenState);

        this.#dispatchPageEvents({
          isFirstScreen,
          isCustomScreen: false,
          stepName: currentState.stepName,
        });

        handleAutoFocus(rootElement, this.autoFocus, isFirstScreen);

        this.#applyLastAuthBadge(screenId);
      });

      this.#hydrate(next, screenId);

      const loader = rootElement.querySelector(
        `[${ELEMENT_TYPE_ATTRIBUTE}="polling"]`,
      );
      if (loader) {
        // Loader component in the screen triggers polling interaction
        next(CUSTOM_INTERACTIONS.polling, {});
      }
    };

    // no animation
    if (!direction) {
      injectNextPage();
      return;
    }

    this.#handlePageSwitchTransition(injectNextPage);
  }

  // The start screen is rendered from config.json before the flow starts, so
  // the flow state has no screen id yet. Set in onFlowChange once conditions
  // have picked the screen, because #currentFlowContext is sync and cannot
  // resolve them itself.
  #startScreenId?: string;

  #renderAbortController?: AbortController;

  // from the flow config (sameScreenUpdateDisabled)
  #isSameScreenUpdateDisabled = false;

  // listen until the next render: a reconciled screen keeps its elements, so a
  // listener of an earlier render would run again, with that render's next
  #addRenderListener(ele: Element, type: string, listener: EventListener) {
    ele.addEventListener(type, listener, {
      signal: this.#renderAbortController?.signal,
    });
  }

  #startScreenName?: string;

  // Everything the validation-tracking mixin needs from a flow change, in one
  // place: whether this flow wants it, which screen the config renders first,
  // and the moment an execution finally exists to attribute held events to.
  #syncValidationTracking(
    flowConfig: FlowConfig,
    executionId: string,
    isChanged: IsChanged<FlowState>,
  ) {
    // Per-flow switch from config.json. Absent means off.
    this.setValidationTrackingEnabled(
      !!flowConfig.clientValidationTrackingEnabled,
    );
    // The start screen renders before the flow starts, so errors there are
    // held until an execution exists. This is that moment.
    if (executionId && isChanged('executionId')) {
      this.setValidationTrackingExecution(executionId);
    }
  }

  // Where a client-side validation event happened (passed to
  // trackValidationErrors at capture time). Validation only happens on screens,
  // so the screen is the location. Private: only this component reads it.
  //
  // screenName is the screen task's name - what the flow author sees on the
  // node and the end user sees as the screen. There is no separate screen-name
  // field in the model; config.json's startScreenName is the same task name.
  get #currentFlowContext() {
    const flow = this.flowState?.current;
    // With no live execution we are on the config-rendered start screen. The
    // flow state can still hold the previous screen here - a restart and a
    // flow-id change clear only executionId/stepId - so the config wins.
    if (!flow?.executionId) {
      return {
        executionId: undefined,
        screenId: this.#startScreenId ?? flow?.screenId,
        screenName:
          this.#startScreenName ??
          (this.stepState?.current?.stepName || flow?.stepName),
      };
    }
    return {
      executionId: flow.executionId,
      screenId: flow.screenId,
      screenName: this.stepState?.current?.stepName || flow.stepName,
    };
  }

  // sent wherever origin is sent, empty when unset so a flow drops the domain an earlier page named
  get #passkeyDomainInput() {
    return { passkeyDomain: this.passkeyDomain || '' };
  }

  get #origin() {
    return this.nativeOptions?.origin || window.location.origin;
  }

  #validateInputs() {
    let isValid = true;
    const invalidInputs: HTMLInputElement[] = [];
    Array.from(this.shadowRoot.querySelectorAll('*[name]'))
      .reverse()
      .forEach((input: HTMLInputElement) => {
        // We are hiding conditional components so we don't want to validate
        // them. The condition can target the input itself or a container
        // around it, so this looks up the tree as well as at the element.
        if (
          input.localName === 'slot' ||
          isHiddenByCondition(input, this.contentRootElement)
        ) {
          return;
        }
        input.reportValidity?.();
        // Collect from the validity reportValidity just computed - avoids an
        // extra checkValidity() call (and the extra `invalid` event it fires).
        if (input.validity && !input.validity.valid) {
          invalidInputs.push(input);
        }
        // Elements that carry a `name` but cannot validate (e.g. descope-enriched-text)
        // must not block the submit
        if (isValid) {
          isValid = input.checkValidity?.() ?? true;
        }
      });

    // Best-effort: report the fields that failed validation on submit.
    if (invalidInputs.length) {
      this.trackValidationErrors(invalidInputs, this.#currentFlowContext);
    }

    return isValid;
  }

  getInputs() {
    return Array.from(
      this.shadowRoot.querySelectorAll(
        `*:not(slot)[name]:not([${DESCOPE_ATTRIBUTE_EXCLUDE_FIELD}])`,
      ),
    ) as HTMLInputElement[];
  }

  async #getFormData() {
    const inputs = this.getInputs();

    // wait for all inputs
    const values = await Promise.all(
      inputs.map(async (input) => ({
        name: input.getAttribute('name'),
        value: input.value,
      })),
    );

    // Each input sends one value under its name. An input that needs to send more
    // (e.g. the login ID suggest sends impersonateTenantId with the picked login ID)
    // exposes them as `extraFormValues`, a { name: string } object merged into the
    // form. Values that aren't strings are ignored, and an extra value never replaces a
    // field another input (or an earlier extra value) already sends.
    const names = new Set(values.map(({ name }) => name));
    inputs.forEach((input) => {
      const { extraFormValues } = input as unknown as {
        extraFormValues?: unknown;
      };
      if (
        !extraFormValues ||
        typeof extraFormValues !== 'object' ||
        Array.isArray(extraFormValues)
      ) {
        return;
      }
      Object.entries(extraFormValues).forEach(([name, value]) => {
        if (typeof value !== 'string' || names.has(name)) return;
        names.add(name);
        values.push({ name, value });
      });
    });

    // reduce to object
    return values.reduce(
      (acc, val) => ({
        ...acc,
        [val.name]: val.value,
      }),
      {},
    );
  }

  #prevPageShowListener: ((e: PageTransitionEvent) => void) | null = null;

  // Returns a reset for the loading/disabled state, for the error path.
  #handleComponentsLoadingState(submitter: HTMLElement) {
    const enabledElements = Array.from(
      this.contentRootElement.querySelectorAll(
        ':not([disabled]), [disabled="false"]',
      ),
    ).filter((ele) => ele !== submitter);

    // Capture the current screen's client scripts NOW, at click time. If this
    // submit opens an OAuth popup, the redirect response overwrites screenState
    // (screenState.clientScripts becomes empty), so by the time the popup closes
    // we can no longer read them. We need them to regenerate the captcha token
    // if the popup is abandoned. The captcha is a screen-level clientScript
    // (screenState), not a flow-level one, so this is the only place it's still
    // available.
    const screenClientScripts =
      this.flowState.current?.screenState?.clientScripts || [];

    // left over when the user came back from a previous redirect
    clearTimeout(this.#redirectUnlockTimeout);
    this.#isLeavingPage = false;

    // Set in the click task - from the nextRequestStatus subscriber below they
    // land a task late and a second submit slips through. #handleSubmit reads
    // them back as its guard: the components only refuse a repeat via click(),
    // and these live on the screen, so they also cover the gap after next()
    // resolves, while the old screen is still mounted.
    submitter.setAttribute('loading', 'true');
    enabledElements.forEach((ele) => ele.setAttribute('disabled', 'true'));

    // reset the in-flight loading/disabled state set when the next request started
    const resetComponentsState = () => {
      submitter.removeAttribute('loading');
      enabledElements.forEach((ele) => {
        ele.removeAttribute('disabled');
      });
    };

    const restoreComponentsState = async (e?: Event) => {
      this.loggerWrapper.debug('Restoring components state');
      this.removeEventListener('popupclosed', restoreComponentsState);

      // Only a genuine web-popup-closed-without-response arms the refresh below;
      // no-event callers (pageshow, same-screen) fall through to today's path.
      const abandoned = (e as CustomEvent)?.detail?.abandoned === true;

      if (abandoned && screenClientScripts.length) {
        // The abandoned popup already spent the single-use captcha token, and a
        // popup returns a redirect (not a screen) so the usual screen-scripts
        // reload never runs - reusing that token would be rejected as "DUPE".
        // Reload the screen's clientScripts (only these, not sdkScripts) to mint
        // a fresh token, and gate the next submit on it via #sdkScriptsLoading
        // (assigned before re-enabling the button; wrapped so it never rejects).
        this.#sdkScriptsLoading = (async () => {
          try {
            await this.loadSdkScripts(screenClientScripts);
          } catch (err) {
            this.loggerWrapper.warn(
              'Failed to refresh client scripts on popup close',
              (err as Error)?.message,
            );
          }
        })();
        resetComponentsState();
        return;
      }

      // Re-enable first (before the awaited reload below) so the button never
      // stays stuck if getFlowConfig rejects.
      resetComponentsState();
      // if there are client scripts, we want to reload them
      const flowConfig = await this.getFlowConfig();
      const clientScripts = [
        ...(flowConfig.clientScripts || []),
        ...(flowConfig.sdkScripts || []),
      ];
      this.loadSdkScripts(clientScripts);
    };

    const handleScreenIdUpdates = () => {
      // we want to remove the previous pageshow listener to avoid multiple listeners
      window.removeEventListener('pageshow', this.#prevPageShowListener);

      this.#prevPageShowListener = (e) => {
        if (e.persisted) {
          window.removeEventListener('pageshow', this.#prevPageShowListener);
          clearTimeout(this.#redirectUnlockTimeout);
          this.logger.debug(
            'Page was loaded from cache, restoring components state',
          );
          restoreComponentsState();
        }
      };
      // we want to restore the components state when the page is shown from cache
      window.addEventListener('pageshow', this.#prevPageShowListener);

      // we want to restore the components state when the screenId is updated
      const unsubscribeScreenIdUpdates = this.stepState?.subscribe(
        (screenId, prevScreenId) => {
          // we want to restore components state only if we stay on the same screen
          // if we are rendering a new screen, the components state (disabled/loading) will remain until the new screen is rendered
          if (screenId === prevScreenId) {
            restoreComponentsState();
          }
          this.removeEventListener('popupclosed', restoreComponentsState);
          this.stepState.unsubscribe(unsubscribeScreenIdUpdates);
        },
        (state) => state.screenId,
        { forceUpdate: true },
      );
    };

    // we are listening to the next request status
    const unsubscribeNextRequestStatus = this.nextRequestStatus.subscribe(
      ({ isLoading }) => {
        if (isLoading) {
          // the loading/disabled attributes are already set, at click time
          this.addEventListener('popupclosed', restoreComponentsState, {
            once: true,
          });
        } else {
          this.nextRequestStatus.unsubscribe(unsubscribeNextRequestStatus);
          // If the flow completed successfully, no new screen will render to
          // clear the loading state. The element can stay mounted after that
          // (e.g. a settings page running a step-up flow), so reset the
          // in-flight loading/disabled state here directly.
          if (this.flowStatus === 'success') {
            this.removeEventListener('popupclosed', restoreComponentsState);
            resetComponentsState();
          } else {
            // when next request is done, we want to listen to screenId updates
            handleScreenIdUpdates();
          }
        }
      },
    );

    return resetComponentsState;
  }

  #updateExternalInputs(isSameScreenUpdate: boolean) {
    // we need to clear external inputs that were created previously, so each screen has only
    // the slotted inputs it needs. A reconciled screen keeps the inputs of the components it
    // kept (they have no inputs left to move), and drops those of the components it removed
    // or replaced, whose slots went with them
    if (isSameScreenUpdate) {
      const slots = new Set(
        Array.from(this.contentRootElement.querySelectorAll('slot'), (slot) =>
          slot.getAttribute('name'),
        ),
      );
      this.querySelectorAll(':scope > [data-hidden-input="true"]').forEach(
        (input) => {
          if (!slots.has(input.getAttribute('slot'))) input.remove();
        },
      );
    } else clearPreviousExternalInputs();

    const eles = this.contentRootElement.querySelectorAll(
      '[external-input="true"]',
    );
    eles.forEach((ele) => this.#handleExternalInputs(ele));
  }

  #handleExternalInputs(ele: Element) {
    if (!ele) {
      return;
    }

    const origInputs = ele.querySelectorAll('input');

    origInputs.forEach((inp) => {
      const targetSlot = inp.getAttribute('slot');
      const id = `input-${ele.id}-${targetSlot}`;

      const slot = document.createElement('slot');
      slot.setAttribute('name', id);
      slot.setAttribute('slot', targetSlot);

      ele.appendChild(slot);

      inp.setAttribute('slot', id);
      this.appendChild(inp);
    });
  }

  // we are wrapping this function with a leading debounce,
  // to prevent a scenario where we are calling it multiple times
  // this can caused by focusing on a button and pressing enter
  // in this case, the button will be clicked, but because we have the auto-submit mechanism
  // it will submit the form once again and we will end up with 2 identical calls for next
  #handleSubmit = leadingDebounce(
    async (submitter: HTMLElement, next: NextFn, screenId: string) => {
      if (
        submitter.getAttribute('loading') === 'true' ||
        submitter.getAttribute('disabled') === 'true'
      ) {
        this.loggerWrapper.debug('Submit already in flight, ignoring');
        return;
      }

      // Only on screens with live conditions: wait for the answer that is
      // still on its way. If it hides the clicked button, the screen changed
      // under the click, so do not submit.
      if (this.hasLiveConditions()) {
        await this.waitForPendingLiveConditions();
        // a second click may have passed the first check while we waited
        if (
          !submitter.isConnected ||
          submitter.getAttribute('loading') === 'true' ||
          submitter.getAttribute('disabled') === 'true' ||
          isHiddenByCondition(submitter, this.contentRootElement)
        ) {
          this.loggerWrapper.debug(
            'Submitter changed while waiting for live conditions, ignoring',
          );
          return;
        }
      }

      if (
        submitter.getAttribute('formnovalidate') === 'true' ||
        this.#validateInputs()
      ) {
        const submitterId = submitter?.getAttribute('id');
        this.#trackLastUsed(submitter, submitterId, screenId);

        const resetComponentsState =
          this.#handleComponentsLoadingState(submitter);

        try {
          const formData = await this.#getFormData();
          const eleDescopeAttrs = getElementDescopeAttributes(submitter);

          this.nextRequestStatus.update({ isLoading: true });

          const evpToken = await this.emailVerificationToken(submitter);

          const actionArgs = {
            ...eleDescopeAttrs,
            ...formData,
            // 'origin' is required to start webauthn. For now we'll add it to every request.
            // When running in a native flow in a Android app the webauthn authentication
            // is performed in the native app, so a custom origin needs to be injected
            // into the webauthn request data.
            origin: this.#origin,
            ...this.#passkeyDomainInput,
            ...(evpToken && { evpToken }),
          };

          const res = await next(submitterId, actionArgs);

          this.nextRequestStatus.update({ isLoading: false });

          this.captureLastSubmittedLoginId(formData, res?.data?.executionId);
          this.storeCredentials(formData);
        } catch (e) {
          // no new screen will render, so clear the loading state here
          resetComponentsState();
          this.nextRequestStatus.update({ isLoading: false });
          throw e;
        }
      }
    },
  );

  async #runSdkScriptsModules(screenScripts: ClientScript[]) {
    // ensure scripts are already loaded and if not, wait on the promise to get notified once loading completes
    if (this.#sdkScriptsLoading) {
      this.loggerWrapper.debug('Waiting for sdk scripts to load');
      const now = Date.now();
      await this.#sdkScriptsLoading;
      this.loggerWrapper.debug(
        'Sdk scripts loaded for',
        (Date.now() - now).toString(),
      );
    }

    // get all script modules and refresh them before form submission
    const sdkScriptsModules = this.loadSdkScriptsModules();

    // check which scripts are active on the current screen, this only affects the modules
    // for which present is implemented
    const screenScriptIds = screenScripts.map((s) => s.id);

    // eslint-disable-next-line no-restricted-syntax
    for (const module of sdkScriptsModules) {
      // only present modules that are part of the current screen
      if (!screenScriptIds.includes(module.id)) {
        continue; // eslint-disable-line no-continue
      }
      // only attempt to present modules that actually have a present function
      try {
        if (typeof module.present === 'function') {
          const completed = await module.present(); // eslint-disable-line no-await-in-loop
          if (!completed) {
            this.loggerWrapper.debug(`Sdk script ${module.id} was cancelled`);
          }
        }
      } catch (e) {
        // Ignore error and let the backend handle the lack of token
        this.loggerWrapper.error(
          `Failed to present ${module.id} script module`,
          e.message,
        );
      }
    }

    // Run all module refresh calls concurrently
    const promises: Promise<void>[] = [];

    // eslint-disable-next-line no-restricted-syntax
    for (const module of sdkScriptsModules) {
      // only attempt to refresh modules that actually have a refresh function
      if (typeof module.refresh === 'function') {
        promises.push(module.refresh());
      }
    }

    if (promises.length > 0) {
      try {
        // use timeout to prevent hanging if refresh takes too long
        await timeoutPromise(
          SDK_SCRIPTS_LOAD_TIMEOUT,
          Promise.all(promises),
          null,
        );
      } catch (e) {
        // ignore error and let the backend handle the lack of token
        this.loggerWrapper.error('Failed to refresh script module', e.message);
      }
    }
  }

  #addPasscodeAutoSubmitListeners(next: NextFn, screenId: string) {
    this.contentRootElement
      .querySelectorAll(`descope-passcode[data-auto-submit="true"]`)
      .forEach((passcode: HTMLInputElement) => {
        this.#addRenderListener(passcode, 'input', () => {
          const isValid = passcode.checkValidity?.();
          if (isValid) {
            this.#handleSubmit(passcode, next, screenId);
          }
        });
      });
  }

  // Per-click, per-screen tracker for the last-auth badge. Writes to a
  // separate in-flight key (not dls_last_auth) so abandoned flows can't
  // pollute the saved auth method, and so the data survives mid-flow
  // navigations (OAuth, magic link) without per-mechanism hooks. Merged
  // into dls_last_auth only on flow completion.
  // eslint-disable-next-line class-methods-use-this
  #trackLastUsed(
    submitter: HTMLElement,
    submitterId: string | null,
    screenId: string,
  ) {
    if (
      submitterId &&
      screenId &&
      submitter.getAttribute(DESCOPE_ATTRIBUTE_OPT_IN_LAST_USED) === 'true'
    ) {
      updateLastUsedPerScreen(screenId, submitterId, this.loggerWrapper);
    }
  }

  #applyLastAuthBadge(screenId: string) {
    const loginId = this.sdk.getLastUserLoginId();
    const componentId = getLastAuth(loginId, this.loggerWrapper)
      .lastUsedPerScreen?.[screenId];
    if (!componentId) return;

    const badgeEl = this.contentRootElement.querySelector(
      DESCOPE_LAST_AUTH_BADGE_COMPONENT,
    ) as any;
    const targetEl = this.contentRootElement.querySelector(
      `#${CSS.escape(componentId)}`,
    );
    if (!badgeEl || !targetEl) return;

    // mark where the badge was, so a reconciled screen can undo the move first
    const marker = document.createComment('last-auth-badge');
    badgeEl.before(marker);
    targetEl.replaceWith(badgeEl);
    badgeEl.appendChild(targetEl);
    this.#lastAuthBadgeMove = { badgeEl, targetEl, marker };
  }

  // what #applyLastAuthBadge moved on the mounted screen
  #lastAuthBadgeMove?: { badgeEl: Element; targetEl: Element; marker: Comment };

  // A reconciled screen is compared with the render, so put the badge and the
  // component it wraps back where the render placed them (the badge is applied
  // again after mount). Otherwise a container the badge left empty would look like
  // a component that replaced its children, and the badge would be lost
  #restoreLastAuthBadge() {
    const move = this.#lastAuthBadgeMove;
    this.#lastAuthBadgeMove = undefined;
    if (!move?.marker.isConnected || move.targetEl.parentNode !== move.badgeEl)
      return;
    move.badgeEl.replaceWith(move.targetEl);
    move.marker.replaceWith(move.badgeEl);
  }

  #hydrate(next: NextFn, screenId: string) {
    // hydrating the page
    // Adding event listeners to all buttons without the exclude attribute
    this.contentRootElement
      .querySelectorAll(
        `descope-button:not([${DESCOPE_ATTRIBUTE_EXCLUDE_NEXT_BUTTON}]), [data-type="button"]:not([${DESCOPE_ATTRIBUTE_EXCLUDE_NEXT_BUTTON}]`,
      )
      .forEach((button: HTMLButtonElement) => {
        // eslint-disable-next-line no-param-reassign
        button.onclick = () => {
          this.#handleSubmit(button, next, screenId);
        };
      });

    this.#addPasscodeAutoSubmitListeners(next, screenId);

    if (this.isDismissScreenErrorOnInput) {
      // listen to all input events in order to clear the global error state
      this.contentRootElement
        .querySelectorAll(`*[name]:not([${DESCOPE_ATTRIBUTE_EXCLUDE_FIELD}])`)
        .forEach((ele) => {
          this.#addRenderListener(ele, 'input', () => {
            this.stepState.update((state) => ({
              ...state,
              screenState: {
                ...state.screenState,
                errorText: '',
                errorType: '',
              },
            }));
          });
        });
    }
  }

  #dispatch(eventName: string, detail: any) {
    this.dispatchEvent(new CustomEvent(eventName, { detail }));
  }

  // Determine if we should use postMessage fallback (popup-origin attribute exists)
  protected shouldUsePopupPostMessage(): boolean {
    if (!this.popupOrigin) return false;
    try {
      // validate origin format. popup-origin is set by the app, not the popup, and
      // onPostMessage still accepts messages from that origin only
      // eslint-disable-next-line no-new
      new URL(this.popupOrigin);
    } catch {
      return false; // malformed origin -> ignore
    }
    return true;
  }

  // Notify opener with code/exchangeError using either BroadcastChannel or postMessage fallback
  #notifyOpener(executionId: string, code: string, exchangeError: string) {
    const [prefix, openerOrigin] = window.name?.split('|') || [];
    const requestsPostMessage = prefix === 'descope-wc' && !!openerOrigin;
    const targetOrigin = requestsPostMessage
      ? getTrustedPopupOpenerOrigin(openerOrigin)
      : undefined;
    if (requestsPostMessage && !targetOrigin) {
      this.loggerWrapper.warn(
        'Popup opener origin is not approved for this project, add it to the approved domains to send the OAuth result to it',
        openerOrigin,
      );
    }

    const message = { data: { code, exchangeError }, action: 'code' };

    // postMessage fallback: same-origin opener, or a cross-origin opener Descope attested
    if (targetOrigin) {
      this.loggerWrapper.debug(
        'Using postMessage fallback to notify opener in origin',
        targetOrigin,
      );
      try {
        window.opener.postMessage(message, targetOrigin);
      } catch (err) {
        this.loggerWrapper.error(
          'Failed to send postMessage fallback (likely COOP isolation)',
          (err as any)?.message,
        );
        // If blocked by COOP, log and leave the fallback channel untouched.
      }
    } else {
      // BroadcastChannel path (original behavior)
      this.loggerWrapper.debug('Creating popup channel', executionId);
      const channel = new BroadcastChannel(executionId);
      channel.postMessage(message);
      channel.close();
    }

    try {
      window.close();
    } catch (_) {
      /* ignore */
    }
  }
}

export default DescopeWc;
