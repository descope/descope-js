import { compose } from '@descope/sdk-helpers';
// eslint-disable-next-line import/no-duplicates
import { staticResourcesMixin } from '@descope/sdk-mixins/static-resources-mixin';
// eslint-disable-next-line import/no-duplicates
import { themeMixin } from '@descope/sdk-mixins/theme-mixin';
// eslint-disable-next-line import/no-duplicates
import { injectStyleMixin } from '@descope/sdk-mixins/inject-style-mixin';
// eslint-disable-next-line import/no-duplicates
import { telemetryMixin } from '@descope/sdk-mixins/telemetry-mixin';
import { createSdk, getSessionToken } from '@descope/web-js-sdk';
import type { FlowNextOptions, FlowStartOptions } from '@descope/web-js-sdk';
import {
  CONFIG_FILENAME,
  ELEMENTS_TO_IGNORE_ENTER_KEY_ON,
  FETCH_EXCEPTION_ERROR_CODE,
  PREV_VER_ASSETS_FOLDER,
} from '../constants';
import {
  camelCase,
  clearRunIdsFromUrl,
  fetchContent,
  getContentUrl,
  getRunIdsFromUrl,
  handleUrlParams,
  State,
  withRetry,
} from '../helpers';
import {
  extractNestedAttribute,
  transformFlowInputFormData,
} from '../helpers/flowInputs';
import { setCustomStorage } from '../helpers/storage';
import {
  createFooterComponentElement,
  FOOTER_ID,
  getFooterComponents,
} from '../helpers/footer';
import { IsChanged } from '../helpers/state';
import {
  formMountMixin,
  componentConditionsMixin,
  duplicateFlowWarningMixin,
  passwordManagerMixin,
  emailVerificationMixin,
  validationTrackingMixin,
} from '../mixins';
import {
  AutoFocusOptions,
  CustomStorage,
  DebuggerMessage,
  DebugState,
  DescopeUI,
  FlowConfig,
  FlowState,
  FlowStateUpdateFn,
  FlowStatus,
  ProjectConfiguration,
  SdkConfig,
  SSOQueryParams,
} from '../types';

// this is replaced in build time
declare const BUILD_VERSION: string;

const BaseClass = compose(
  themeMixin,
  staticResourcesMixin,
  formMountMixin,
  componentConditionsMixin,
  duplicateFlowWarningMixin,
  passwordManagerMixin,
  emailVerificationMixin,
  injectStyleMixin,
  telemetryMixin,
  validationTrackingMixin,
)(HTMLElement);

// this base class is responsible for WC initialization
class BaseDescopeWc extends BaseClass {
  static get observedAttributes() {
    return [
      'project-id',
      'flow-id',
      'base-url',
      'tenant',
      'locale',
      'debug',
      'storage-prefix',
      'preview',
      'redirect-url',
      'auto-focus',
      'store-last-authenticated-user',
      'refresh-cookie-name',
      'keep-last-authenticated-user-after-logout',
      'validate-on-blur',
      'send-session-token',
      'style-id',
    ];
  }

  sdkVersion = BUILD_VERSION;

  // this is a way for extending the sdk config from outside
  static sdkConfigOverrides: Partial<SdkConfig> = {
    baseHeaders: {
      'x-descope-sdk-name': 'web-component',
      'x-descope-sdk-version': BUILD_VERSION,
    },
  };

  #init = false;

  #customStorage: CustomStorage | undefined;

  // The OIDC context this page copied from the run its URL continues (see
  // handleUrlParams). Kept out of flow state, so this page renders and calls
  // `next` exactly as before. Only a flow restart reads it.
  #adoptedSsoQueryParams: Partial<SSOQueryParams> | null = null;

  protected get adoptedSsoQueryParams() {
    return this.#adoptedSsoQueryParams;
  }

  flowStatus: FlowStatus = 'initial';

