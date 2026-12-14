import { expect, test } from '@playwright/test';
import { listenForWidgetReady, waitForWidgetReady } from '@descope/e2e-helpers';
import { componentsPort, widgetPort } from '../playwright.config';
import { mockUser } from '../test/mocks/mockUser';
import mockTheme from '../test/mocks/mockTheme';
import rootMock from '../test/mocks/rootMock';
import { apiPaths } from '../src/lib/widget/api/apiPaths';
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

const rootMockWithInboundApps = `${rootMock}<descope-inbound-apps data-id="consents-list" size="sm" style="width:100%"></descope-inbound-apps>`;

const searchConsentsPath = `**/*${apiPaths.consents.search}`;

const revokeModal = 'descope-modal[data-id="inbound-apps-revoke-consent"]';

const getConsentsGridData = (page) =>
  page.evaluate(
    () =>
      (
        document
          .querySelector('descope-user-profile-widget')
          ?.shadowRoot?.querySelector('descope-inbound-apps') as any
      )?.data,
  );

const clickRevoke = (page, appId: string) =>
  page.evaluate((id) => {
    document
      .querySelector('descope-user-profile-widget')
      ?.shadowRoot?.querySelector('descope-inbound-apps')
      ?.dispatchEvent(
        new CustomEvent('revoke-clicked', { detail: { id, action: 'revoke' } }),
      );
  }, appId);

const openWidget = async (page) => {
  await page.goto(`http://localhost:${widgetPort}`);
  await waitForWidgetReady(page);
};

test.describe('inbound apps section', () => {
  test.beforeEach(async ({ page }) => {
    await listenForWidgetReady(page);

    await page.addInitScript((port) => {
      window.localStorage.setItem(
        'base.ui.components.url',
        `http://localhost:${port}/umd/index.js`,
      );

      window.customElements.define(
        'descope-wc',
        class extends HTMLElement {
          connectedCallback() {
            this.innerHTML = '<button>Finish Flow</button>';
            this.querySelector('button').onclick = () => {
              this.dispatchEvent(new CustomEvent('success'));
            };
          }
        },
      );
    }, componentsPort);

    await page.route('*/**/config.json', async (route) =>
      route.fulfill({ json: configContent }),
    );

    await page.route('*/**/theme.json', async (route) =>
      route.fulfill({ json: mockTheme }),
    );

    await page.route('*/**/root.html', async (route) =>
      route.fulfill({ body: rootMockWithInboundApps }),
    );

    await page.route('**/auth/me', async (route) =>
      route.fulfill({ json: mockUser }),
    );

    await page.route('**/v1/mgmt/user/passkeys/list', async (route) =>
      route.fulfill({ json: { passkeys: [] } }),
    );

    await page.route('**/v1/mgmt/widget/components-state', async (route) =>
      route.fulfill({ json: { componentsState: {} } }),
    );

    await page.route(searchConsentsPath, async (route) =>
      route.fulfill({ json: mockConsents }),
    );
  });

  test('lists consents with scope descriptions and statuses', async ({
    page,
  }) => {
    await openWidget(page);

    await expect
      .poll(
        async () =>
          (await getConsentsGridData(page))?.map(
            ({ appId, status, scopes, grantedDate }) => ({
              appId,
              status,
              scopes,
              grantedDate,
            }),
          ),
      )
      .toEqual(
        expect.arrayContaining([
          {
            appId: activeConsent.appId,
            status: 'active',
            scopes: ['Read your calendar', 'no-description-scope'],
            grantedDate: activeConsent.createdTime * 1000,
          },
          expect.objectContaining({
            appId: expiredConsent.appId,
            status: 'expired',
          }),
          expect.objectContaining({
            appId: blockedConsent.appId,
            status: 'blocked',
          }),
        ]),
      );
  });

  test('blocked consent is marked so the list hides its revoke button', async ({
    page,
  }) => {
    await openWidget(page);

    await expect
      .poll(
        async () =>
          (await getConsentsGridData(page))
            ?.filter(({ status }) => status === 'blocked')
            .map(({ appId }) => appId),
      )
      .toEqual([blockedConsent.appId]);
  });

  test('shows an error when the consents search fails', async ({ page }) => {
    await page.route(searchConsentsPath, async (route) =>
      route.fulfill({ status: 500, json: { errorDescription: 'boom' } }),
    );

    await openWidget(page);

    await expect(page.getByText('Failed to load connected apps')).toBeVisible();
  });

  test('notifies when the consents list is truncated', async ({ page }) => {
    await page.route(searchConsentsPath, async (route) =>
      route.fulfill({ json: { ...mockConsents, total: 1001 } }),
    );

    await openWidget(page);

    await expect(
      page.getByText('Showing the first 1000 connected applications'),
    ).toBeVisible();
  });

  test('revoke click starts the default revoke flow with the clicked app id', async ({
    page,
  }) => {
    await openWidget(page);

    await clickRevoke(page, activeConsent.appId);

    const descopeWc = page.locator(revokeModal).locator('descope-wc');
    await expect(descopeWc).toHaveAttribute(
      'third-party-app-id',
      activeConsent.appId,
    );
    await expect(descopeWc).toHaveAttribute(
      'flow-id',
      'inbound-apps-revoke-consent',
    );
  });

  test('refetches the consents after the revoke flow succeeds', async ({
    page,
  }) => {
    await openWidget(page);

    await clickRevoke(page, activeConsent.appId);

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
      .poll(
        async () =>
          (await getConsentsGridData(page))?.map(({ appId }) => appId),
      )
      .not.toContain(activeConsent.appId);

    await expect(
      page.getByText(`Access for ${activeConsent.appName} was revoked`),
    ).toBeVisible();
  });

  test('shows no revoke notification when the app is still listed after the flow', async ({
    page,
  }) => {
    await openWidget(page);

    await clickRevoke(page, activeConsent.appId);

    const refetch = page.waitForResponse(searchConsentsPath);
    await page
      .locator(revokeModal)
      .locator('button', { hasText: 'Finish Flow' })
      .click();
    await refetch;

    await expect(
      page.getByText(`Access for ${activeConsent.appName} was revoked`),
    ).toHaveCount(0);
  });
});
