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
          ?.shadowRoot?.querySelector('descope-inbound-apps') as any;
        return grid?.data?.map(({ appId, status, kind }) => ({
          appId,
          status,
          kind,
        }));
      });
      expect(statuses).toEqual(
        expect.arrayContaining([
          { appId: activeConsent.appId, status: 'active', kind: 'agent' },
          {
            appId: expiredConsent.appId,
            status: 'expired',
            kind: 'application',
          },
          {
            appId: blockedConsent.appId,
            status: 'blocked',
            kind: 'application',
          },
        ]),
      );
    });

    test('rows show their kind label', async ({ page }) => {
      await expect(
        page.locator('descope-inbound-apps .kind-badge', {
          hasText: 'Agent',
        }),
      ).toHaveCount(1);
      await expect(
        page.locator('descope-inbound-apps .kind-badge', {
          hasText: 'Application',
        }),
      ).toHaveCount(2);
    });

    test('blocked consent has no revoke button', async ({ page }) => {
      await expect(
        page.locator('descope-inbound-apps descope-button'),
      ).toHaveCount(2);
    });
  });

  test('shows an error when the consents search fails', async ({ page }) => {
    await page.route(searchConsentsPath, async (route) =>
      route.fulfill({ status: 500, json: { errorDescription: 'boom' } }),
    );

    await page.goto(`http://localhost:${widgetPort}`);
    await waitForWidgetReady(page);

    await expect(
      page.getByText('Failed to load connected applications'),
    ).toBeVisible();
  });

  test.describe('revoke flow', () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        window.customElements.define(
          'descope-wc',
          class extends HTMLElement {
            connectedCallback() {
              this.innerHTML =
                '<button>Finish Flow</button><button>Fail Flow</button>';
              setTimeout(() => {
                this.dispatchEvent(new CustomEvent('page-updated'));
              });
              this.querySelector('button').onclick = () => {
                this.dispatchEvent(new CustomEvent('success'));
              };
              this.querySelectorAll('button')[1].onclick = () => {
                this.dispatchEvent(new CustomEvent('error'));
              };
            }
          },
        );
      });

      await page.goto(`http://localhost:${widgetPort}`);
      await waitForWidgetReady(page);
    });

    test('starts the revoke flow eagerly with the clicked app id', async ({
      page,
    }) => {
      await page.locator('descope-inbound-apps descope-button').first().click();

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
      await page.locator('descope-inbound-apps descope-button').first().click();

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
      await page.locator('descope-inbound-apps descope-button').first().click();
      await page.evaluate(() => {
        (window as any).gridDataBeforeFlow = (
          document
            .querySelector('descope-inbound-applications-widget')
            ?.shadowRoot?.querySelector('descope-inbound-apps') as any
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
                  ?.shadowRoot?.querySelector('descope-inbound-apps') as any
              )?.data !== (window as any).gridDataBeforeFlow,
          ),
        )
        .toBe(true);

      expect(
        await page.evaluate(() => (window as any).revokeEventsCount),
      ).toEqual(0);
    });

    test('keeps the consent listed and shows an error when the flow fails', async ({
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
      let searchCount = 0;
      await page.unroute(searchConsentsPath);
      await page.route(searchConsentsPath, async (route) => {
        searchCount += 1;
        await route.fulfill({ json: mockConsents });
      });

      await page.locator('descope-inbound-apps descope-button').first().click();
      await page
        .locator(revokeModal)
        .locator('button', { hasText: 'Fail Flow' })
        .click();

      await expect(page.getByText('Failed to revoke access')).toBeVisible();
      await expect(
        page.locator(revokeModal).locator('button', { hasText: 'Fail Flow' }),
      ).toBeHidden();
      expect(
        await page.evaluate(
          () =>
            (
              document
                .querySelector('descope-inbound-applications-widget')
                ?.shadowRoot?.querySelector('descope-inbound-apps') as any
            )?.data?.map(({ appId }) => appId),
        ),
      ).toContain(activeConsent.appId);
      expect(searchCount).toEqual(0);
      expect(
        await page.evaluate(() => (window as any).revokeEventsCount),
      ).toEqual(0);
    });
  });
});
