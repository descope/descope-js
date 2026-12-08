import { InboundAppsListDriver } from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  withMemCache,
} from '@descope/sdk-helpers';
import { loggerMixin } from '@descope/sdk-mixins';
import { getConsentsList } from '../../../state/selectors';
import { stateManagementMixin } from '../../stateManagementMixin';
import { initWidgetRootMixin } from './initWidgetRootMixin';

export const initConsentsListMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class InitConsentsListMixinClass extends compose(
      stateManagementMixin,
      loggerMixin,
      initWidgetRootMixin,
    )(superclass) {
      consentsList: InboundAppsListDriver;

      #onConsentsListUpdate = withMemCache(
        (consentsList: ReturnType<typeof getConsentsList>) => {
          this.consentsList.data = consentsList;
        },
      );

      async onWidgetRootReady() {
        await super.onWidgetRootReady?.();

        this.consentsList = new InboundAppsListDriver(
          () => this.shadowRoot?.querySelector('descope-inbound-apps'),
          { logger: this.logger },
        );
        this.#onConsentsListUpdate(getConsentsList(this.state));
        this.subscribe(this.#onConsentsListUpdate.bind(this), getConsentsList);
      }
    },
);
