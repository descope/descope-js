import { GridDriver } from '@descope/sdk-component-drivers';
import {
  compose,
  createSingletonMixin,
  withMemCache,
} from '@descope/sdk-helpers';
import { loggerMixin } from '@descope/sdk-mixins';
import { getConsentsList } from '../../../state/selectors';
import { stateManagementMixin } from '../../stateManagementMixin';
import { initWidgetRootMixin } from './initWidgetRootMixin';

type ConsentRow = ReturnType<typeof getConsentsList>[number];

export const initConsentsTableMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class InitConsentsTableMixinClass extends compose(
      stateManagementMixin,
      loggerMixin,
      initWidgetRootMixin,
    )(superclass) {
      consentsTable: GridDriver<ConsentRow>;

      #initConsentsTable() {
        this.consentsTable = new GridDriver(
          this.shadowRoot?.querySelector('[data-id="consents-table"]'),
          { logger: this.logger },
        );
        this.consentsTable.onSelectedItemsChange((e) => {
          this.actions.setSelectedConsentsIds(
            e.detail.value.map(({ id }) => id),
          );
        });
      }

      #onConsentsListUpdate = withMemCache(
        (consentsList: ReturnType<typeof getConsentsList>) => {
          this.consentsTable.data = consentsList;
        },
      );

      async onWidgetRootReady() {
        await super.onWidgetRootReady?.();

        this.#initConsentsTable();
        this.#onConsentsListUpdate(getConsentsList(this.state));
        this.subscribe(this.#onConsentsListUpdate.bind(this), getConsentsList);
      }
    },
);
