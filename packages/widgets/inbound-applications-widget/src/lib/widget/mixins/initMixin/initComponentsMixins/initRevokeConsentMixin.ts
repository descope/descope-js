import { FlowDriver, ModalDriver } from '@descope/sdk-component-drivers';
import { compose, createSingletonMixin } from '@descope/sdk-helpers';
import {
  flowInputMixin,
  flowModalMixin,
  localeMixin,
  loggerMixin,
} from '@descope/sdk-mixins';
import { getConsentsList, getRawConsentsList } from '../../../state/selectors';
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

      async #onRevokeFlowSuccess(appId: string, appIds: string[]) {
        this.#revokeModal.close();
        await this.actions.searchConsents();
        const consentsAfterFlow = getRawConsentsList(this.state).filter(
          (consent) => appIds.includes(consent.appId),
        );
        if (consentsAfterFlow.every((consent) => consent.blocked)) {
          this.dispatchEvent(
            new CustomEvent('revoke', { detail: { appId, appIds } }),
          );
        }
      }

      #startRevokeFlow(appId: string) {
        const appIds = getConsentsList(this.state).find(
          (row) => row.appId === appId,
        )?.appIds || [appId];
        this.#revokeModal.setContent(
          this.createFlowTemplate({
            flowId: this.consentsList.revokeFlowId || DEFAULT_REVOKE_FLOW_ID,
            lazyStart: false,
            thirdPartyAppId: appId,
          }),
        );
        this.#openRevokeModalOnFirstPage();
        this.#revokeFlow.onSuccess(() =>
          this.#onRevokeFlowSuccess(appId, appIds),
        );
        this.#revokeFlow.onError(() => this.#onRevokeFlowError());
      }

      #onRevokeFlowError() {
        this.#revokeModal.close();
        this.showErrorNotification('Failed to revoke access');
      }

      async onWidgetRootReady() {
        await super.onWidgetRootReady?.();

        this.#initRevokeModal();
        this.consentsList.onRevokeClick(({ id }) => this.#startRevokeFlow(id));
      }
    },
);
