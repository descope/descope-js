import { expect, test } from '@playwright/test';
import { listenForWidgetReady, waitForWidgetReady } from '@descope/e2e-helpers';
import { componentsPort, widgetPort } from '../playwright.config';
import mockTheme from '../test/mocks/mockTheme';
import { apiPaths } from '../src/lib/widget/api/apiPaths';
import rootMock from '../test/mocks/rootMock';
import {
  activeConsent,
  blockedConsent,
  expiredConsent,
  mockConsents,
} from '../test/mocks/mockConsents';

const configContent = {
  flows: {
    flow1: { version: 1 },
  },
  componentsVersion: '1.2.3',
};

const searchConsentsPath = `**/*${apiPaths.consents.search}`;

const revokeModal = '[data-id="inbound-apps-revoke-consent"]';

test.describe('widget', () => {
  test.beforeEach(async ({ page }) => {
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
      route.fulfill({ json: { userId: 'user-1' } }),
    );

    await page.route(searchConsentsPath, async (route) =>
      route.fulfill({ json: mockConsents }),
    );

    await page.route('**/v1/mgmt/widget/components-state', async (route) =>
      route.fulfill({ json: { componentsState: {} } }),
    );
  });

  test.describe('list', () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(`http://localhost:${widgetPort}`);
      await waitForWidgetReady(page);
    });

    test('consents are in the table with scope descriptions', async ({
      page,
    }) => {
      for (const consent of mockConsents.consents) {
        await expect(
          page.locator(`text=${consent.appName}`).first(),
        ).toBeVisible();
      }
      await expect(
        page.locator('text=Read your calendar, no-description-scope'),
      ).toBeVisible();
      await expect(page.locator('text=Read your reports')).toBeVisible();
    });

    test('expired and blocked consents carry their own status', async ({
      page,
    }) => {
      const statuses = await page.evaluate(() => {
        const grid = document
          .querySelector('descope-inbound-applications-widget')
          ?.shadowRoot?.querySelector('[data-id="consents-table"]') as any;
        return grid?.data?.map(({ id, status }) => ({ id, status }));
      });
      expect(statuses).toEqual(
        expect.arrayContaining([
          { id: activeConsent.id, status: 'active' },
          { id: expiredConsent.id, status: 'expired' },
          { id: blockedConsent.id, status: 'blocked' },
        ]),
      );
    });

    test('revoke is disabled until one consent is selected', async ({
      page,
    }) => {
      const revokeTrigger = page.getByTestId('revoke-consent-trigger').first();
      await expect(revokeTrigger).toBeDisabled();

      await page.locator('descope-checkbox').nth(1).click();

      await expect(revokeTrigger).toBeEnabled();
    });
  });

  test.describe('revoke flow', () => {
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
      await waitForWidgetReady(page);
      await page.locator('descope-checkbox').nth(1).click();
    });

    test('starts the revoke flow eagerly with the selected app id', async ({
      page,
    }) => {
      await page.getByTestId('revoke-consent-trigger').first().click();

      const descopeWc = page.locator(revokeModal).locator('descope-wc');
      await expect(descopeWc).toHaveAttribute(
        'third-party-app-id',
        activeConsent.appId,
      );
      await expect(descopeWc).toHaveAttribute(
        'flow-id',
        'inbound-apps-revoke-consent',
      );
      await expect(descopeWc).toHaveAttribute('lazy-start', 'false');
    });

    test('emits revoke after the consent is gone', async ({ page }) => {
      await page.evaluate(() => {
        document
          .querySelector('descope-inbound-applications-widget')
          ?.addEventListener('revoke', (e: CustomEvent) => {
            (window as any).revokedAppId = e.detail.appId;
          });
      });
      await page.getByTestId('revoke-consent-trigger').first().click();

      await page.unroute(searchConsentsPath);
      await page.route(searchConsentsPath, async (route) =>
        route.fulfill({
          json: {
            consents: mockConsents.consents.filter(
              ({ id }) => id !== activeConsent.id,
            ),
          },
        }),
      );

      await page
        .locator(revokeModal)
        .locator('button', { hasText: 'Finish Flow' })
        .click();

      await expect
        .poll(() => page.evaluate(() => (window as any).revokedAppId))
        .toEqual(activeConsent.appId);
    });

    test('does not emit revoke when the flow ends without revoking', async ({
      page,
    }) => {
      await page.evaluate(() => {
        (window as any).revokeEventsCount = 0;
        document
          .querySelector('descope-inbound-applications-widget')
          ?.addEventListener('revoke', () => {
            (window as any).revokeEventsCount += 1;
          });
      });
      await page.getByTestId('revoke-consent-trigger').first().click();
      await page.evaluate(() => {
        (window as any).gridDataBeforeFlow = (
          document
            .querySelector('descope-inbound-applications-widget')
            ?.shadowRoot?.querySelector('[data-id="consents-table"]') as any
        )?.data;
      });

      await page
        .locator(revokeModal)
        .locator('button', { hasText: 'Finish Flow' })
        .click();

      await expect
        .poll(() =>
          page.evaluate(
            () =>
              (
                document
                  .querySelector('descope-inbound-applications-widget')
                  ?.shadowRoot?.querySelector(
                    '[data-id="consents-table"]',
                  ) as any
              )?.data !== (window as any).gridDataBeforeFlow,
          ),
        )
        .toBe(true);

      expect(
        await page.evaluate(() => (window as any).revokeEventsCount),
      ).toEqual(0);
    });
  });
});
