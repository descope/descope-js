import fs from 'fs';
import path from 'path';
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
  dcrExpired,
  expiredConsent,
  mockConsents,
} from '../test/mocks/mockConsents';

// the real component exists only in newer @descope/web-components-ui versions.
// set this to a local build of that package to run against it before a release
const uiDist = process.env.INBOUND_APPS_E2E_UI_DIST;

const installedHasInboundApps = () =>
  fs
    .readFileSync(
      path.join(
        path.dirname(
          require.resolve('@descope/web-components-ui/package.json'),
        ),
        'dist/umd/index.js',
      ),
      'utf8',
    )
    .includes('descope-inbound-apps');

const configContent = {
  flows: {
    flow1: { version: 1 },
  },
  componentsVersion: '1.2.3',
};

const inboundAppsElement = (attributes: string) =>
  `${rootMock}<descope-inbound-apps data-id="consents-list" size="sm" style="width:100%" ${attributes}></descope-inbound-apps>`;

const rootMockWithInboundApps = inboundAppsElement(
  'revoke-flow-id="inbound-apps-revoke-consent"',
);

const getInboundAppsAttribute = (page, name: string) =>
  page.evaluate(
    (attributeName) =>
      document
        .querySelector('descope-user-profile-widget')
        ?.shadowRoot?.querySelector('descope-inbound-apps')
        ?.getAttribute(attributeName),
    name,
  );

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

  test('lists consents with scope descriptions and no status', async ({
    page,
  }) => {
    await openWidget(page);

    await expect
      .poll(async () => (await getConsentsGridData(page))?.[0])
      .toEqual(
        expect.objectContaining({
          appId: activeConsent.appId,
          scopes: ['Read your calendar', 'no-description-scope'],
          grantedDate: activeConsent.createdTime * 1000,
        }),
      );
    expect((await getConsentsGridData(page))[0]).not.toHaveProperty('status');
  });

  test('hides expired and blocked consents', async ({ page }) => {
    await openWidget(page);

    await expect
      .poll(
        async () =>
          (await getConsentsGridData(page))?.map(({ appId }) => appId),
      )
      .toEqual([activeConsent.appId]);
    expect(
      (await getConsentsGridData(page)).map(({ appId }) => appId),
    ).not.toContain(expiredConsent.appId);
    expect(
      (await getConsentsGridData(page)).map(({ appId }) => appId),
    ).not.toContain(blockedConsent.appId);
  });

  test('lists the newest granted consent first', async ({ page }) => {
    const newerConsent = {
      ...activeConsent,
      id: 'consent-newer',
      appId: 'app-newer',
      appName: 'Zeta Agent',
      createdTime: activeConsent.createdTime + 60,
    };
    await page.route(searchConsentsPath, async (route) =>
      route.fulfill({ json: { consents: [activeConsent, newerConsent] } }),
    );

    await openWidget(page);

    await expect
      .poll(
        async () =>
          (await getConsentsGridData(page))?.map(({ appId }) => appId),
      )
      .toEqual([newerConsent.appId, activeConsent.appId]);
  });

  test('hides a group whose members are all expired', async ({ page }) => {
    await page.route(searchConsentsPath, async (route) =>
      route.fulfill({
        json: {
          consents: [
            dcrExpired,
            { ...dcrExpired, id: 'consent-dcr-x', appId: 'dcr-x' },
            activeConsent,
          ],
        },
      }),
    );

    await openWidget(page);

    await expect
      .poll(
        async () =>
          (await getConsentsGridData(page))?.map(({ appId }) => appId),
      )
      .toEqual([activeConsent.appId]);
  });

  test('does not allow revoke when no revoke flow is configured', async ({
    page,
  }) => {
    await page.route('*/**/root.html', async (route) =>
      route.fulfill({ body: inboundAppsElement('') }),
    );

    await openWidget(page);

    await expect.poll(() => getConsentsGridData(page)).toBeTruthy();
    expect(await getInboundAppsAttribute(page, 'allow-revoke')).toBeNull();
    expect(await getInboundAppsAttribute(page, 'readonly')).toBeNull();
  });

  test('allows revoke when a revoke flow is configured', async ({ page }) => {
    await openWidget(page);

    await expect
      .poll(() => getInboundAppsAttribute(page, 'allow-revoke'))
      .toEqual('true');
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

  test('revoke click starts the configured revoke flow with the clicked app id', async ({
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
  });

  // runs also while the installed component is not released yet
  test('hides the empty text until a load that worked', async ({ page }) => {
    const emptyText = 'You have no connected apps';
    await page.route('*/**/root.html', (route) =>
      route.fulfill({
        body: rootMockWithInboundApps.replace(
          '></descope-inbound-apps>',
          `><div slot="empty-state">${emptyText}</div></descope-inbound-apps>`,
        ),
      }),
    );
    await page.route(searchConsentsPath, (route) =>
      route.fulfill({ status: 500, json: { errorDescription: 'boom' } }),
    );
    await openWidget(page);
    await expect(page.getByText('Failed to load connected apps')).toBeVisible();
    await expect(page.getByText(emptyText)).toBeHidden();

    await page.route(searchConsentsPath, (route) =>
      route.fulfill({ json: { consents: [] } }),
    );
    await openWidget(page);
    await expect(page.getByText(emptyText)).toBeVisible();
  });

  test.describe('real component', () => {
    test.skip(
      !uiDist && !installedHasInboundApps(),
      'installed @descope/web-components-ui has no descope-inbound-apps',
    );

    const emptyText = 'You have no connected apps';
    const loadError = 'Failed to load connected apps';
    const adminText = 'Revocation is controlled by your admin';

    const app = (n: number, extra = {}) => ({
      ...activeConsent,
      id: `consent-${n}`,
      appId: `app-${n}`,
      appName: `App ${n}`,
      createdTime: activeConsent.createdTime - n * 60,
      ...extra,
    });
    const selfRegistered = (n: number, extra = {}) =>
      app(n, { dynamicallyRegistered: true, appName: 'Grouped', ...extra });

    // returns a handle, so a test can change what the next search answers
    const useConsents = async (page, consents: unknown[]) => {
      const api = { consents, fail: false, searches: 0 };
      await page.route(searchConsentsPath, (route) => {
        api.searches += 1;
        return api.fail
          ? route.fulfill({ status: 500, json: { errorDescription: 'boom' } })
          : route.fulfill({ json: { consents: api.consents } });
      });
      return api;
    };

    const rows = (page) =>
      page.locator('descope-inbound-apps descope-list-item');
    const row = (page, name: string) => rows(page).filter({ hasText: name });
    const revokeButton = (page, name: string) =>
      row(page, name).getByText('Revoke', { exact: true });
    const flow = (page) => page.locator(revokeModal).locator('descope-wc');
    const finishFlow = (page) =>
      page.locator(revokeModal).getByText('Finish Flow');

    const formatDate = (seconds: number) =>
      new Date(seconds * 1000).toLocaleDateString('en-US', {
        month: '2-digit',
        day: '2-digit',
        year: 'numeric',
      });

    const openRealWidget = async (page) => {
      await openWidget(page);
      expect(
        await page.evaluate(() => !!customElements.get('descope-inbound-apps')),
      ).toBe(true);
    };

    test.beforeEach(async ({ page }) => {
      // page routes win over context routes: only requests with no mock get here
      await page.context().route(/^https:/, (route) => route.abort());

      if (uiDist)
        await page.route(`http://localhost:${componentsPort}/umd/**`, (route) =>
          route.fulfill({
            path: path.join(
              uiDist,
              'dist',
              new URL(route.request().url()).pathname,
            ),
          }),
        );
    });

    test('shows name, kind, dates and scope descriptions', async ({ page }) => {
      await useConsents(page, [app(2, { appAgentic: false }), app(1)]);
      await openRealWidget(page);

      const agent = row(page, 'App 1');
      await expect(rows(page)).toContainText(['App 1', 'App 2']);
      await expect(agent.locator('.kind-badge')).toHaveText('Agent');
      await expect(row(page, 'App 2').locator('.kind-badge')).toHaveText('App');
      await expect(
        agent.getByText(
          `Granted: ${formatDate(activeConsent.createdTime - 60)}`,
        ),
      ).toBeVisible();
      await expect(
        agent.getByText(`Updated: ${formatDate(activeConsent.modifiedTime)}`),
      ).toBeVisible();
      await expect(
        agent.getByText(`Expires: ${formatDate(activeConsent.ExpireTime)}`),
      ).toBeVisible();

      await expect(agent.getByText('Read your calendar')).toBeHidden();
      await agent.locator('.permissions-toggle').click();
      await expect(agent.getByText('Read your calendar')).toBeVisible();
      await expect(agent.getByText('no-description-scope')).toBeVisible();
    });

    test('lists group members, and no revoke for an admin managed app', async ({
      page,
    }) => {
      await useConsents(page, [
        selfRegistered(1, { appId: 'dcr-aaaaaa' }),
        selfRegistered(2, { appId: 'dcr-bbbbbb' }),
        app(3, { appName: 'Admin app', authMethod: 'idJag' }),
      ]);
      await openRealWidget(page);

      await expect(
        row(page, 'Grouped').getByText(
          'Includes: Grouped (aaaaaa), Grouped (bbbbbb)',
        ),
      ).toBeVisible();
      await expect(revokeButton(page, 'Grouped')).toBeVisible();
      await expect(row(page, 'Admin app').getByText(adminText)).toBeVisible();
      await expect(row(page, 'Admin app').locator('.revoke')).toHaveCount(0);
    });

    for (const input of ['mouse', 'keyboard']) {
      test(`revoke by ${input} opens the flow with the app id of the row`, async ({
        page,
      }) => {
        await useConsents(page, [
          app(1),
          selfRegistered(2, { appId: 'dcr-first' }),
          selfRegistered(3, { appId: 'dcr-second' }),
        ]);
        await openRealWidget(page);

        if (input === 'mouse') {
          await revokeButton(page, 'Grouped').click();
        } else {
          await row(page, 'Grouped').locator('.revoke').focus();
          await page.keyboard.press('Enter');
        }

        await expect(flow(page)).toHaveAttribute(
          'third-party-app-id',
          'dcr-first',
        );
      });
    }

    test('removes the row after the flow succeeds, without a reload', async ({
      page,
    }) => {
      const api = await useConsents(page, [app(1), app(2)]);
      await openRealWidget(page);
      await page.evaluate(() => Object.assign(window, { marker: 1 }));

      await revokeButton(page, 'App 1').click();
      api.consents = [app(2)];
      await finishFlow(page).click();

      await expect(row(page, 'App 1')).toHaveCount(0);
      await expect(row(page, 'App 2')).toBeVisible();
      await expect(finishFlow(page)).toBeHidden();
      expect(await page.evaluate(() => (window as any).marker)).toBe(1);
    });

    test('keeps the rows and shows an error when the reload fails', async ({
      page,
    }) => {
      const api = await useConsents(page, [app(1), app(2)]);
      await openRealWidget(page);

      await revokeButton(page, 'App 1').click();
      api.fail = true;
      await finishFlow(page).click();

      await expect(page.getByText(loadError)).toBeVisible();
      await expect(row(page, 'App 1')).toBeVisible();
      await expect(row(page, 'App 2')).toBeVisible();
    });

    for (const outcome of ['is closed', 'fails']) {
      test(`keeps the row when the flow ${outcome}, then revokes another`, async ({
        page,
      }) => {
        const api = await useConsents(page, [app(1), app(2)]);
        await openRealWidget(page);

        await revokeButton(page, 'App 1').click();
        await expect(flow(page)).toHaveAttribute('third-party-app-id', 'app-1');
        await expect(finishFlow(page)).toBeVisible();
        if (outcome === 'fails') {
          await flow(page).evaluate((element) =>
            element.dispatchEvent(
              new CustomEvent('error', {
                bubbles: true,
                composed: true,
                detail: { errorCode: 'E1', errorMessage: 'boom' },
              }),
            ),
          );
          await expect(rows(page)).toHaveCount(2);
        }
        // a click outside the modal closes it
        await page.mouse.click(5, 5);
        await expect(finishFlow(page)).toBeHidden();
        await expect(rows(page)).toHaveCount(2);
        expect(api.searches).toBe(1);

        await revokeButton(page, 'App 2').click();
        await expect(flow(page)).toHaveCount(1);
        await expect(flow(page)).toHaveAttribute('third-party-app-id', 'app-2');
        api.consents = [app(1)];
        await finishFlow(page).click();

        await expect(row(page, 'App 2')).toHaveCount(0);
        await expect(row(page, 'App 1')).toBeVisible();
        expect(api.searches).toBe(2);
      });
    }

    test('revokes in a popup and updates the list', async ({ page }) => {
      await page.context().route('**/hosted/**', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><p>flow</p><script>
            const [, opener] = window.name.split('|');
            window.done = () =>
              window.opener.postMessage({ action: 'widget-flow-done' }, opener);
          </script>`,
        }),
      );
      await page.route('*/**/config.json', (route) =>
        route.fulfill({
          json: {
            ...configContent,
            hostedPageBaseUrl: `http://localhost:${widgetPort}/hosted`,
            widgets: { wid: { flowTarget: 'popup' } },
          },
        }),
      );
      // the trailing * matters: without a mock the page reloads, and that alone
      // would refresh the list
      await page.route('**/auth/refresh*', (route) =>
        route.fulfill({ json: { sessionJwt: 'mock' } }),
      );
      await page.route('**/auth/logout*', (route) =>
        route.fulfill({ json: {} }),
      );
      const api = await useConsents(page, [app(1), app(2)]);
      await openRealWidget(page);
      await page.evaluate(() => Object.assign(window, { marker: 1 }));

      const popupPromise = page.waitForEvent('popup');
      await revokeButton(page, 'App 2').click();
      const popup = await popupPromise;
      await popup.waitForURL(/\/hosted\//);
      await popup.waitForLoadState();

      const url = new URL(popup.url());
      expect(url.searchParams.get('flow')).toBe('inbound-apps-revoke-consent');
      expect(url.searchParams.get('third_party_app_id')).toBe('app-2');
      await expect(page.locator(revokeModal)).toHaveCount(0);

      api.consents = [app(1)];
      await popup.evaluate(() => (window as any).done());

      await expect(row(page, 'App 2')).toHaveCount(0);
      await expect(row(page, 'App 1')).toBeVisible();
      expect(popup.isClosed()).toBe(false);
      expect(await page.evaluate(() => (window as any).marker)).toBe(1);
    });

    test('keeps an app that still has an admin managed consent', async ({
      page,
    }) => {
      const adminManaged = app(1, { id: 'consent-jag', authMethod: 'idJag' });
      const api = await useConsents(page, [app(1), adminManaged, app(2)]);
      await openRealWidget(page);

      const mixed = row(page, 'App 1');
      await expect(mixed).toHaveCount(1);
      await expect(mixed.getByText(adminText)).toHaveCount(0);
      await revokeButton(page, 'App 1').click();
      await expect(flow(page)).toHaveAttribute('third-party-app-id', 'app-1');
      api.consents = [adminManaged, app(2)];
      await finishFlow(page).click();

      await expect(mixed.getByText(adminText)).toBeVisible();
      await expect(mixed).toHaveCount(1);
      await expect(mixed.locator('.revoke')).toHaveCount(0);
      await expect(revokeButton(page, 'App 2')).toBeVisible();
    });

    test('has no revoke button when no revoke flow is set', async ({
      page,
    }) => {
      await page.route('*/**/root.html', (route) =>
        route.fulfill({ body: inboundAppsElement('') }),
      );
      await openRealWidget(page);

      await expect(row(page, activeConsent.appName)).toBeVisible();
      await expect(rows(page).locator('.revoke')).toHaveCount(0);
    });

    test('shows the empty-state slot when there are no consents', async ({
      page,
    }) => {
      await page.route('*/**/root.html', (route) =>
        route.fulfill({
          body: rootMockWithInboundApps.replace(
            '></descope-inbound-apps>',
            `><div slot="empty-state">${emptyText}</div></descope-inbound-apps>`,
          ),
        }),
      );
      await useConsents(page, []);
      await openRealWidget(page);

      await expect(page.getByText(emptyText)).toBeVisible();
      await expect(rows(page)).toHaveCount(0);
      await expect(page.getByText(loadError)).toHaveCount(0);
    });

    const useRoot = (page, attributes = '', content = '') =>
      page.route('*/**/root.html', (route) =>
        route.fulfill({
          body: inboundAppsElement(
            `revoke-flow-id="inbound-apps-revoke-consent" ${attributes}`,
          ).replace(
            '></descope-inbound-apps>',
            `>${content}</descope-inbound-apps>`,
          ),
        }),
      );
    const emptySlot = `<div slot="empty-state">${emptyText}</div>`;

    // records a paint of the empty text, however short
    const watchEmptyText = (page) =>
      page.addInitScript(() => {
        const tick = () => {
          const slot = document
            .querySelector('descope-user-profile-widget')
            ?.shadowRoot?.querySelector<HTMLElement>('[slot="empty-state"]');
          if (slot?.offsetHeight) (window as any).emptyTextSeen = true;
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    const emptyTextSeen = (page) =>
      page.evaluate(() => !!(window as any).emptyTextSeen);

    test('shows no empty text while the first search hangs', async ({
      page,
    }) => {
      await useRoot(page, '', emptySlot);
      await watchEmptyText(page);
      await page.route(searchConsentsPath, () => {});
      await page.goto(`http://localhost:${widgetPort}`);

      await expect(page.getByText(emptyText)).toBeAttached();
      // nothing to wait for: the text must stay away for a while
      // eslint-disable-next-line playwright/no-wait-for-timeout
      await page.waitForTimeout(1000);
      expect(await emptyTextSeen(page)).toBe(false);
    });

    test('shows an error and no empty text when the first load fails', async ({
      page,
    }) => {
      await useRoot(page, '', emptySlot);
      await watchEmptyText(page);
      const api = await useConsents(page, []);
      api.fail = true;
      await openRealWidget(page);

      await expect(page.getByText(loadError)).toBeVisible();
      await expect(rows(page)).toHaveCount(0);
      expect(await emptyTextSeen(page)).toBe(false);
    });

    test('keeps the empty text after the last app, when a later load fails', async ({
      page,
    }) => {
      await useRoot(page, '', emptySlot);
      let searches = 0;
      await page.route(searchConsentsPath, async (route) => {
        searches += 1;
        if (searches === 1)
          return route.fulfill({ json: { consents: [app(1)] } });
        if (searches === 2) return route.fulfill({ json: { consents: [] } });
        await new Promise((resolve) => {
          setTimeout(resolve, 700);
        });
        return route.fulfill({
          status: 500,
          json: { errorDescription: 'boom' },
        });
      });
      await openRealWidget(page);
      await expect(page.getByText(emptyText)).toBeHidden();

      await revokeButton(page, 'App 1').click();
      // the flow reports success twice, so there are two reloads
      await flow(page).evaluate((element) => {
        element.dispatchEvent(new CustomEvent('success'));
        element.dispatchEvent(new CustomEvent('success'));
      });

      await expect(page.getByText(loadError)).toBeVisible();
      expect(searches).toBe(3);
      await expect(page.getByText(emptyText)).toBeVisible();
    });

    for (const [condition, attribute] of [
      ['disable', 'disabled'],
      ['read-only', 'readonly'],
    ]) {
      test(`a page condition "${condition}" makes revoke do nothing`, async ({
        page,
      }) => {
        await page.route('**/v1/mgmt/widget/components-state', async (route) =>
          route.fulfill({
            json: { componentsState: { 'consents-list': condition } },
          }),
        );
        await useConsents(page, [app(1)]);
        await openRealWidget(page);
        await expect(page.locator('descope-inbound-apps')).toHaveAttribute(
          attribute,
          'true',
        );

        const revoke = row(page, 'App 1').locator('.revoke');
        await revoke.click({ force: true });
        for (const key of ['Enter', 'Space']) {
          await revoke.press(key);
        }
        // nothing to wait for: a flow must not open a moment later either
        // eslint-disable-next-line playwright/no-wait-for-timeout
        await page.waitForTimeout(1000);
        await expect(flow(page)).toHaveCount(0);
      });
    }

    for (const [index, appId] of ['dcr-marked', 'dcr-plain'].entries()) {
      test(`names that differ by an invisible character are two rows: revoke ${appId}`, async ({
        page,
      }) => {
        await useConsents(page, [
          selfRegistered(1, {
            appId: 'dcr-marked',
            appName: '\uFEFFCalendar',
          }),
          selfRegistered(2, { appId: 'dcr-plain', appName: 'Calendar' }),
        ]);
        await openRealWidget(page);
        await expect(rows(page)).toHaveCount(2);

        await rows(page).nth(index).locator('.revoke').click();

        await expect(flow(page)).toHaveAttribute('third-party-app-id', appId);
      });
    }

    for (const [direction, appName, shownName] of [
      ['ltr', `רע${'\u3000'.repeat(40)}\u200F`, 'רע'],
      ['rtl', `Evil${'\u3000'.repeat(40)}\u200E`, 'Evil'],
    ]) {
      test(`shows every strange name on a ${direction} page`, async ({
        page,
      }) => {
        await useRoot(page, `direction="${direction}"`);
        await useConsents(page, [
          selfRegistered(1, { appId: 'id-blank', appName: '   ' }),
          selfRegistered(2, { appId: 'id-mark', appName: '\u0301' }),
          selfRegistered(3, { appId: 'id-none', appName: '\u181A' }),
          selfRegistered(4, {
            appId: 'id-control',
            appName: `${'\u0001'.repeat(250)}Control`,
          }),
          selfRegistered(5, { appId: 'dcr-aaaaaa', appName: '\u202EnogA' }),
          selfRegistered(6, { appId: 'dcr-bbbbbb', appName: '\u202EnogA' }),
          selfRegistered(7, { appId: '', appName: 'No id' }),
          selfRegistered(8, { appId: 'id-pushed', appName }),
        ]);
        await openRealWidget(page);
        await page.getByText('Show more').click();

        const names = await page
          .locator('descope-inbound-apps .app-title')
          .allTextContents();
        expect(
          names.map((name) => name.replace(/[\u200E\u200F]/g, '')),
        ).toEqual([
          'id-blank',
          'id-mark',
          'id-none',
          'Control',
          'nogA',
          expect.stringContaining(shownName),
        ]);
        expect(names.at(-1).length).toBeLessThan(10);
        await expect(
          row(page, 'nogA').getByText('Includes: nogA (aaaaaa), nogA (bbbbbb)'),
        ).toBeVisible();
      });
    }

    test('renders markup, very long and right-to-left text safely', async ({
      page,
    }) => {
      const markup = '<img src=x onerror="window.injected=1"><b>bold</b>';
      const long = 'W'.repeat(300);
      const rtl = 'אפליקציה לדוגמה';
      const marked = {
        appName: markup,
        scopes: ['s'],
        scopeDescriptions: { s: markup },
      };
      await useConsents(page, [
        selfRegistered(1, { ...marked, appId: 'dcr-aaaaaa' }),
        selfRegistered(2, { ...marked, appId: 'dcr-bbbbbb' }),
        app(3, { appName: long }),
        app(4, { appName: rtl }),
        ...[5, 6, 7, 8].map((n) => app(n)),
      ]);
      await openRealWidget(page);

      const first = rows(page).first();
      await expect(first.locator('.app-title')).toHaveText(markup);
      await expect(
        first.getByText(`Includes: ${markup} (aaaaaa), ${markup} (bbbbbb)`),
      ).toBeVisible();
      await first.locator('.permissions-toggle').click();
      await expect(first.locator('.app-scope')).toHaveText(markup);
      expect(
        await page.evaluate(() => (window as any).injected),
      ).toBeUndefined();

      const card = await row(page, long).boundingBox();
      const button = await revokeButton(page, long).boundingBox();
      expect(button.x).toBeGreaterThanOrEqual(card.x);
      expect(button.x + button.width).toBeLessThanOrEqual(card.x + card.width);

      await expect(row(page, rtl)).toBeVisible();
      await expect(row(page, 'App 7')).toBeHidden();
      await page.getByText('Show more').click();
      await expect(row(page, 'App 8')).toBeVisible();
    });

    test('shows the app logo, or a fallback', async ({ page }) => {
      const logo =
        'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';
      await useConsents(page, [
        app(1, { appLogo: logo }),
        app(2),
        // eslint-disable-next-line no-script-url
        app(3, { appLogo: 'javascript:window.injected=1' }),
      ]);
      await openRealWidget(page);

      const avatar = (name: string) => row(page, name).locator('.app-logo');
      await expect(avatar('App 1')).toHaveAttribute('img', logo);
      await expect(avatar('App 1').locator('img')).toHaveAttribute('src', logo);
      for (const name of ['App 2', 'App 3']) {
        await expect(avatar(name)).not.toHaveAttribute('img', /.*/);
        await expect(avatar(name)).toHaveAttribute('abbr', /\S/);
        await expect(avatar(name)).toBeVisible();
      }
    });

    test('shows sample consents in the widget preview', async ({ page }) => {
      const api = await useConsents(page, []);
      await page.goto(`http://localhost:${widgetPort}?mock=true`);
      await waitForWidgetReady(page);

      await expect(rows(page)).toContainText([
        'Calendar Agent',
        'Calendar Agent',
      ]);
      await expect(row(page, 'Reporting Tool')).toHaveCount(0);
      expect(api.searches).toBe(0);
    });
  });
});
