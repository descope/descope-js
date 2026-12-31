/* eslint-disable import/prefer-default-export */
import { compose, createSingletonMixin } from '@descope/sdk-helpers';
import { injectStyleMixin } from '@descope/sdk-mixins/inject-style-mixin';
import {
  CLAIM_BANNER_COMPONENT,
  FOOTER_ID,
  getClaimBannerDocsUrl,
  getFooterComponentNames,
} from '../helpers/footer';
import type { DescopeUI, ProjectConfiguration } from '../types';

// What the mixin needs from its host. Defined as an interface (not imported)
// to avoid a circular dependency on BaseDescopeWc.
export interface FooterHost {
  rootElement: HTMLDivElement;
  descopeUi: Promise<DescopeUI>;
  loggerWrapper: { debug: (message: string, description?: string) => void };
  getProjectConfig: () => Promise<ProjectConfiguration>;
  loadDescopeUiComponents: (names: string[]) => Promise<unknown>;
  onReset: (sectionId: string, callback: () => void | Promise<void>) => void;
}

// the footer is a style-less host: no box of its own, so an empty footer
// never changes the flow layout, even when it is not hidden. Spacing and
// visuals belong to the component rendered inside it.
// Scoped to a direct child of #root (the SDK's own node, a sibling of
// #content-root) so a customer element with id="footer" is never matched
const FOOTER_STYLE = `
    #root > #${FOOTER_ID} {
      all: initial;
      display: block;
    }

    #root > #${FOOTER_ID}[hidden], #root > #${FOOTER_ID}:empty {
      display: none !important;
    }
    `;

/**
 * Host for Component UI elements shown below the flow (today the claim
 * banner), turned on from config.json; empty and hidden by default.
 */
export const footerMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) => {
    const BaseClass = compose(injectStyleMixin)(superclass);
    return class FooterMixinClass extends BaseClass {
      footerElement: HTMLDivElement;

      #footerRenderId = 0;

      get #host() {
        return this as unknown as FooterHost;
      }

      // appends the (empty, hidden) footer host to the root element
      mountFooter() {
        this.injectStyle(FOOTER_STYLE);
        this.footerElement = document.createElement('div');
        this.footerElement.id = FOOTER_ID;
        this.footerElement.hidden = true;
        this.#host.rootElement.appendChild(this.footerElement);
      }

      startFooter() {
        // not awaited, the footer must not delay the flow
        this.#renderFooter();
        // config is refetched after a reset (e.g. flow restart), so is the footer
        this.#host.onReset('footer', () => {
          this.#renderFooter();
        });
      }

      // Renders the footer components the config turns on (the claim banner).
      // Projects without them never load anything here. Components the loaded Component UI
      // version does not have are skipped silently (older pinned versions), and any
      // failure leaves the footer empty: the footer must never break the flow.
      async #renderFooter() {
        this.#footerRenderId += 1;
        const renderId = this.#footerRenderId;
        const isStale = () => renderId !== this.#footerRenderId;

        const projectConfig = await this.#host.getProjectConfig();
        const footerComponents = getFooterComponentNames(projectConfig);

        let elements: HTMLElement[] = [];
        if (footerComponents.length) {
          try {
            const descopeUI = await this.#host.descopeUi;
            // only components the loaded Component UI provides (an element
            // defined on the page by anyone else is not enough)
            const supported = footerComponents.filter(
              (name) => typeof descopeUI?.[name] === 'function',
            );
            await this.#host.loadDescopeUiComponents(supported);
            const docsUrl = getClaimBannerDocsUrl(projectConfig);
            elements = supported.map((name) => {
              const element = document.createElement(name);
              // the only config value passed on; a Component UI version
              // without the link ignores the attribute (text only banner)
              if (name === CLAIM_BANNER_COMPONENT && docsUrl) {
                element.setAttribute('docs-url', docsUrl);
              }
              return element;
            });
          } catch (e) {
            this.#host.loggerWrapper.debug(
              'Could not render footer',
              e?.message,
            );
            elements = [];
          }
        }

        if (isStale()) return;

        this.footerElement.replaceChildren(...elements);
        this.footerElement.hidden = elements.length === 0;
      }
    };
  },
);
