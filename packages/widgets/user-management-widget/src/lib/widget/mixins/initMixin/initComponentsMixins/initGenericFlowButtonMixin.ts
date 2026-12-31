import {
  GenericFlowButtonDriver,
  FlowDriver,
  ModalDriver,
} from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  withMemCache,
} from '@descope/sdk-helpers';
import {
  localeMixin,
  formMixin,
  loggerMixin,
  flowModalMixin,
  flowInputMixin,
} from '@descope/sdk-mixins';
import { flowSyncThemeMixin } from '../../flowSyncThemeMixin';
import { initWidgetRootMixin } from './initWidgetRootMixin';
import { stateManagementMixin } from '../../stateManagementMixin';
import {
  getSelectedUsersAllIds,
  getSelectedUsersLoginIds,
  getSelectedUsersRolesList,
  getSelectedUsersUserIds,
} from '../../../state/selectors';

// Same blocklist as the web component's isUnsafeNavigationUrl and auth
// hosting's getSafeRedirectUrl (not exported, so mirrored here)
const UNSAFE_PROTOCOLS = [
  // eslint-disable-next-line no-script-url
  'javascript:',
  'data:',
  'vbscript:',
  'file:',
  'blob:',
];

// The flow's End can set `onSuccessRedirectUrl` (same output auth hosting
// honors). The backend approves it first; here only the schemes
// location.assign must never run are blocked, so approved custom app
// schemes (myapp://cb) are followed
export const getSuccessRedirectUrl = (e: CustomEvent): string | null => {
  const url = e?.detail?.flowOutput?.onSuccessRedirectUrl;
  if (typeof url !== 'string' || !url) return null;
  try {
    // browsers drop leading control chars and inner tab/newline
    const cleaned = url
      // eslint-disable-next-line no-control-regex
      .replace(/^[\u0000-\u0020]+/, '')
      .replace(/[\t\n\r]/g, '');
    const { protocol } = new URL(cleaned, window.location.href);
    return UNSAFE_PROTOCOLS.includes(protocol.toLowerCase()) ? null : url;
  } catch {
    return null;
  }
};

// An http(s) redirect replaces the page; a custom app scheme hands off to the
// app (or does nothing without a handler) and the widget stays on screen
export const leavesPage = (url: string): boolean => {
  try {
    const { protocol } = new URL(url, window.location.href);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
};

export const initGenericFlowButtonMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class InitGenericFlowButtonMixinClass extends compose(
      localeMixin,
      flowSyncThemeMixin,
      stateManagementMixin,
      flowModalMixin,
      loggerMixin,
      formMixin,
      initWidgetRootMixin,
      flowInputMixin,
    )(superclass) {
      #modal: ModalDriver;

      #flow: FlowDriver;

      #flowButtons: GenericFlowButtonDriver[] = [];

      #modalCallback: (() => void) | null = null;

      #removePageUpdatedCallback: (() => void) | null = null;

      #initComponents(ele: Element) {
        const button = new GenericFlowButtonDriver(ele, {
          logger: this.logger,
        });
        button.onClick(() => {
          this.#initModalContent(button.flowId);
        });
        this.subscribe(
          this.#onIsUserSelectedUpdate.bind(this),
          getSelectedUsersLoginIds,
        );
        this.#flowButtons.push(button);
      }

      #initFlowButtons() {
        const eles = this.shadowRoot?.querySelectorAll(
          '[data-generic-flow-button-id]',
        );
        Array.from(eles).forEach((ele) => {
          this.#initComponents(ele);
        });
      }

      #initModal() {
        this.#modal = this.createFlowModal({ 'data-id': 'generic-flow-modal' });
        this.#modal.afterClose = () => {
          if (this.#modalCallback) {
            this.#removePageUpdatedCallback?.();
            this.#modalCallback = null;
          }
        };
        this.#flow = new FlowDriver(
          () => this.#modal.ele?.querySelector('descope-wc'),
          { logger: this.logger },
        );
        this.syncFlowTheme(this.#flow);
      }

      // eslint-disable-next-line class-methods-use-this
      #onModalNeeded() {
        this.#modal.open();
        this.#removePageUpdatedCallback?.();
      }

      #openModalIfNeeded(modal: ModalDriver, cbRef: () => void | null) {
        const cb = () => this.#onModalNeeded();
        // eslint-disable-next-line no-param-reassign
        cbRef = cb;
        this.#removePageUpdatedCallback = this.#flow.onPageUpdated(cbRef);
      }

      #initModalContent(flowId: string) {
        this.#modal.setContent(
          // this modal is built on click and opened once the flow renders a
          // page, so the flow has to start before the modal opens
          this.createFlowTemplate({
            flowId,
            lazyStart: false,
            // a button flow acts on the selected users, not on the admin, so
            // a session it returns (e.g. impersonation) must not replace theirs
            persistTokens: false,
            storeLastAuthenticatedUser: false,
            client: {
              userIds: getSelectedUsersUserIds(this.state),
              loginIds: getSelectedUsersAllIds(this.state),
              usersAndRoles: getSelectedUsersRolesList(this.state),
            },
            tenant: this.tenantId,
          }),
        );
        this.#openModalIfNeeded(this.#modal, this.#modalCallback);
        this.#flow.onSuccess((e: CustomEvent) => {
          this.#modal.close();
          const redirectUrl = getSuccessRedirectUrl(e);
          if (redirectUrl) {
            window.location.assign(redirectUrl);
            if (leavesPage(redirectUrl)) return;
          }
          this.actions.searchUsers();
        });
      }

      #onIsUserSelectedUpdate = withMemCache(
        (selectedUsers: ReturnType<typeof getSelectedUsersLoginIds>) => {
          this.#flowButtons.forEach((button) => {
            if (
              (button.enableMode === 'onlyOne' && selectedUsers.length === 1) ||
              (button.enableMode === 'oneOrMore' && selectedUsers.length > 0) ||
              button.enableMode === 'always'
            ) {
              button.enable();
            } else {
              button.disable();
            }
          });
        },
      );

      async onWidgetRootReady() {
        await super.onWidgetRootReady?.();
        this.#initModal();
        this.#initFlowButtons();
        this.#onIsUserSelectedUpdate(getSelectedUsersLoginIds(this.state));
      }
    },
);
