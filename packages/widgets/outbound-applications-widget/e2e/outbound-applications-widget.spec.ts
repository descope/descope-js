import { expect, Page, test } from '@playwright/test';
import { listenForWidgetReady, waitForWidgetReady } from '@descope/e2e-helpers';
import { componentsPort, widgetPort } from '../playwright.config';
import mockTheme from '../test/mocks/mockTheme';
import { apiPaths } from '../src/lib/widget/api/apiPaths';
import rootMock from '../test/mocks/rootMock';
import {
  mockConnectedApps,
  mockOutboundApps,
  mockUser,
} from '../test/mocks/mockOutboundApps';

const configContent = {
  flows: {
    flow1: { version: 1 },
  },
  componentsVersion: '1.2.3',
};

const apiPath = (prop: 'outboundApps' | 'user', path: string) =>
  `**/*${apiPaths[prop][path]}`;

const mountWithTenant = (page: Page) =>
  page.addInitScript(() => {
    // Mount the widget with a tenant. The demo app sets `tenant` from its
    // build-time DESCOPE_TENANT (empty for this widget) right after
    // createElement, so pin the attribute on this one element rather than
    // just setting it - otherwise the shell immediately clears it again.
    const originalCreateElement = document.createElement.bind(document);
    document.createElement = function patchedCreateElement(
      ...args: Parameters<Document['createElement']>
    ) {
      const element = originalCreateElement(...args);
      if (args[0] === 'descope-outbound-applications-widget') {
        const originalSetAttribute = element.setAttribute.bind(element);
        element.setAttribute = (name: string, value: string) =>
          originalSetAttribute(
            name,
            name === 'tenant' ? 'mocktenantid' : value,
          );
        originalSetAttribute('tenant', 'mocktenantid');
      }
      return element;
    } as Document['createElement'];
  });

