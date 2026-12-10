import { InboundAppsListDriver } from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  withMemCache,
} from '@descope/sdk-helpers';
import { localeMixin, loggerMixin } from '@descope/sdk-mixins';
import { getConsentsList } from '../../../state/selectors';
import { State } from '../../../state/types';
import { flowRunnerMixin, FlowRunner } from '../../flowRunnerMixin';
import { stateManagementMixin } from '../../stateManagementMixin';
import { initWidgetRootMixin } from './initWidgetRootMixin';

const DEFAULT_REVOKE_FLOW_ID = 'inbound-apps-revoke-consent';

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

      #getLocalizedConsentsList = (state: State) =>
        getConsentsList(state, this.locale || undefined);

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
          await this.actions.searchConsents();
          this.updateConsentsList(this.#getLocalizedConsentsList(this.state));

          this.#revokeRunner = this.createFlowRunner({
            dataId: 'inbound-apps-revoke-consent',
            flowId: this.consentsList.revokeFlowId || DEFAULT_REVOKE_FLOW_ID,
            presetContent: false,
            onSuccess: () => this.actions.searchConsents(),
          });

          this.consentsList.onRevokeClick(
            ({ id }) => this.#revokeRunner?.open({ thirdPartyAppId: id }),
          );

          this.subscribe(
            this.updateConsentsList.bind(this),
            this.#getLocalizedConsentsList,
          );
        }
      }
    },
);
