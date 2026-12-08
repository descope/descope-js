import {
  compose,
  createSingletonMixin,
  createTemplate,
} from '@descope/sdk-helpers';
import {
  createFetchWidgetPagesMixin,
  descopeUiMixin,
  initElementMixin,
  initLifecycleMixin,
  loggerMixin,
} from '@descope/sdk-mixins';
import { stateManagementMixin } from '../../stateManagementMixin';

const WIDGET_PAGES_BASE_DIR = 'inbound-applications-widget';

export const initWidgetRootMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    class InitWidgetRootMixinClass extends compose(
      loggerMixin,
      initLifecycleMixin,
      descopeUiMixin,
      initElementMixin,
      createFetchWidgetPagesMixin(WIDGET_PAGES_BASE_DIR),
      stateManagementMixin,
    )(superclass) {
      async #initWidgetRoot() {
        const template = createTemplate(
          await this.fetchWidgetPage('root.html'),
        );
        await this.loadDescopeUiComponents(template);
        this.contentRootElement.append(template.content.cloneNode(true));
      }

      // eslint-disable-next-line class-methods-use-this, @typescript-eslint/no-empty-function
      async onWidgetRootReady() {}

      async init() {
        await super.init?.();
        try {
          await Promise.all([
            this.#initWidgetRoot(),
            this.actions.searchConsents(),
          ]);
          await this.onWidgetRootReady();
        } catch (err: unknown) {
          this.dispatchEvent(
            new CustomEvent('error', {
              detail: {
                code: (err as { code?: string })?.code,
                description: 'Widget failed to initialize',
                message:
                  (err as { message?: string })?.message ||
                  'Widget failed to initialize',
              },
            }),
          );
          throw err;
        }
        this.dispatchEvent(new CustomEvent('ready'));
      }
    },
);
