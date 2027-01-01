import { InboundAppsListDriver } from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  withMemCache,
} from '@descope/sdk-helpers';
import { localeMixin, loggerMixin } from '@descope/sdk-mixins';
import { getConsentsList } from '../../../state/selectors';
import { flowRunnerMixin, FlowRunner } from '../../flowRunnerMixin';
import { stateManagementMixin } from '../../stateManagementMixin';
import { initWidgetRootMixin } from './initWidgetRootMixin';

export const initInboundAppsMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class InboundAppsMixinClass extends compose(
      localeMixin,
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
        await super.onWidgetRootReady?.();

        this.consentsList = new InboundAppsListDriver(
          () => this.shadowRoot?.querySelector('descope-inbound-apps'),
          { logger: this.logger },
        );

        if (this.consentsList.isExists) {
          if (this.consentsList.revokeFlowId)
            this.consentsList.setAllowRevoke();
          await this.actions.searchConsents(this.locale);
          this.updateConsentsList(getConsentsList(this.state));

          this.#revokeRunner = this.createFlowRunner({
            dataId: 'inbound-apps-revoke-consent',
            flowId: this.consentsList.revokeFlowId,
            presetContent: false,
            onSuccess: () => this.actions.searchConsents(this.locale),
          });

          this.consentsList.onRevokeClick(({ id }) => {
            this.#revokeRunner?.open({ thirdPartyAppId: id });
          });

          this.subscribe(this.updateConsentsList.bind(this), getConsentsList);
        }
      }
    },
);
