import { InboundAppsListDriver } from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  escapeHtml,
  withMemCache,
} from '@descope/sdk-helpers';
import { loggerMixin } from '@descope/sdk-mixins';
import { getConsentsList, getRawConsentsList } from '../../../state/selectors';
import { flowRunnerMixin, FlowRunner } from '../../flowRunnerMixin';
import { stateManagementMixin } from '../../stateManagementMixin';
import { initWidgetRootMixin } from './initWidgetRootMixin';

export const initInboundAppsMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class InboundAppsMixinClass extends compose(
      stateManagementMixin,
      loggerMixin,
      initWidgetRootMixin,
      flowRunnerMixin,
    )(superclass) {
      consentsList: InboundAppsListDriver;

      #revokeRunner: FlowRunner | undefined;

      #revokedApp: { id: string; name: string } | undefined;

      async #refreshAfterRevoke() {
        await this.actions.searchConsents();
        const revokedApp = this.#revokedApp;
        if (
          revokedApp &&
          !getRawConsentsList(this.state).some(
            ({ appId }) => appId === revokedApp.id,
          )
        ) {
          this.#revokedApp = undefined;
          this.actions.addSuccessNotification(
            `Access for ${escapeHtml(revokedApp.name)} was revoked`,
          );
        }
      }

      updateConsentsList = withMemCache((data) => {
        this.consentsList.data = data;
      });

      async onWidgetRootReady() {
        await super.onWidgetRootReady?.();

        this.consentsList = new InboundAppsListDriver(
          () => this.shadowRoot?.querySelector('descope-inbound-apps'),
          { logger: this.logger },
        );

        if (this.consentsList.isExists) {
          if (!this.consentsList.revokeFlowId) this.consentsList.setReadonly();
          await this.actions.searchConsents();
          this.updateConsentsList(getConsentsList(this.state));

          this.#revokeRunner = this.createFlowRunner({
            dataId: 'inbound-apps-revoke-consent',
            flowId: this.consentsList.revokeFlowId,
            presetContent: false,
            onSuccess: () => this.#refreshAfterRevoke(),
          });

          this.consentsList.onRevokeClick(({ id }) => {
            const row = getConsentsList(this.state).find(
              ({ appId }) => appId === id,
            );
            this.#revokedApp = { id, name: row?.appName || id };
            this.#revokeRunner?.open({ thirdPartyAppId: id });
          });

          this.subscribe(this.updateConsentsList.bind(this), getConsentsList);
        }
      }
    },
);
