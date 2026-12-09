import { InboundAppsListDriver } from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  withMemCache,
} from '@descope/sdk-helpers';
import {
  localeMixin,
  loggerMixin,
  notificationsMixin,
} from '@descope/sdk-mixins';
import { CONSENTS_SEARCH_LIMIT } from '../../../api/sdk/createConsentsSdk';
import {
  getConsentsList,
  isConsentsListTruncated,
} from '../../../state/selectors';
import { State } from '../../../state/types';
import { stateManagementMixin } from '../../stateManagementMixin';
import { initWidgetRootMixin } from './initWidgetRootMixin';

export const initConsentsListMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class InitConsentsListMixinClass extends compose(
      localeMixin,
      stateManagementMixin,
      loggerMixin,
      notificationsMixin,
      initWidgetRootMixin,
    )(superclass) {
      consentsList: InboundAppsListDriver;

      #onConsentsListUpdate = withMemCache(
        (consentsList: ReturnType<typeof getConsentsList>) => {
          this.consentsList.data = consentsList;
        },
      );

      showErrorNotification(message: string) {
        const notification = this.createNotification({
          mode: 'error',
          duration: 0,
          'has-close-button': true,
          position: 'bottom-start',
          size: 'sm',
          'data-id': 'error-notification',
        });
        notification.setContent(message);
        notification.show();
      }

      showTruncationNotification(message: string) {
        const notification = this.createNotification({
          mode: 'success',
          duration: 0,
          'has-close-button': true,
          position: 'bottom-start',
          size: 'sm',
          'data-id': 'truncation-notification',
        });
        notification.setContent(message);
        notification.show();
      }

      #onConsentsListTruncated = withMemCache((isTruncated: boolean) => {
        if (isTruncated) {
          this.showTruncationNotification(
            `Showing the first ${CONSENTS_SEARCH_LIMIT} connected applications`,
          );
        }
      });

      #onConsentsListError = withMemCache((error: unknown) => {
        if (error) {
          this.showErrorNotification('Failed to load connected applications');
        }
      });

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
        const getConsentsListError = (state: State) => state.consentsList.error;
        this.#onConsentsListError(getConsentsListError(this.state));
        this.subscribe(
          this.#onConsentsListError.bind(this),
          getConsentsListError,
        );
        this.#onConsentsListTruncated(isConsentsListTruncated(this.state));
        this.subscribe(
          this.#onConsentsListTruncated.bind(this),
          isConsentsListTruncated,
        );
      }
    },
);
