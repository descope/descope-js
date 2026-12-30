// Live conditions against a REAL local backend (plan rows 7 and 14).
// Only static content is mocked (page, config.json, theme.json, screen HTML,
// web-components-ui). /flow/start and /component/conditions/live go to the
// backend, so ssoEnabled and unauthUser are answered by the server.
//
// Run: pnpm build && pnpm test:e2e:live (see playwright.live.config.ts).
// Needs an orchestrationservice with the per-screen toggle (liveConditionsEnabled on the screen task).
import { expect, test, Page, Request } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const PROJECT_ID = process.env.DESCOPE_E2E_PROJECT_ID || '';
const MANAGEMENT_KEY = process.env.DESCOPE_E2E_MANAGEMENT_KEY || '';
const BASE_URL = process.env.DESCOPE_E2E_BASE_URL || 'http://localhost:8000';

const PAGE_URL = 'http://localhost:3000/';
const STATIC_URL = 'https://static.e2e.test/pages';
const COMPONENTS_VERSION = '1.2.3';
const LIVE_PATH = '/v1/flow/component/conditions/live';
const WC_BUNDLE = path.resolve(__dirname, '../dist/index.js');

const stamp = Date.now();
const SSO_DOMAIN = `live${stamp}.com`;
const SSO_EMAIL = `jane@${SSO_DOMAIN}`;
const KNOWN_EMAIL = `live-known-${stamp}@example.com`;
const UNKNOWN_EMAIL = `live-unknown-${stamp}@example.com`;
const MAIN_FLOW = 'live-conditions-e2e';
const TERMS_FLOW = 'live-conditions-terms-e2e';
const FAIL_FLOW = 'live-conditions-failed-submit-e2e';
const OFF_FLOW = 'live-conditions-toggle-off-e2e';

const ssoIsFalse = {
  operator: 'is-false',
  target: { type: 'context', value: 'ssoEnabled' },
};

const ssoIsTrue = {
  operator: 'is-true',
  target: { type: 'context', value: 'ssoEnabled' },
};

const screenTask = (
  screenId: string,
  inputKeys: string[],
  conditions: any[],
  liveConditionsEnabled = true,
) => ({
  startTask: '1',
  tasks: {
    start: { id: 'start', name: 'start', next: { rules: [{ taskId: '1' }] } },
    '1': {
      id: '1',
      name: 'Email Screen',
      type: 'screen',
      screenId,
      allInputKeys: inputKeys,
      inputKeys,
      calculatedInputKeys: true,
      ...(liveConditionsEnabled ? { liveConditionsEnabled: true } : {}),
      componentsConditions: conditions,
      next: { rules: [{ interactionId: 'submit', taskId: '2' }] },
    },
    '2': {
      id: '2',
      name: 'Done',
      type: 'screen',
      screenId: `${screenId}done`,
      next: {},
    },
  },
});

// The customer screen: "Continue with SSO" for SSO domains, "Continue" otherwise,
// and a welcome text only for an existing user. There is no "show" action, so
// each element is hidden by the opposite condition.
const mainFlow = {
  name: MAIN_FLOW,
  ...screenTask(
    'SCliveconditionse2e',
    ['email'],
    [
      {
        id: 'sso-off',
        rules: [{ atomicConditions: [ssoIsFalse] }],
        then: { action: 'hide', componentIds: ['ssoButton'] },
      },
      {
        id: 'sso-on',
        rules: [
          {
            atomicConditions: [ssoIsTrue],
          },
        ],
        then: { action: 'hide', componentIds: ['continueButton'] },
      },
      {
        id: 'unknown-user',
        rules: [
          {
            atomicConditions: [
              {
                operator: 'not-equal',
                target: { type: 'context', value: 'unauthUser.status' },
                predicate: { type: 'inline', value: 'enabled' },
              },
            ],
          },
        ],
        then: { action: 'hide', componentIds: ['welcomeText'] },
      },
    ],
  ),
};

// Row 14: SSO shows only when ssoEnabled AND terms is checked.
const termsFlow = {
  name: TERMS_FLOW,
  ...screenTask(
    'SCliveconditionstermse2e',
    ['email', 'terms'],
    [
      {
        id: 'sso-and-terms',
        rules: [
          {
            logicalOr: true,
            atomicConditions: [
              ssoIsFalse,
              {
                operator: 'is-false',
                target: { type: 'context', value: 'form.terms' },
              },
            ],
          },
        ],
        then: { action: 'hide', componentIds: ['ssoButton'] },
      },
    ],
  ),
};

