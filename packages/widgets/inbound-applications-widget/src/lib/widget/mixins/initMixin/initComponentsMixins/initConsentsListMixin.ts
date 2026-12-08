import { InboundAppsListDriver } from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  withMemCache,
} from '@descope/sdk-helpers';
import { localeMixin, loggerMixin } from '@descope/sdk-mixins';
import { getConsentsList } from '../../../state/selectors';
import { State } from '../../../state/types';
import { stateManagementMixin } from '../../stateManagementMixin';
import { initWidgetRootMixin } from './initWidgetRootMixin';

export const initConsentsListMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class InitConsentsListMixinClass extends compose(
      localeMixin,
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
        const getLocalizedConsentsList = (state: State) =>
          getConsentsList(state, this.locale || undefined);
        this.#onConsentsListUpdate(getLocalizedConsentsList(this.state));
        this.subscribe(
          this.#onConsentsListUpdate.bind(this),
          getLocalizedConsentsList,
        );
      }
    },
);
