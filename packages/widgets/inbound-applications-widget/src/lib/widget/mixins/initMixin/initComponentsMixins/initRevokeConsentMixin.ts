import {
  FlowButtonDriver,
  FlowDriver,
  ModalDriver,
} from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  withMemCache,
} from '@descope/sdk-helpers';
import {
  flowInputMixin,
  flowModalMixin,
  localeMixin,
  loggerMixin,
} from '@descope/sdk-mixins';
import {
  getCanRevokeSelectedConsent,
  getRawConsentsList,
  getSelectedConsent,
} from '../../../state/selectors';
import { flowSyncThemeMixin } from '../../flowSyncThemeMixin';
import { stateManagementMixin } from '../../stateManagementMixin';
import { initWidgetRootMixin } from './initWidgetRootMixin';

const DEFAULT_REVOKE_FLOW_ID = 'inbound-apps-revoke-consent';

export const initRevokeConsentMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class InitRevokeConsentMixinClass extends compose(
      localeMixin,
      flowSyncThemeMixin,
      stateManagementMixin,
      flowModalMixin,
      flowInputMixin,
      loggerMixin,
      initWidgetRootMixin,
    )(superclass) {
      revokeButton: FlowButtonDriver;

      #revokeModal: ModalDriver;

      #revokeFlow: FlowDriver;

      #removePageUpdatedListener: (() => void) | null = null;

      #initRevokeModal() {
        this.#revokeModal = this.createFlowModal({
          'data-id': 'inbound-apps-revoke-consent',
        });
        this.#revokeModal.afterClose = () => {
          this.#removePageUpdatedListener?.();
          this.#removePageUpdatedListener = null;
        };
        this.#revokeFlow = new FlowDriver(
          () => this.#revokeModal.ele?.querySelector('descope-wc'),
          { logger: this.logger },
        );
        this.syncFlowTheme(this.#revokeFlow);
      }

      #openRevokeModalOnFirstPage() {
        this.#removePageUpdatedListener = this.#revokeFlow.onPageUpdated(() => {
          this.#revokeModal.open();
          this.#removePageUpdatedListener?.();
          this.#removePageUpdatedListener = null;
        });
      }

      async #onRevokeFlowSuccess(consentId: string, appId: string) {
        this.#revokeModal.close();
        await this.actions.searchConsents();
        const consentAfterFlow = getRawConsentsList(this.state).find(
          (consent) => consent.id === consentId,
        );
        if (!consentAfterFlow || consentAfterFlow.blocked) {
          this.dispatchEvent(new CustomEvent('revoke', { detail: { appId } }));
        }
      }

      #startRevokeFlow() {
        const consent = getSelectedConsent(this.state);
        if (!consent) return;

        this.#revokeModal.setContent(
          this.createFlowTemplate({
            flowId: this.revokeButton.flowId || DEFAULT_REVOKE_FLOW_ID,
            lazyStart: false,
            thirdPartyAppId: consent.appId,
          }),
        );
        this.#openRevokeModalOnFirstPage();
        this.#revokeFlow.onSuccess(() =>
          this.#onRevokeFlowSuccess(consent.id, consent.appId),
        );
      }

      #onCanRevokeUpdate = withMemCache((canRevoke: boolean) => {
        if (canRevoke) {
          this.revokeButton.enable();
        } else {
          this.revokeButton.disable();
        }
      });

      async onWidgetRootReady() {
        await super.onWidgetRootReady?.();

        this.#initRevokeModal();
        this.revokeButton = new FlowButtonDriver(
          this.shadowRoot?.querySelector('[data-id="revoke-consent"]'),
          { logger: this.logger },
        );
        this.revokeButton.onClick(() => this.#startRevokeFlow());
        this.#onCanRevokeUpdate(getCanRevokeSelectedConsent(this.state));
        this.subscribe(
          this.#onCanRevokeUpdate.bind(this),
          getCanRevokeSelectedConsent,
        );
      }
    },
);
