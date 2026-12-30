import { InboundAppsListDriver } from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  withMemCache,
} from '@descope/sdk-helpers';
import { loggerMixin } from '@descope/sdk-mixins';
import {
  getConsentsList,
  getConsentsListError,
} from '../../../state/selectors';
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

      updateConsentsList = withMemCache((data) => {
        this.consentsList.data = data;
      });

      async onWidgetRootReady() {
        this.consentsList = new InboundAppsListDriver(
          () => this.shadowRoot?.querySelector('descope-inbound-apps'),
          { logger: this.logger },
        );
        this.consentsList.hideEmptyState();

        await super.onWidgetRootReady?.();

        if (this.consentsList.isExists) {
          if (this.consentsList.revokeFlowId)
            this.consentsList.setAllowRevoke();
          await this.actions.searchConsents();
          this.updateConsentsList(getConsentsList(this.state));
          if (!getConsentsListError(this.state))
            this.consentsList.showEmptyState();

          this.#revokeRunner = this.createFlowRunner({
            dataId: 'inbound-apps-revoke-consent',
            flowId: this.consentsList.revokeFlowId,
            presetContent: false,
            onSuccess: () => this.actions.searchConsents(),
          });

          this.consentsList.onRevokeClick(({ id }) => {
            this.#revokeRunner?.open({ thirdPartyAppId: id });
          });

          this.subscribe(this.updateConsentsList.bind(this), getConsentsList);
        }
      }
    },
);