  loggerWrapper = {
    error: (message: string, description = '') => {
      this.logger.error(message, description, new Error());
      this.#updateDebuggerMessages(message, description);
    },
    warn: (message: string, description = '') => {
      this.logger.warn(message, description);
    },
    info: (message: string, description = '', state: any = {}) => {
      this.logger.info(message, description, state);
    },
    debug: (message: string, description = '') => {
      this.logger.debug(message, description);
    },
  };

  #flowState = new State<FlowState>();

  // The claim token from the URL, sent once on the next flow start (see
  // takeClaimToken). Kept out of flow state: clearing it there notifies the
  // flow change handler, which can start a new run, and flow state is readable
  // from the host page.
  #claimToken: string | undefined;

  #debugState = new State<DebugState>();

  #componentsContext = {};

  getComponentsContext = () => this.#componentsContext;

  nextRequestStatus = new State<{ isLoading: boolean }>({ isLoading: false });

  rootElement: HTMLDivElement;

  contentRootElement: HTMLDivElement;

  slotElement: HTMLSlotElement;

  // generic host for Component UI elements shown below the flow (e.g. a
  // project notice), filled from config.json; empty and hidden by default
  footerElement: HTMLDivElement;

  #footerRenderId = 0;

  #debuggerEle: HTMLElement & {
    updateData: (data: DebuggerMessage | DebuggerMessage[]) => void;
  };

  #eventsCbRefs = {
    popstate: this.#syncStateIdFromUrl.bind(this),
    componentsContext: this.#handleComponentsContext.bind(this),
  };

  sdk: ReturnType<typeof createSdk>;

  #updateExecState: FlowStateUpdateFn;

  descopeUI: Promise<DescopeUI>;

  constructor(updateExecState: FlowStateUpdateFn) {
    super();
    this.#updateExecState = updateExecState;

    this.#initShadowDom();
  }

  #loadInitStyle() {
    this.injectStyle(`
    :host {
			width: 100%;
      display: block;
		}

		#root {
			height: 100%;
      display: flex;
      flex-direction: column;
		}

    #content-root {
      all: initial;
      transition: opacity 200ms ease-in-out;
    }

		#root[data-theme] {
			background-color: transparent;
		}

		.fade-out {
			opacity: 0.1!important;
		}

    .hidden {
      display: none;
    }

    /* the footer is a style-less host: no box of its own, so an empty footer
       never changes the flow layout, even when it is not hidden. Spacing and
       visuals belong to the component rendered inside it */
    #${FOOTER_ID} {
      all: initial;
      display: block;
    }

    #${FOOTER_ID}[hidden], #${FOOTER_ID}:empty {
      display: none !important;
    }
    `);
  }

  #initShadowDom() {
    this.#loadInitStyle();
    this.slotElement = document.createElement('slot');
    this.slotElement.classList.add('hidden');
    this.rootElement.appendChild(this.slotElement);

    this.footerElement = document.createElement('div');
    this.footerElement.id = FOOTER_ID;
    this.footerElement.hidden = true;
    this.rootElement.appendChild(this.footerElement);
  }

  // Renders the footer components listed in config.json. Projects without a
  // footer config never load anything here. Components the loaded Component UI
  // version does not have are skipped silently (older pinned versions), and any
  // failure leaves the footer empty: the footer must never break the flow.
  async #renderFooter() {
    this.#footerRenderId += 1;
    const renderId = this.#footerRenderId;
    const isStale = () => renderId !== this.#footerRenderId;

    const projectConfig = await this.getProjectConfig();
    const footerComponents = getFooterComponents(
      projectConfig?.footer?.components,
    );

    let elements: HTMLElement[] = [];
    if (footerComponents.length) {
      try {
        const descopeUI = await this.descopeUi;
        // only components the loaded Component UI provides (an element
        // defined on the page by anyone else is not enough)
        const supported = footerComponents.filter(
          ({ name }) => typeof descopeUI?.[name] === 'function',
        );
        await this.loadDescopeUiComponents(supported.map(({ name }) => name));
        elements = supported.map(createFooterComponentElement);
      } catch (e) {
        this.loggerWrapper.debug('Could not render footer', e?.message);
        elements = [];
      }
    }

    if (isStale()) return;

    this.footerElement.replaceChildren(...elements);
    this.footerElement.hidden = elements.length === 0;
  }

  get client() {
    try {
      return (JSON.parse(this.getAttribute('client')) || {}) as Record<
        string,
        any
      >;
    } catch (e) {
      return {};
    }
  }

  get redirectUrl() {
    return this.getAttribute('redirect-url') || undefined;
  }

  get debug() {
    return this.getAttribute('debug') === 'true';
  }

  get locale() {
    return this.getAttribute('locale') || undefined;
  }

  get autoFocus(): AutoFocusOptions {
    const res = this.getAttribute('auto-focus') ?? 'true';
    if (res === 'skipFirstScreen') {
      return res;
    }
    return res === 'true';
  }

  get validateOnBlur() {
    return this.getAttribute('validate-on-blur') === 'true';
  }

  get storeLastAuthenticatedUser() {
    const res = this.getAttribute('store-last-authenticated-user') ?? 'true';
    return res === 'true';
  }

  get refreshCookieName() {
    return this.getAttribute('refresh-cookie-name') || '';
  }

  get keepLastAuthenticatedUserAfterLogout() {
    const res = this.getAttribute('keep-last-authenticated-user-after-logout');
    return res === 'true';
  }

  get storagePrefix() {
    return this.getAttribute('storage-prefix') || '';
  }

  get sendSessionToken() {
    return this.getAttribute('send-session-token') === 'true';
  }

  get preview() {
    return !!this.getAttribute('preview');
  }

  get formConfig() {
    return transformFlowInputFormData(this.form);
  }

  get form() {
    return this.getAttribute('form');
  }

  get formConfigValues() {
    return extractNestedAttribute(this.formConfig, 'value');
  }

  get outboundAppId() {
    return this.getAttribute('outbound-app-id');
  }

  get outboundAppScopes() {
    try {
      const scopes = JSON.parse(this.getAttribute('outbound-app-scopes'));
      if (!scopes) return null;
      return scopes;
    } catch (err) {
      return null;
    }
  }

  get popupOrigin(): string | null {
    return this.getAttribute('popup-origin');
  }

  // grouped getter/setter for customStorage
  get customStorage(): CustomStorage | undefined {
    return this.#customStorage;
  }

  set customStorage(storage: CustomStorage | undefined) {
    if (storage && typeof storage.getItem !== 'function') {
      throw new Error('Custom storage must have a getItem method');
    }
    if (storage && typeof storage.setItem !== 'function') {
      throw new Error('Custom storage must have a setItem method');
    }
    if (storage && typeof storage.removeItem !== 'function') {
      throw new Error('Custom storage must have a removeItem method');
    }
    this.#customStorage = storage;
    setCustomStorage(storage);
  }

  #validateAttrs() {
    const optionalAttributes = [
      'base-url',
      'tenant',
      'locale',
      'debug',
      'redirect-url',
      'auto-focus',
      'store-last-authenticated-user',
      'refresh-cookie-name',
      'keep-last-authenticated-user-after-logout',
      'preview',
      'storage-prefix',
      'form',
      'client',
      'validate-on-blur',
      'send-session-token',
      'style-id',
      'outbound-app-id',
      'outbound-app-scopes',
      'theme-override',
    ];

    BaseDescopeWc.observedAttributes.forEach((attr: string) => {
      if (!optionalAttributes.includes(attr) && !this[camelCase(attr)])
        throw Error(`${attr} cannot be empty`);
    });
  }

  #syncStateIdFromUrl() {
    const { stepId, executionId } = getRunIdsFromUrl(this.flowId);
    // A url without run ids has no step to go to. This happens when routers
    // (e.g. single-spa) fire popstate for our own url cleanup, and resetting
    // here would restart the running flow
    if (!executionId) return;
    this.#flowState.update({ stepId, executionId });
  }

  #createSdk(projectId: string, baseUrl: string) {
    if (!createSdk || typeof createSdk !== 'function') {
      this.logger.error(
        'SDK was not loaded properly',
        createSdk,
        JSON.stringify(createSdk),
      );
    }
    const config: any = {
      // Use persist tokens options in order to add existing tokens in outgoing requests (if they exists)
      persistTokens: true,
      preview: this.preview,
      storagePrefix: this.storagePrefix,
      storeLastAuthenticatedUser: this.storeLastAuthenticatedUser,
      keepLastAuthenticatedUserAfterLogout:
        this.keepLastAuthenticatedUserAfterLogout,
      refreshCookieName: this.refreshCookieName,
      ...BaseDescopeWc.sdkConfigOverrides,
      projectId,
      baseUrl,
    };
    if (this.#customStorage) {
      config.customStorage = this.#customStorage;
    }

    this.sdk = createSdk(config);

    // Position of the `options` argument in core-js-sdk's flow calls:
    //   flow.start(flowId, options, conditionInteractionId, interactionId, componentsVersion, flowVersions, input, isCustomScreen)
    //   flow.next(executionId, stepId, interactionId, version, componentsVersion, input, isCustomScreen, options)
    // We rely on these positions staying fixed - core-js-sdk keeps them stable
    // for backwards compatibility, and new params are only appended at the end
    const flowOptionsArgIdx = { start: 1, next: 7 };

    // we are wrapping the next & start function so we can indicate the request status
    ['start', 'next'].forEach((key) => {
      const origFn = this.sdk.flow[key];
      const fnWithRetry = withRetry(origFn, 1000, 3);

      this.sdk.flow[key] = async (...args: Parameters<typeof origFn>) => {
        const callArgs = [...args] as Parameters<typeof origFn>;
        const optionsIdx = flowOptionsArgIdx[key];
        const options = this.#injectSessionJwt(callArgs[optionsIdx]);
        if (options !== undefined) {
          callArgs[optionsIdx] = options;
        }
        try {
          const resp = await fnWithRetry(...callArgs);
          return resp;
        } catch (e) {
          this.logger.error(`Error in sdk flow ${key} function`, e);
          // return a generic error object in case of an error
          return {
            error: {
              errorCode: FETCH_EXCEPTION_ERROR_CODE,
              errorDescription: e.toString(),
            },
          };
        }
      };
    });

    // While `lazy-start` is set, hold every flow start call until start() is
    // called. Wrapping the sdk fn holds all call sites at once, and sits outside
    // the wrapper above so the session JWT is read when the call is really sent.
    const startFn = this.sdk.flow.start;
    this.sdk.flow.start = async (
      ...args: Parameters<typeof startFn>
    ): ReturnType<typeof startFn> => {
      await this.#waitForStart();

      return startFn.apply(this.sdk.flow, args);
    };
  }

  // adds the current session JWT to a flow request options (opt-in via the
  // send-session-token attribute), so the flow can read its validated claims
  // through the sessionJwtClaims context key. Accepts only the flow start/next
  // options types and preserves the given type on return. The token is read
  // via the standalone helper - the wrapping SDKs (e.g. react-sdk) override
  // the inner sdk with persistTokens: false, so the instance getter is absent
  #injectSessionJwt<T extends FlowStartOptions | FlowNextOptions>(
    options?: T,
  ): T | undefined {
    if (!this.sendSessionToken) return options;
    const sessionToken = getSessionToken?.(this.storagePrefix);
    if (!sessionToken) return options;
    return { ...(options ?? {}), sessionJwt: sessionToken } as T;
  }

  async #onFlowChange(
    currentState: FlowState,
    _prevState: FlowState,
    isChanged: IsChanged<FlowState>,
  ) {
    const { projectId, baseUrl } = currentState;

    const shouldCreateSdkInstance =
      isChanged('projectId') || isChanged('baseUrl');

    if (shouldCreateSdkInstance) {
      if (!projectId) return;
      // Initialize the sdk when got a new project id
      this.#createSdk(projectId, baseUrl);
    }

    // update runtime state
    this.#updateExecState(currentState);
  }

  // Returns the claim token once and forgets it, so it goes out with a single
  // flow start whatever that start returns
  takeClaimToken() {
    const claimToken = this.#claimToken;
    this.#claimToken = undefined;
    return claimToken;
  }

  async #getIsFlowsVersionMismatch() {
    const config = await this.getConfig();

    return (
      'isMissingConfig' in config &&
      config.isMissingConfig &&
      (await this.#isPrevVerConfig())
    );
  }

  // we are not using fetchStaticResource here
  // because we do not want to use the fallbacks mechanism
  async #isPrevVerConfig() {
    const prevVerConfigUrl = getContentUrl({
      projectId: this.projectId,
      filename: CONFIG_FILENAME,
      assetsFolder: PREV_VER_ASSETS_FOLDER,
      baseUrl: this.baseStaticUrl,
    });
    try {
      await fetchContent(prevVerConfigUrl, 'json');
      return true;
    } catch (e) {
      return false;
    }
  }

  getConfig = async () => (await this.config) || { isMissingConfig: true };

  #handleComponentsContext(e: CustomEvent) {
    this.#componentsContext = { ...this.#componentsContext, ...e.detail };
  }

  // Holds the flow's start call, so a host can preload a flow (config,
  // components, first screen) without creating a flow execution - e.g. a modal
  // that builds its flow ahead of being opened. `start()` is then the only way
  // that flow starts.
  get lazyStart() {
    return this.getAttribute('lazy-start') === 'true';
  }

  #startGate: Promise<void> | undefined;

  #releaseStartGate: (() => void) | undefined;

  // resolves immediately unless `lazy-start` is set, in which case it waits for
  // start()
  #waitForStart(): Promise<void> {
    if (!this.lazyStart) return Promise.resolve();

    if (!this.#startGate) {
      this.#startGate = new Promise((resolve) => {
        this.#releaseStartGate = resolve;
      });
    }

    return this.#startGate;
  }

  // Start a flow rendered with `lazy-start`. Safe to call before the flow
  // reached the held start call - it then goes through on arrival. The gate is
  // latched open rather than re-armed, so a flow restart (e.g. restart-on-error)
  // is not left waiting for another call.
  start() {
    this.#releaseStartGate?.();
    this.#startGate = Promise.resolve();
  }

  get isRestartOnError() {
    return this.getAttribute('restart-on-error') === 'true';
  }

  async getExecutionContext() {
    const config = await this.getConfig();
    return 'executionContext' in config ? config.executionContext : undefined;
  }

  #disableDebugger() {
    this.#debuggerEle?.remove();
    this.#debuggerEle = null;
  }

  async #handleDebugMode({ isDebug }) {
    if (isDebug) {
      this.#debuggerEle = document.createElement(
        'descope-debugger',
      ) as HTMLElement & {
        updateData: (data: DebuggerMessage | DebuggerMessage[]) => void;
      };

      Object.assign(this.#debuggerEle.style, {
        position: 'fixed',
        top: '0',
        right: '0',
        height: '100vh',
        width: '100vw',
        pointerEvents: 'none',
        zIndex: 99999,
      });

      // we are importing the debugger dynamically so we won't load it when it's not needed
      await import('../debugger-wc');

      document.body.appendChild(this.#debuggerEle);
    } else {
      this.#disableDebugger();
    }
  }

  #updateDebuggerMessages(title: string, description: string) {
    if (title && this.debug)
      this.#debuggerEle?.updateData({ title, description });
  }

  async getProjectConfig(): Promise<ProjectConfiguration> {
    const config = await this.getConfig();
    return 'projectConfig' in config ? config.projectConfig : undefined;
  }

  async getFlowConfig(): Promise<FlowConfig> {
    const projectConfig = await this.getProjectConfig();

    const flowConfig =
      projectConfig?.flows?.[this.flowId] || ({} as FlowConfig);
    flowConfig.version ??= 0;
    return flowConfig;
  }

  async getTargetLocales() {
    const flowConfig = await this.getFlowConfig();
    return (flowConfig?.targetLocales || []).map((locale: string) =>
      locale.toLowerCase(),
    );
  }

  handleKeyPress() {
    this.logger.debug('Enable key press handler');
    // we want to simulate submit when the user presses Enter
    this.rootElement.onkeydown = (e) => {
      // the footer is not part of the screen form
      if (this.footerElement?.contains(e.target as Node)) return;

      // we do not want to submit the form if the focus is on a link element
      const isLinkEleFocused =
        !!this.shadowRoot.activeElement?.getAttribute('href');
      const isIgnoredElementFocused = ELEMENTS_TO_IGNORE_ENTER_KEY_ON.includes(
        this.shadowRoot.activeElement?.localName ?? '',
      );

      // a component that handled Enter itself (e.g. a toggle or a copy button) prevents its default
      if (
        e.key !== 'Enter' ||
        e.defaultPrevented ||
        isLinkEleFocused ||
        isIgnoredElementFocused
      )
        return;

      e.preventDefault();
      // buttons of the screen only, never a component rendered in the footer
      const buttons = Array.from(
        this.rootElement.querySelectorAll<HTMLButtonElement>('descope-button'),
      ).filter((button) => !this.footerElement?.contains(button));

      // in case there is a single button on the page, click on it
      if (
        buttons.length === 1 &&
        buttons[0].getAttribute('auto-submit') !== 'false'
      ) {
        buttons[0].click();
        return;
      }

      const autoSubmitButtons = Array.from(buttons).filter(
        (button) => button.getAttribute('auto-submit') === 'true',
      );
      if (autoSubmitButtons.length === 1) {
        autoSubmitButtons[0].click();
        return;
      }

      const genericButtons = Array.from(buttons).filter(
        (button) => button.getAttribute('data-type') === 'button',
      );

      // in case there is a single "generic" button on the page, click on it
      if (genericButtons.length === 1) {
        if (genericButtons[0].getAttribute('auto-submit') !== 'false') {
          genericButtons[0].click();
        }
      } else if (genericButtons.length === 0) {
        const ssoButtons = Array.from(buttons).filter(
          (button) => button.getAttribute('data-type') === 'sso',
        );

        // in case there is a single "sso" button on the page, click on it
        if (ssoButtons.length === 1) {
          if (ssoButtons[0].getAttribute('auto-submit') !== 'false') {
            ssoButtons[0].click();
          }
        }
      }
    };
  }

  disableKeyPressHandler() {
    this.logger.debug('Disable key press handler');
    this.rootElement.onkeydown = null;
  }

  async getComponentsVersion() {
    const config = await this.getConfig();
    const version =
      'projectConfig' in config ? config.projectConfig?.componentsVersion : {};

    if (version) return version;

    this.logger.error('Did not get components version, using latest version');

    return 'latest';
  }

  static descopeUI: any;

  async init() {
    this.flowStatus = 'loading';
    ['ready', 'error', 'success'].forEach((status: FlowStatus) =>
      this.addEventListener(status, () => {
        this.flowStatus = status;
      }),
    );

    await super.init?.();
    this.#debugState.subscribe(this.#handleDebugMode.bind(this));
    this.#debugState.update({ isDebug: this.debug });

    this.#validateAttrs();

    if (await this.#getIsFlowsVersionMismatch()) {
      this.loggerWrapper.error(
        'This SDK version does not support your flows version',
        'Make sure to upgrade your flows to the latest version or use an older SDK version',
      );

      return;
    }

    const config = await this.getConfig();
    if ('isMissingConfig' in config && config.isMissingConfig) {
      this.loggerWrapper.error(
        'Cannot get config file',
        'Make sure that your projectId & flowId are correct',
      );

      return;
    }

    const {
      executionId,
      stepId,
      token,
      claimToken,
      code,
      isPopup,
      exchangeError,
      redirectAuthCallbackUrl,
      redirectAuthBackupCallbackUri,
      redirectAuthCodeChallenge,
      redirectAuthInitiator,
      ssoQueryParams,
      adoptedSsoQueryParams,
    } = handleUrlParams(this.flowId, this.projectId, this.loggerWrapper);
    this.#claimToken = claimToken;
    this.#adoptedSsoQueryParams = adoptedSsoQueryParams ?? null;

    // we want to update the state when user clicks on back in the browser
    window.addEventListener('popstate', this.#eventsCbRefs.popstate);

    // adding event to listen to events coming from components (e.g. recaptcha risk token) that want to add data to the context
    // this data will be sent to the server on the next request
    window.addEventListener(
      'components-context',
      this.#eventsCbRefs.componentsContext,
    );

    this.#flowState.subscribe(this.#onFlowChange.bind(this));

    // not awaited, the footer must not delay the flow
    this.#renderFooter();
    // config is refetched after a reset (e.g. flow restart), so is the footer
    this.onReset('footer', () => {
      this.#renderFooter();
    });

    this.#flowState.update({
      projectId: this.projectId,
      flowId: this.flowId,
      baseUrl: this.baseUrl,
      tenant: this.tenantId,
      redirectUrl: this.redirectUrl,
      locale: this.locale,
      stepId,
      executionId,
      token,
      code,
      isPopup,
      exchangeError,
      redirectAuthCallbackUrl,
      redirectAuthBackupCallbackUri,
      redirectAuthCodeChallenge,
      redirectAuthInitiator,
      ...ssoQueryParams,
    });

    this.#init = true;
  }

  disconnectedCallback() {
    this.#flowState.unsubscribeAll();
    this.#debugState.unsubscribeAll();
    this.#disableDebugger();
    window.removeEventListener('popstate', this.#eventsCbRefs.popstate);
    window.removeEventListener(
      'components-context',
      this.#eventsCbRefs.componentsContext,
    );
    // Forward to the composed mixin chain so each mixin's
    // disconnectedCallback (e.g. componentConditionsMixin) gets to clean up.
    // Without this, mixin disconnectedCallbacks are dead code.
    super.disconnectedCallback?.();
  }

  attributeChangedCallback(
    attrName: string,
    oldValue: string,
    newValue: string,
  ) {
    // Forward to the composed mixin chain first so other mixins always receive
    // the callback, regardless of the early return below.
    super.attributeChangedCallback?.(attrName, oldValue, newValue);

    if (!this.shadowRoot.isConnected || !this.#init) return;

    if (
      oldValue !== newValue &&
      BaseDescopeWc.observedAttributes.includes(attrName)
    ) {
      this.#validateAttrs();

      const isInitialRun = oldValue === null;

      this.#flowState.update(({ stepId, executionId }) => {
        let newStepId = stepId;
        let newExecutionId = executionId;

        // If not initial run and we got a new project/flow, we want to restart the step
        if (!isInitialRun) {
          newExecutionId = null;
          newStepId = null;
          clearRunIdsFromUrl();
        }

        return {
          [camelCase(attrName)]: newValue,
          stepId: newStepId,
          executionId: newExecutionId,
        };
      });

      this.#debugState.update({ isDebug: this.debug });
    }
  }
}

export default BaseDescopeWc;
