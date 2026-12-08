import { FlowDriver, ModalDriver } from '@descope/sdk-component-drivers';
import { compose, createSingletonMixin } from '@descope/sdk-helpers';
import {
  flowInputMixin,
  flowModalMixin,
  localeMixin,
  loggerMixin,
} from '@descope/sdk-mixins';
import { getRawConsentsList } from '../../../state/selectors';
import { flowSyncThemeMixin } from '../../flowSyncThemeMixin';
import { stateManagementMixin } from '../../stateManagementMixin';
import { initConsentsListMixin } from './initConsentsListMixin';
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
      initConsentsListMixin,
    )(superclass) {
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

      async #onRevokeFlowSuccess(appId: string) {
        this.#revokeModal.close();
        await this.actions.searchConsents();
        const consentAfterFlow = getRawConsentsList(this.state).find(
          (consent) => consent.appId === appId,
        );
        if (!consentAfterFlow || consentAfterFlow.blocked) {
          this.dispatchEvent(new CustomEvent('revoke', { detail: { appId } }));
        }
      }

      #startRevokeFlow(appId: string) {
        this.#revokeModal.setContent(
          this.createFlowTemplate({
            flowId: this.consentsList.revokeFlowId || DEFAULT_REVOKE_FLOW_ID,
            lazyStart: false,
            thirdPartyAppId: appId,
          }),
        );
        this.#openRevokeModalOnFirstPage();
        this.#revokeFlow.onSuccess(() => this.#onRevokeFlowSuccess(appId));
      }

      async onWidgetRootReady() {
        await super.onWidgetRootReady?.();

        this.#initRevokeModal();
        this.consentsList.onRevokeClick(({ id }) => this.#startRevokeFlow(id));
      }
    },
);