// Same screen conditions without the toggle (every flow saved before it): no live call, as today.
const offFlow = {
  name: OFF_FLOW,
  ...screenTask(
    'SCliveconditionsoffe2e',
    ['email'],
    [
      {
        id: 'sso-off',
        rules: [{ atomicConditions: [ssoIsFalse] }],
        then: { action: 'hide', componentIds: ['ssoButton'] },
      },
      {
        id: 'sso-on',
        rules: [{ atomicConditions: [ssoIsTrue] }],
        then: { action: 'hide', componentIds: ['continueButton'] },
      },
    ],
    false,
  ),
};

// P14: submit runs a sign-in action that fails (the typed email has no
// password), and the default error handling brings the SAME screen back with an
// error text.
const failFlow = {
  name: FAIL_FLOW,
  startTask: '1',
  tasks: {
    start: { id: 'start', name: 'start', next: { rules: [{ taskId: '1' }] } },
    '1': {
      id: '1',
      name: 'Email Screen',
      type: 'screen',
      screenId: 'SCliveconditionsfailede2e',
      allInputKeys: ['email'],
      inputKeys: ['email'],
      calculatedInputKeys: true,
      liveConditionsEnabled: true,
      componentsConditions: [
        {
          id: 'sso-off',
          rules: [{ atomicConditions: [ssoIsFalse] }],
          then: { action: 'hide', componentIds: ['ssoButton'] },
        },
        {
          id: 'sso-on',
          rules: [
            {
              atomicConditions: [ssoIsTrue],
            },
          ],
          then: { action: 'hide', componentIds: ['continueButton'] },
        },
      ],
      next: { rules: [{ interactionId: 'continueButton', taskId: '2' }] },
    },
    '2': {
      id: '2',
      name: 'Sign In',
      type: 'automated',
      action: 'password-sign-in',
      next: { rules: [{ interactionId: 'success', taskId: '3' }] },
    },
    '3': {
      id: '3',
      name: 'End',
      type: 'automated',
      action: 'logged-in',
      next: {},
    },
  },
};

// Hand-written stand-in for the rendered screen HTML
const screenHtml = `
<descope-container direction="column">
  <descope-email-field id="email" name="email" label="Email" full-width="true"></descope-email-field>
  <descope-checkbox id="terms" name="terms" label="I accept" checked="true"></descope-checkbox>
  <descope-text id="welcomeText">Welcome back</descope-text>
  <descope-button id="ssoButton" data-type="button" full-width="true">Continue with SSO</descope-button>
  <descope-button id="continueButton" data-type="button" full-width="true">Continue</descope-button>
</descope-container>`;

