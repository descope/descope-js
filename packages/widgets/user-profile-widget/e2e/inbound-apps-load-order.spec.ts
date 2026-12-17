import { expect, test } from '@playwright/test';
import { listenForWidgetReady, waitForWidgetReady } from '@descope/e2e-helpers';
import { componentsPort, widgetPort } from '../playwright.config';
import { mockUser } from '../test/mocks/mockUser';
import mockTheme from '../test/mocks/mockTheme';
import rootMock from '../test/mocks/rootMock';
import { mockConsents } from '../test/mocks/mockConsents';

const CONSENTS_DELAY_MS = 2000;

test('trusted devices list is requested without waiting for the consents search', async ({
  page,
}) => {
  await listenForWidgetReady(page);
  await page.addInitScript((port) => {
    window.localStorage.setItem(
      'base.ui.components.url',
      `http://localhost:${port}/umd/index.js`,
    );
    window.customElements.define('descope-wc', class extends HTMLElement {});
  }, componentsPort);
  await page.route('*/**/config.json', (r) =>
    r.fulfill({ json: { flows: {}, componentsVersion: '1.2.3' } }),
  );
  await page.route('*/**/theme.json', (r) => r.fulfill({ json: mockTheme }));
  await page.route('*/**/root.html', (r) =>
    r.fulfill({
      body: `${rootMock}<descope-trusted-devices flow-id="untrust-device" data-id="devices"></descope-trusted-devices><descope-inbound-apps data-id="consents-list"></descope-inbound-apps>`,
    }),
  );
  await page.route('**/auth/me', (r) => r.fulfill({ json: mockUser }));
  await page.route('**/v1/mgmt/user/passkeys/list', (r) =>
    r.fulfill({ json: { passkeys: [] } }),
  );
  await page.route('**/v1/mgmt/widget/components-state', (r) =>
    r.fulfill({ json: { componentsState: {} } }),
  );

  const events: string[] = [];
  await page.route('**/v1/mgmt/thirdparty/consents/search', async (r) => {
    events.push('consents requested');
    await new Promise((res) => {
      setTimeout(res, CONSENTS_DELAY_MS);
    });
    events.push('consents responded');
    await r.fulfill({ json: mockConsents });
  });
  await page.route('**/v1/mgmt/user/trusteddevices/list', (r) => {
    events.push('devices requested');
    return r.fulfill({ json: { devices: [] } });
  });

  await page.goto(`http://localhost:${widgetPort}`);
  await waitForWidgetReady(page);
  expect(events.indexOf('devices requested')).toBeLessThan(
    events.indexOf('consents responded'),
  );
});