test.describe('widget', () => {
  test.beforeEach(async ({ page }) => {
    // Watches for the widget's `ready` event so tests can wait for the widget
    // to finish loading instead of sleeping. Must run before page.goto().
    await listenForWidgetReady(page);

    await page.addInitScript((port) => {
      window.localStorage.setItem(
        'base.ui.components.url',
        `http://localhost:${port}/umd/index.js`,
      );
    }, componentsPort);

    await page.route('*/**/config.json', async (route) =>
      route.fulfill({ json: configContent }),
    );

    await page.route('*/**/theme.json', async (route) =>
      route.fulfill({ json: mockTheme }),
    );

    await page.route('*/**/root.html', async (route) =>
      route.fulfill({ body: rootMock }),
    );

    await page.route('**/auth/me', async (route) =>
      route.fulfill({
        json: mockUser,
      }),
    );

    await page.route(
      apiPath('outboundApps', 'allOutboundApps'),
      async (route) =>
        route.fulfill({
          json: mockOutboundApps,
        }),
    );

    await page.route(
      apiPath('outboundApps', 'connectedOutboundApps') +
        `?userId=${mockUser.userId}`,
      async (route) =>
        route.fulfill({
          json: mockConnectedApps,
        }),
    );

    // Default: no components-conditions verdict (hide nothing). The mixin
    // now fetches this endpoint on init; stub it so the widget doesn't make
    // a live call. (Shuni #1463)
    await page.route('**/v1/mgmt/widget/components-state', async (route) =>
      route.fulfill({ json: { componentsState: {} } }),
    );

    await page.goto(`http://localhost:${widgetPort}`);
    await waitForWidgetReady(page);
  });

  test('apps are in the list', async ({ page }) => {
    for (const app of mockOutboundApps.apps) {
      await expect(page.locator(`text=${app.name}`).first()).toBeVisible();
      await expect(
        page.locator(`text=${app.description}`).first(),
      ).toBeVisible();
    }
  });

  test.describe('filter allowed apps', () => {
    test('filter by id', async ({ page }) => {
      const allowedApp = mockOutboundApps.apps[0];

      await page.evaluate((app) => {
        const widget = document.querySelector(
          'descope-outbound-applications-widget',
        );
        widget?.setAttribute('allowed-outbound-apps-ids', app.id);
      }, allowedApp);

      // Validate first app is visible
      await expect(
        page.locator(`text=${allowedApp.name}`).first(),
      ).toBeVisible();
      await expect(
        page.locator(`text=${allowedApp.description}`).first(),
      ).toBeVisible();

      // Validate all other apps are not visible
      for (let i = 1; i < mockOutboundApps.apps.length; i++) {
        const app = mockOutboundApps.apps[i];
        await expect(page.locator(`text=${app.name}`)).toHaveCount(0);
        await expect(page.locator(`text=${app.description}`)).toHaveCount(0);
      }
    });

    test('empty value filters all apps', async ({ page }) => {
      await page.evaluate(() => {
        const widget = document.querySelector(
          'descope-outbound-applications-widget',
        );
        widget?.setAttribute('allowed-outbound-apps-ids', '');
      });

      // Validate all apps are not visible
      for (let i = 0; i < mockOutboundApps.apps.length; i++) {
        const app = mockOutboundApps.apps[i];
        await expect(page.locator(`text=${app.name}`)).toHaveCount(0);
        await expect(page.locator(`text=${app.description}`)).toHaveCount(0);
      }
    });
  });

  test.describe('widget flows', () => {
    test.describe('app disconnect', () => {
      test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
          window.customElements.define(
            'descope-wc',
            class extends HTMLElement {
              connectedCallback() {
                this.innerHTML = '<button>Finish Flow</button>';
                setTimeout(() => {
                  this.dispatchEvent(new CustomEvent('page-updated'));
                });
                this.querySelector('button').onclick = () => {
                  this.dispatchEvent(new CustomEvent('success'));
                };
              }
            },
          );
        });

        await page.goto(`http://localhost:${widgetPort}`);
      });

      test('run flow with screens and trigger modal', async ({ page }) => {
        const disconnectBtn = page
          .locator('descope-button')
          .filter({ hasText: 'Disconnect' })
          .getByRole('button');
        await disconnectBtn.click();

        await page.route(
          apiPath('outboundApps', 'connectedOutboundApps') +
            `?userId=${mockUser.userId}`,
          async (route) =>
            route.fulfill({
              json: { appIds: [] },
            }),
        );

        const finishFlowBtn = page
          .locator('descope-modal[data-id="outbound-apps-disconnect"]')
          .locator('button', { hasText: 'Finish Flow' });

        await finishFlowBtn.click();

        const connectBtn = page
          .locator('descope-list-item')
          .first()
          .getByText('Connect');

        await expect(connectBtn).toBeVisible();
      });

      test('forwards caller client/form flow inputs into the disconnect flow', async ({
        page,
      }) => {
        const disconnectBtn = page
          .locator('descope-button')
          .filter({ hasText: 'Disconnect' })
          .getByRole('button');
        await expect(disconnectBtn).toBeVisible();

        // a consumer sets client/form on the widget; read lazily at flow open
        await page.evaluate(() => {
          const widget = document.querySelector(
            'descope-outbound-applications-widget',
          );
          widget?.setAttribute('client', JSON.stringify({ acme: 'corp' }));
          widget?.setAttribute(
            'form',
            JSON.stringify({ cookieName: 'DSR_wellsense' }),
          );
        });

        await disconnectBtn.click();
        const descopeWc = page
          .locator('descope-modal[data-id="outbound-apps-disconnect"]')
          .locator('descope-wc');
        await expect(descopeWc).toBeAttached();

        // caller form forwarded as-is
        await expect(descopeWc).toHaveAttribute(
          'form',
          JSON.stringify({ cookieName: 'DSR_wellsense' }),
        );

        // caller client forwarded
        const client = JSON.parse(
          (await descopeWc.getAttribute('client')) ?? '{}',
        );
        expect(client).toMatchObject({ acme: 'corp' });
      });

      // the modal opens on the flow's first page, so the flow must not wait
      // for the modal to open
      test('starts the disconnect flow eagerly', async ({ page }) => {
        await page
          .locator('descope-button')
          .filter({ hasText: 'Disconnect' })
          .getByRole('button')
          .click();

        await expect(
          page
            .locator('descope-modal[data-id="outbound-apps-disconnect"]')
            .locator('descope-wc'),
        ).toHaveAttribute('lazy-start', 'false');
      });
    });

    test.describe('app connect', () => {
      test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
          window.customElements.define(
            'descope-wc',
            class extends HTMLElement {
              connectedCallback() {
                setTimeout(() => {
                  this.dispatchEvent(new CustomEvent('success'));
                }, 1000);
              }
            },
          );
        });

        await page.goto(`http://localhost:${widgetPort}`);
      });

      // the modal opens on the flow's first page, so the flow must not wait
      // for the modal to open
      test('starts the connect flow eagerly', async ({ page }) => {
        await page
          .locator('descope-list-item')
          .nth(1)
          .getByText('Connect')
          .click();

        await expect(
          page
            .locator('descope-modal[data-id="outbound-apps-connect"]')
            .locator('descope-wc'),
        ).toHaveAttribute('lazy-start', 'false');
      });

      test('run headless and not trigger modal', async ({ page }) => {
        const connectBtn = page
          .locator('descope-list-item')
          .nth(1)
          .getByText('Connect');

        await connectBtn.click();

        await page.route(
          apiPath('outboundApps', 'connectedOutboundApps') +
            `?userId=${mockUser.userId}`,
          async (route) =>
            route.fulfill({
              json: { appIds: ['obapp1', 'obapp2'] },
            }),
        );

        const disconnectBtn = page
          .locator('descope-list-item')
          .nth(1)
          .getByText('Disconnect');

        await expect(disconnectBtn).toBeVisible();
      });
    });

    // `tenant` is not in the widget's observedAttributes, so one set after init
    // never triggers a refetch. It has to be in place before init, which is how
    // a consumer sets it - an attribute at mount time, as the demo app does.
    test('handle tenant id', async ({ page }) => {
      // this tenant-scoped response is the only one that reports obapp2 as
      // connected, so seeing its effect proves tenantId reached the API
      await page.route(
        apiPath('outboundApps', 'connectedOutboundApps') +
          `?userId=${mockUser.userId}&tenantId=mocktenantid`,
        async (route) =>
          route.fulfill({
            json: { appIds: ['obapp1', 'obapp2'] },
          }),
      );

      await mountWithTenant(page);

      await page.reload();
      await waitForWidgetReady(page);

      // obapp2 is connected only in the tenant-scoped response
      const disconnectBtn = page
        .locator('descope-list-item')
        .nth(1)
        .getByText('Disconnect');

      await expect(disconnectBtn).toBeVisible();
    });

    test('keeps the tenant when refetching after disconnect', async ({
      page,
    }) => {
      const tenantScopedPath =
        apiPath('outboundApps', 'connectedOutboundApps') +
        `?userId=${mockUser.userId}&tenantId=mocktenantid`;

      await page.route(tenantScopedPath, async (route) =>
        route.fulfill({ json: { appIds: ['obapp1'] } }),
      );

      await page.addInitScript(() => {
        window.customElements.define(
          'descope-wc',
          class extends HTMLElement {
            connectedCallback() {
              setTimeout(() => {
                this.dispatchEvent(new CustomEvent('success'));
              }, 1000);
            }
          },
        );
      });
      await mountWithTenant(page);

      await page.reload();
      await waitForWidgetReady(page);

      const app = page
        .locator('descope-list-item')
        .filter({ hasText: 'Github' });
      const disconnectBtn = app.getByText('Disconnect');
      await expect(disconnectBtn).toBeVisible();

      // only the tenant-scoped response reports the app as disconnected
      await page.route(tenantScopedPath, async (route) =>
        route.fulfill({ json: { appIds: [] } }),
      );
      await disconnectBtn.click();

      await expect(app.getByText('Connect', { exact: true })).toBeVisible();
    });
  });
});