const mgmt = async (apiPath: string, body: unknown) => {
  const res = await fetch(BASE_URL + apiPath, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PROJECT_ID}:${MANAGEMENT_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${apiPath} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : {};
};

let tenantId = '';

test.describe('live conditions (real backend)', () => {
  test.skip(
    !PROJECT_ID || !MANAGEMENT_KEY,
    'DESCOPE_E2E_PROJECT_ID and DESCOPE_E2E_MANAGEMENT_KEY are required',
  );
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    await mgmt('/v1/mgmt/flow/import', {
      flowId: MAIN_FLOW,
      flow: { id: MAIN_FLOW, name: MAIN_FLOW, dsl: mainFlow },
      screens: [],
    });
    await mgmt('/v1/mgmt/flow/import', {
      flowId: TERMS_FLOW,
      flow: { id: TERMS_FLOW, name: TERMS_FLOW, dsl: termsFlow },
      screens: [],
    });
    await mgmt('/v1/mgmt/flow/import', {
      flowId: FAIL_FLOW,
      flow: { id: FAIL_FLOW, name: FAIL_FLOW, dsl: failFlow },
      screens: [],
    });
    await mgmt('/v1/mgmt/flow/import', {
      flowId: OFF_FLOW,
      flow: { id: OFF_FLOW, name: OFF_FLOW, dsl: offFlow },
      screens: [],
    });
    const tenant = await mgmt('/v1/mgmt/tenant/create', {
      name: `live-conditions-${stamp}`,
      selfProvisioningDomains: [SSO_DOMAIN],
    });
    tenantId = tenant.id;
    // ssoEnabled only needs SAML to be configured; the cert is not used before a real SSO login
    await mgmt('/v1/mgmt/sso/saml', {
      tenantId,
      settings: {
        idpUrl: `https://idp.${SSO_DOMAIN}/sso`,
        entityId: `https://idp.${SSO_DOMAIN}`,
        idpCert: 'not-a-real-cert',
      },
      domains: [SSO_DOMAIN],
    });
    await mgmt('/v1/mgmt/user/create', {
      loginId: KNOWN_EMAIL,
      email: KNOWN_EMAIL,
    });
    // A user made by the management API starts as invited
    await mgmt('/v1/mgmt/user/update/status', {
      loginId: KNOWN_EMAIL,
      status: 'enabled',
    });
  });

  test.afterAll(async () => {
    if (!PROJECT_ID || !MANAGEMENT_KEY) return;
    await mgmt('/v1/mgmt/user/delete', { loginId: KNOWN_EMAIL }).catch(
      () => {},
    );
    if (tenantId)
      await mgmt('/v1/mgmt/tenant/delete', { id: tenantId }).catch(() => {});
  });

  const mount = async (
    page: Page,
    flowId: string,
    form?: Record<string, string>,
  ) => {
    const liveCalls: Request[] = [];
    page.on('request', (req) => {
      if (req.url().includes(LIVE_PATH)) liveCalls.push(req);
    });
    const formAttr = form ? ` form='${JSON.stringify(form)}'` : '';
    await page.route(PAGE_URL, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><html><body>
<descope-wc project-id="${PROJECT_ID}" flow-id="${flowId}" base-url="${BASE_URL}"
  base-static-url="${STATIC_URL}"${formAttr}></descope-wc>
<script src="/wc.js"></script></body></html>`,
      }),
    );
    await page.route(`${PAGE_URL}wc.js`, (route) =>
      route.fulfill({
        contentType: 'application/javascript',
        body: fs.readFileSync(WC_BUNDLE),
      }),
    );
    await page.route(`${STATIC_URL}/**`, (route) => {
      const url = route.request().url();
      // flowVersions stays empty, so the backend runs the latest imported version
      if (url.endsWith('config.json'))
        return route.fulfill({
          json: { flows: {}, componentsVersion: COMPONENTS_VERSION },
        });
      if (url.endsWith('theme.json'))
        return route.fulfill({
          json: {
            light: { globals: '', components: {} },
            dark: { globals: '', components: {} },
          },
        });
      if (url.endsWith('.html'))
        return route.fulfill({ contentType: 'text/html', body: screenHtml });
      return route.fulfill({ status: 404 });
    });
    await page.route(
      new RegExp(`.*/@descope/web-components-ui@${COMPONENTS_VERSION}/`),
      (route) => {
        const filePath = route
          .request()
          .url()
          .replace(new RegExp(`.*@${COMPONENTS_VERSION}`), '');
        return route.fulfill({
          path: require.resolve(`@descope/web-components-ui${filePath}`),
        });
      },
    );
    await page.goto(PAGE_URL);
    const wc = page.locator('descope-wc');
    const sso = wc.locator('descope-button#ssoButton');
    await sso.waitFor({ state: 'attached', timeout: 30000 });
    return {
      liveCalls,
      email: wc.locator('descope-email-field input'),
      sso,
      cont: wc.locator('descope-button#continueButton'),
      welcome: wc.locator('descope-text#welcomeText'),
    };
  };

  const liveAnswer = (page: Page) =>
    page.waitForResponse(
      (res) => res.url().includes(LIVE_PATH) && res.status() === 200,
    );

  // Debounce is 300ms; wait well past it so a second call would have been sent
  const settle = (page: Page) => page.waitForTimeout(800);

  test('typing an SSO domain shows SSO, a public domain shows Continue, one call per pause', async ({
    page,
  }) => {
    const { liveCalls, email, sso, cont } = await mount(page, MAIN_FLOW);
    await expect(sso).toBeHidden();
    await expect(cont).toBeVisible();
    expect(liveCalls).toHaveLength(0);

    let answer = liveAnswer(page);
    await email.pressSequentially(SSO_EMAIL, { delay: 50 });
    await answer;
    await settle(page);
    expect(liveCalls).toHaveLength(1);
    expect(JSON.parse(liveCalls[0].postData() || '{}').inputs).toEqual({
      email: SSO_EMAIL,
    });
    await expect(sso).toBeVisible();
    await expect(cont).toBeHidden();

    answer = liveAnswer(page);
    await email.fill('');
    await email.pressSequentially('jane@example.com', { delay: 50 });
    await answer;
    await settle(page);
    expect(liveCalls).toHaveLength(2);
    await expect(sso).toBeHidden();
    await expect(cont).toBeVisible();
  });

  test('a known vs unknown email switches the welcome text', async ({
    page,
  }) => {
    const { email, welcome } = await mount(page, MAIN_FLOW);
    await expect(welcome).toBeHidden();

    let answer = liveAnswer(page);
    await email.fill(KNOWN_EMAIL);
    await answer;
    await expect(welcome).toBeVisible();

    answer = liveAnswer(page);
    await email.fill(UNKNOWN_EMAIL);
    await answer;
    await expect(welcome).toBeHidden();
  });

  test('a prefilled SSO email shows SSO on first paint, with no call', async ({
    page,
  }) => {
    const { liveCalls, sso, cont } = await mount(page, MAIN_FLOW, {
      email: SSO_EMAIL,
    });
    // Checked right at attach, before any live answer could arrive
    expect(await sso.evaluate((el) => el.classList.contains('hidden'))).toBe(
      false,
    );
    await expect(sso).toBeVisible();
    await expect(cont).toBeHidden();
    await settle(page);
    expect(liveCalls).toHaveLength(0);
  });

  test('toggle off: typing never calls the live endpoint and the screen stays as rendered', async ({
    page,
  }) => {
    const { liveCalls, email, sso, cont } = await mount(page, OFF_FLOW);
    await expect(sso).toBeHidden();
    await expect(cont).toBeVisible();
    await email.pressSequentially(SSO_EMAIL, { delay: 50 });
    await settle(page);
    expect(liveCalls).toHaveLength(0);
    await expect(sso).toBeHidden();
    await expect(cont).toBeVisible();
  });

  // Row 17: only the live path fails; the real backend answers everything else
  [500, 429].forEach((status) => {
    test(`row 17: a ${status} on the live call drops the old answer, the next input recovers`, async ({
      page,
    }) => {
      const { liveCalls, email, sso, cont } = await mount(page, MAIN_FLOW);

      let answer = liveAnswer(page);
      await email.fill(SSO_EMAIL);
      await answer;
      await expect(sso).toBeVisible();

      let failNext = true;
      await page.route(`**${LIVE_PATH}`, (route) => {
        if (!failNext) return route.continue();
        failNext = false;
        return route.fulfill({
          status,
          json: { errorCode: 'E000000', errorDescription: 'injected' },
        });
      });

      const failed = page.waitForResponse(
        (res) => res.url().includes(LIVE_PATH) && res.status() === status,
      );
      await email.fill('');
      await email.pressSequentially('jane@example.co', { delay: 50 });
      await failed;
      await settle(page);
      expect(liveCalls).toHaveLength(2);
      // The old answer is dropped: the screen is back to its render-time state
      await expect(sso).toBeHidden();
      await expect(cont).toBeVisible();

      answer = liveAnswer(page);
      await email.press('m');
      await answer;
      await settle(page);
      expect(liveCalls).toHaveLength(3);
      expect(JSON.parse(liveCalls[2].postData() || '{}').inputs).toEqual({
        email: 'jane@example.com',
      });
      await expect(sso).toBeHidden();
      await expect(cont).toBeVisible();
    });
  });

  test('row 14: a default-checked terms box and a prefilled SSO email send one call at mount', async ({
    page,
  }) => {
    const answer = liveAnswer(page);
    const { liveCalls, sso } = await mount(page, TERMS_FLOW, {
      email: SSO_EMAIL,
    });
    await answer;
    await settle(page);
    expect(liveCalls).toHaveLength(1);
    expect(JSON.parse(liveCalls[0].postData() || '{}').inputs).toEqual({
      email: SSO_EMAIL,
      terms: true,
    });
    await expect(sso).toBeVisible();
  });

  // P14: a failed submit brings the same screen back with an error; typing a
  // new email after that must still send the live call and apply the answer.
  test('P14: after a failed submit on the same screen, typing still sends the live call', async ({
    page,
  }) => {
    const { liveCalls, email, sso, cont } = await mount(page, FAIL_FLOW);
    await email.fill('jane@example.com');
    await settle(page);
    await expect(cont).toBeVisible();

    const back = page.waitForResponse(
      (res) => res.url().includes('/v1/flow/next') && res.status() === 200,
    );
    await cont.click();
    const body = await (await back).json();
    // The same screen, with an error text (the sign-in action failed)
    expect(body.screen?.id).toBe(`${FAIL_FLOW}/SCliveconditionsfailede2e`);
    expect(body.screen?.state?.errorText).toBeTruthy();
    await expect(cont).toBeVisible();
    await expect(sso).toBeHidden();
    await settle(page);

    const answer = liveAnswer(page);
    await email.fill('');
    await email.pressSequentially(SSO_EMAIL, { delay: 50 });
    await answer;
    await settle(page);
    expect(
      JSON.parse(liveCalls[liveCalls.length - 1].postData() || '{}').inputs,
    ).toEqual({ email: SSO_EMAIL });
    await expect(sso).toBeVisible();
    await expect(cont).toBeHidden();
  });
});
