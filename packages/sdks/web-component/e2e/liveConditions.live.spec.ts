// Live conditions against a REAL local backend.
// Only static content is mocked (page, config.json, theme.json, screen HTML,
// web-components-ui). /flow/start and /screen/condition/evaluate go to the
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
const LIVE_PATH = '/v1/flow/screen/condition/evaluate';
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
const PHONE_FLOW = 'live-conditions-phone-e2e';
const HYBRID_FLOW = 'live-conditions-hybrid-e2e';
const MIXED_FLOW = 'live-conditions-mixed-e2e';
const ACTION_FLOW = 'live-conditions-action-e2e';
const WEBAUTHN_FLOW = 'live-conditions-webauthn-e2e';
const CHOICE_FLOW = 'live-conditions-choice-e2e';
// the phone field sends "<dial code>-<digits>"; the user is stored as E.164
const PHONE_SUFFIX = String(stamp).slice(-4);
const KNOWN_PHONE_DIGITS = `415555${PHONE_SUFFIX}`;
const UNKNOWN_PHONE_DIGITS = `415556${PHONE_SUFFIX}`;
const KNOWN_PHONE = `+1${KNOWN_PHONE_DIGITS}`;

const ssoIsFalse = {
  operator: 'is-false',
  target: { type: 'context', value: 'ssoEnabled' },
};

const ssoIsTrue = {
  operator: 'is-true',
  target: { type: 'context', value: 'ssoEnabled' },
};

const unknownUser = {
  operator: 'not-equal',
  target: { type: 'context', value: 'unauthUser.status' },
  predicate: { type: 'inline', value: 'enabled' },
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

// SSO shows only when ssoEnabled AND terms is checked.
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

// The welcome text hides for an unknown user. The typed field differs per flow:
// a phone field, and the stock "Email or Phone" field (named externalId).
const welcomeFlow = (name: string, screenId: string, input: string) => ({
  name,
  ...screenTask(
    screenId,
    [input],
    [
      {
        id: 'unknown-user',
        rules: [{ atomicConditions: [unknownUser] }],
        then: { action: 'hide', componentIds: ['welcomeText'] },
      },
    ],
  ),
});
const phoneFlow = welcomeFlow(PHONE_FLOW, 'SCliveconditionsphonee2e', 'phone');
const hybridFlow = welcomeFlow(
  HYBRID_FLOW,
  'SCliveconditionshybride2e',
  'externalId',
);

// A client-side rule (nick), a server rule (user status) and one condition with both kinds.
const mixedFlow = {
  name: MIXED_FLOW,
  ...screenTask(
    'SCliveconditionsmixede2e',
    ['email', 'nick', 'terms'],
    [
      {
        id: 'client-only',
        rules: [
          {
            atomicConditions: [
              {
                operator: 'not-empty',
                target: { type: 'context', value: 'form.nick' },
              },
            ],
          },
        ],
        then: { action: 'hide', componentIds: ['clientText'] },
      },
      {
        id: 'server-only',
        rules: [{ atomicConditions: [unknownUser] }],
        then: { action: 'hide', componentIds: ['serverText'] },
      },
      {
        id: 'both-kinds',
        rules: [
          {
            atomicConditions: [
              {
                operator: 'is-false',
                target: { type: 'context', value: 'form.terms' },
              },
              unknownUser,
            ],
          },
        ],
        then: { action: 'hide', componentIds: ['bothText'] },
      },
    ],
  ),
};

// The `disable` and `read-only` actions, and the server-only operator `is-email`.
const actionFlow = {
  name: ACTION_FLOW,
  ...screenTask(
    'SCliveconditionsactione2e',
    ['email', 'note'],
    [
      {
        id: 'disable-unknown',
        rules: [{ atomicConditions: [unknownUser] }],
        then: { action: 'disable', componentIds: ['ssoButton'] },
      },
      {
        id: 'readonly-unknown',
        rules: [{ atomicConditions: [unknownUser] }],
        then: { action: 'read-only', componentIds: ['note'] },
      },
      {
        id: 'hint-until-email',
        rules: [
          {
            atomicConditions: [
              {
                operator: 'is-email',
                target: { type: 'context', value: 'form.email' },
              },
            ],
          },
        ],
        then: { action: 'hide', componentIds: ['hintText'] },
      },
    ],
  ),
};

// A passkey (webauthn) field named externalId: DescopeWc renames it `user-externalId` while empty.
const passkeyFlow = welcomeFlow(
  WEBAUTHN_FLOW,
  'SCliveconditionswebauthne2e',
  'externalId',
);

// A radio group (changes in one step) next to the typed email: hide the text for plan "pro" AND an unknown user.
const choiceFlow = {
  name: CHOICE_FLOW,
  ...screenTask(
    'SCliveconditionschoicee2e',
    ['email', 'plan'],
    [
      {
        id: 'pro-unknown',
        rules: [
          {
            atomicConditions: [
              {
                operator: 'equal',
                target: { type: 'context', value: 'form.plan' },
                predicate: { type: 'inline', value: 'pro' },
              },
              unknownUser,
            ],
          },
        ],
        then: { action: 'hide', componentIds: ['proText'] },
      },
    ],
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

const phoneScreenHtml = `
<descope-container direction="column">
  <descope-phone-field id="phone" name="phone" label="Phone" default-code="US" full-width="true"></descope-phone-field>
  <descope-text id="welcomeText">Welcome back</descope-text>
  <descope-button id="ssoButton" data-type="button" full-width="true">Continue</descope-button>
</descope-container>`;

const hybridScreenHtml = `
<descope-container direction="column">
  <descope-hybrid-field id="externalId" name="externalId" label="Email or Phone" full-width="true"></descope-hybrid-field>
  <descope-text id="welcomeText">Welcome back</descope-text>
  <descope-button id="ssoButton" data-type="button" full-width="true">Continue</descope-button>
</descope-container>`;

const mixedScreenHtml = `
<descope-container direction="column">
  <descope-email-field id="email" name="email" label="Email" full-width="true"></descope-email-field>
  <descope-text-field id="nick" name="nick" label="Nick" full-width="true"></descope-text-field>
  <descope-checkbox id="terms" name="terms" label="I accept" checked="true"></descope-checkbox>
  <descope-text id="clientText">Client text</descope-text>
  <descope-text id="serverText">Server text</descope-text>
  <descope-text id="bothText">Both text</descope-text>
  <descope-button id="ssoButton" data-type="button" full-width="true">Continue</descope-button>
</descope-container>`;

const actionScreenHtml = `
<descope-container direction="column">
  <descope-email-field id="email" name="email" label="Email" full-width="true"></descope-email-field>
  <descope-text-field id="note" name="note" label="Note" full-width="true"></descope-text-field>
  <descope-text id="hintText">Type a full email</descope-text>
  <descope-button id="ssoButton" data-type="button" full-width="true">Continue</descope-button>
</descope-container>`;

const passkeyScreenHtml = `
<descope-container direction="column">
  <descope-text-field id="externalId" name="externalId" autocomplete="webauthn" label="Login" full-width="true"></descope-text-field>
  <descope-text id="welcomeText">Welcome back</descope-text>
  <descope-button id="ssoButton" data-type="button" full-width="true">Continue</descope-button>
</descope-container>`;

const choiceScreenHtml = `
<descope-container direction="column">
  <descope-email-field id="email" name="email" label="Email" full-width="true"></descope-email-field>
  <descope-radio-group id="plan" name="plan" label="Plan">
    <descope-radio-button value="free" label="Free"></descope-radio-button>
    <descope-radio-button value="pro" label="Pro"></descope-radio-button>
  </descope-radio-group>
  <descope-text id="proText">Pro text</descope-text>
  <descope-button id="ssoButton" data-type="button" full-width="true">Continue</descope-button>
</descope-container>`;

// The browser drops the flow nonce header, so the server itself answers 403 (nothing is faked).
const refuseLiveCalls = async (page: Page) => {
  await page.route(`**${LIVE_PATH}`, (route) => {
    const headers = { ...route.request().headers() };
    delete headers['x-descope-flow-nonce'];
    return route.continue({ headers });
  });
  // wrapped in an object: awaiting the helper must not wait for the response
  return {
    refused: page.waitForResponse(
      (res) => res.url().includes(LIVE_PATH) && res.status() === 403,
    ),
  };
};

// Screen HTML by flow-id suffix; any other flow gets screenHtml.
const screenHtmlBySuffix: Record<string, string> = {
  hybride2e: hybridScreenHtml,
  mixede2e: mixedScreenHtml,
  actione2e: actionScreenHtml,
  phonee2e: phoneScreenHtml,
  webauthne2e: passkeyScreenHtml,
  choicee2e: choiceScreenHtml,
};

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
    await mgmt('/v1/mgmt/flow/import', {
      flowId: PHONE_FLOW,
      flow: { id: PHONE_FLOW, name: PHONE_FLOW, dsl: phoneFlow },
      screens: [],
    });
    await mgmt('/v1/mgmt/flow/import', {
      flowId: HYBRID_FLOW,
      flow: { id: HYBRID_FLOW, name: HYBRID_FLOW, dsl: hybridFlow },
      screens: [],
    });
    await mgmt('/v1/mgmt/flow/import', {
      flowId: MIXED_FLOW,
      flow: { id: MIXED_FLOW, name: MIXED_FLOW, dsl: mixedFlow },
      screens: [],
    });
    await mgmt('/v1/mgmt/flow/import', {
      flowId: ACTION_FLOW,
      flow: { id: ACTION_FLOW, name: ACTION_FLOW, dsl: actionFlow },
      screens: [],
    });
    await mgmt('/v1/mgmt/flow/import', {
      flowId: WEBAUTHN_FLOW,
      flow: { id: WEBAUTHN_FLOW, name: WEBAUTHN_FLOW, dsl: passkeyFlow },
      screens: [],
    });
    await mgmt('/v1/mgmt/flow/import', {
      flowId: CHOICE_FLOW,
      flow: { id: CHOICE_FLOW, name: CHOICE_FLOW, dsl: choiceFlow },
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
    await mgmt('/v1/mgmt/user/create', {
      loginId: KNOWN_PHONE,
      phone: KNOWN_PHONE,
      verifiedPhone: true,
    });
    await mgmt('/v1/mgmt/user/update/status', {
      loginId: KNOWN_PHONE,
      status: 'enabled',
    });
  });

  test.afterAll(async () => {
    if (!PROJECT_ID || !MANAGEMENT_KEY) return;
    await mgmt('/v1/mgmt/user/delete', { loginId: KNOWN_EMAIL }).catch(
      () => {},
    );
    await mgmt('/v1/mgmt/user/delete', { loginId: KNOWN_PHONE }).catch(
      () => {},
    );
    if (tenantId)
      await mgmt('/v1/mgmt/tenant/delete', { id: tenantId }).catch(() => {});
  });

  const mount = async (
    page: Page,
    flowId: string,
    form?: Record<string, string | boolean>,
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
        return route.fulfill({
          contentType: 'text/html',
          body:
            Object.entries(screenHtmlBySuffix).find(([suffix]) =>
              url.includes(suffix),
            )?.[1] ?? screenHtml,
        });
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
      phone: wc.locator('descope-phone-field input[type="tel"]'),
      hybrid: wc.locator('descope-hybrid-field input[inputmode="email"]'),
      sso,
      cont: wc.locator('descope-button#continueButton'),
      welcome: wc.locator('descope-text#welcomeText'),
    };
  };

  const liveAnswer = (page: Page) =>
    page.waitForResponse(
      (res) => res.url().includes(LIVE_PATH) && res.status() === 200,
    );

  const countNext = (page: Page) => {
    const nexts: Request[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/v1/flow/next')) nexts.push(req);
    });
    return nexts;
  };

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
    test(`a ${status} on the live call drops the old answer, the next input recovers`, async ({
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

  // A REAL refusal: the server answers 403 itself
  // (nothing is faked in the response). The screen stays as rendered and submit still works.
  test('a real 403 from the server keeps the render state, and a click still submits', async ({
    page,
  }) => {
    const { email, sso, cont } = await mount(page, MAIN_FLOW);
    const nexts = countNext(page);
    const { refused } = await refuseLiveCalls(page);
    await email.pressSequentially(SSO_EMAIL, { delay: 30 });
    await refused;
    await settle(page);
    // no answer was applied: the SSO button stays hidden, Continue stays visible
    await expect(sso).toBeHidden();
    await expect(cont).toBeVisible();

    // click: submits once
    await cont.click();
    await expect.poll(() => nexts.length).toBe(1);
  });

  test('after a real 403, Enter submits the visible button', async ({
    page,
  }) => {
    const { email, cont } = await mount(page, MAIN_FLOW);
    const nexts = countNext(page);
    const { refused } = await refuseLiveCalls(page);
    await email.pressSequentially(SSO_EMAIL, { delay: 30 });
    await refused;
    await expect(cont).toBeVisible();
    await email.press('Enter');
    await expect.poll(() => nexts.length).toBe(1);
  });

  test('a default-checked terms box and a prefilled SSO email send one call at mount', async ({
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
  test('after a failed submit on the same screen, typing still sends the live call', async ({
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

  // A click or Enter right after typing, before the live answer lands.
  // Submit waits for the pending answer; if the answer hides the clicked
  // button, the click is dropped. Counted by `/v1/flow/next` requests.
  test('a click right after typing an SSO domain is dropped when the answer hides the button', async ({
    page,
  }) => {
    const nexts = countNext(page);
    const { email, sso, cont } = await mount(page, FAIL_FLOW);
    const answer = liveAnswer(page);
    await email.pressSequentially(SSO_EMAIL, { delay: 20 });
    // before the debounce (300ms) has even sent the call
    await cont.click();
    await answer;
    await settle(page);
    await expect(sso).toBeVisible();
    await expect(cont).toBeHidden();
    expect(nexts).toHaveLength(0);
  });

  test('a click right after typing a public domain waits for the answer and submits once', async ({
    page,
  }) => {
    const nexts = countNext(page);
    const { email, cont } = await mount(page, FAIL_FLOW);
    const answer = liveAnswer(page);
    await email.pressSequentially('jane@example.com', { delay: 20 });
    await cont.click();
    await answer;
    await settle(page);
    expect(nexts).toHaveLength(1);
    expect(JSON.parse(nexts[0].postData() || '{}').interactionId).toBe(
      'continueButton',
    );
  });

  test('Enter right after typing an SSO domain waits for the answer and submits the SSO button', async ({
    page,
  }) => {
    const nexts = countNext(page);
    const { email, sso, cont } = await mount(page, FAIL_FLOW);
    const answer = liveAnswer(page);
    await email.pressSequentially(SSO_EMAIL, { delay: 20 });
    await email.press('Enter');
    await answer;
    await settle(page);
    await expect(sso).toBeVisible();
    await expect(cont).toBeHidden();
    expect(nexts).toHaveLength(1);
    expect(JSON.parse(nexts[0].postData() || '{}').interactionId).toBe(
      'ssoButton',
    );
  });

  test('Enter right after typing a public domain submits once', async ({
    page,
  }) => {
    const nexts = countNext(page);
    const { email } = await mount(page, FAIL_FLOW);
    const answer = liveAnswer(page);
    await email.pressSequentially('jane@example.com', { delay: 20 });
    await email.press('Enter');
    await answer;
    await settle(page);
    expect(nexts).toHaveLength(1);
    expect(JSON.parse(nexts[0].postData() || '{}').interactionId).toBe(
      'continueButton',
    );
  });

  test('after a page reload, typing still gets a live answer', async ({
    page,
  }) => {
    const { liveCalls, email, sso, cont } = await mount(page, MAIN_FLOW);
    let answer = liveAnswer(page);
    await email.pressSequentially(SSO_EMAIL, { delay: 30 });
    await answer;
    await expect(sso).toBeVisible();

    await page.reload();
    await sso.waitFor({ state: 'attached', timeout: 30000 });
    const callsBefore = liveCalls.length;

    answer = liveAnswer(page);
    await email.fill('');
    await email.pressSequentially('jane@example.com', { delay: 30 });
    const res = await answer;
    expect(res.status()).toBe(200);
    expect(liveCalls.length).toBeGreaterThan(callsBefore);
    await expect(sso).toBeHidden();
    await expect(cont).toBeVisible();
  });

  test('a phone field sends "<dial code>-<digits>" and the server finds the user', async ({
    page,
  }) => {
    const { liveCalls, phone, welcome } = await mount(page, PHONE_FLOW);
    await expect(welcome).toBeHidden();

    let answer = liveAnswer(page);
    await phone.pressSequentially(KNOWN_PHONE_DIGITS, { delay: 30 });
    await answer;
    await expect(welcome).toBeVisible();
    const last = liveCalls[liveCalls.length - 1];
    expect(JSON.parse(last.postData() || '{}').inputs).toEqual({
      phone: `+1-${KNOWN_PHONE_DIGITS}`,
    });

    answer = liveAnswer(page);
    await phone.fill(UNKNOWN_PHONE_DIGITS);
    await answer;
    await expect(welcome).toBeHidden();
  });

  test('an "Email or Phone" field finds a known email and a partial value finds nothing', async ({
    page,
  }) => {
    const { liveCalls, hybrid, welcome } = await mount(page, HYBRID_FLOW);
    await expect(welcome).toBeHidden();
    const lastInputs = () =>
      JSON.parse(liveCalls[liveCalls.length - 1].postData() || '{}').inputs;

    let answer = liveAnswer(page);
    await hybrid.fill(KNOWN_EMAIL);
    await answer;
    await expect(welcome).toBeVisible();
    expect(lastInputs()).toEqual({ externalId: KNOWN_EMAIL });

    // a partial value of the known email: no user, the text hides again
    // (that no lookup runs for it is proved by the Go test, not visible here)
    answer = liveAnswer(page);
    await hybrid.fill(KNOWN_EMAIL.slice(0, 6));
    await answer;
    await expect(welcome).toBeHidden();
  });

  test('a client rule, a server rule and a mixed condition on one screen', async ({
    page,
  }) => {
    // the checked box only counts in the form once it is passed in, as in the terms test
    const { liveCalls, email } = await mount(page, MIXED_FLOW, {
      terms: true,
    });
    const wc = page.locator('descope-wc');
    const clientText = wc.locator('descope-text#clientText');
    const serverText = wc.locator('descope-text#serverText');
    const bothText = wc.locator('descope-text#bothText');
    await settle(page);
    // nothing typed: user unknown, terms checked
    await expect(clientText).toBeVisible();
    await expect(serverText).toBeHidden();
    await expect(bothText).toBeVisible();

    // client rule only: applies at once, and no live call is sent for the nick field
    const before = liveCalls.length;
    await wc.locator('descope-text-field input').fill('x');
    await expect(clientText).toBeHidden();
    await settle(page);
    expect(liveCalls.length).toBe(before);

    // server rule follows the answer
    let answer = liveAnswer(page);
    await email.fill(KNOWN_EMAIL);
    await answer;
    await expect(serverText).toBeVisible();
    await expect(bothText).toBeVisible();

    // mixed: hidden only when terms is unchecked AND the user is unknown
    await wc.locator('descope-checkbox').click();
    await settle(page);
    await expect(bothText).toBeVisible(); // known user
    answer = liveAnswer(page);
    await email.fill(UNKNOWN_EMAIL);
    await answer;
    await expect(serverText).toBeHidden();
    await expect(bothText).toBeHidden(); // unchecked and unknown
    await expect(clientText).toBeHidden(); // still decided by the nick
  });

  test('disable, read-only and is-email follow the live answer; a click on a disabled button sends nothing', async ({
    page,
  }) => {
    const { email } = await mount(page, ACTION_FLOW);
    const wc = page.locator('descope-wc');
    const button = wc.locator('descope-button#ssoButton');
    const note = wc.locator('descope-text-field#note');
    const hint = wc.locator('descope-text#hintText');
    const nexts = countNext(page);
    await settle(page);
    // unknown user: button disabled, note read-only, hint shown (not an email yet)
    await expect(button).toHaveAttribute('disabled', 'true');
    await expect(note).toHaveAttribute('readonly', 'true');
    await expect(hint).toBeVisible();

    // a complete email of an unknown user: hint gone (is-email), button still disabled
    let answer = liveAnswer(page);
    await email.fill(UNKNOWN_EMAIL);
    await answer;
    await expect(hint).toBeHidden();
    await expect(button).toHaveAttribute('disabled', 'true');
    await button.click({ force: true });
    await settle(page);
    expect(nexts.length).toBe(0);

    // a known user: button enabled, note editable, one click sends one next
    answer = liveAnswer(page);
    await email.fill(KNOWN_EMAIL);
    await answer;
    // descope-button is a custom element, so toBeEnabled() would not see its disabled attribute
    // eslint-disable-next-line jest-dom/prefer-enabled-disabled
    await expect(button).not.toHaveAttribute('disabled', 'true');
    await expect(note).not.toHaveAttribute('readonly', 'true');
    await button.click();
    await expect.poll(() => nexts.length).toBe(1);
  });

  test('an "Email or Phone" field finds a known phone', async ({ page }) => {
    const { liveCalls, hybrid, welcome } = await mount(page, HYBRID_FLOW);
    await expect(welcome).toBeHidden();
    const answer = liveAnswer(page);
    // digits switch the field to its phone mode
    await hybrid.fill(KNOWN_PHONE);
    await answer;
    await expect(welcome).toBeVisible();
    expect(
      JSON.parse(liveCalls[liveCalls.length - 1].postData() || '{}').inputs,
    ).toEqual({ externalId: `+1-${KNOWN_PHONE.slice(1)}` }); // the field joins its dial code to what was typed
  });

  // Enter skips a button hidden by a condition on every flow, toggle off included
  test('toggle off: Enter skips the hidden SSO button and submits the visible one', async ({
    page,
  }) => {
    const nexts = countNext(page);
    const { email, sso, cont } = await mount(page, OFF_FLOW);
    await expect(sso).toBeHidden();
    await expect(cont).toBeVisible();
    await email.fill('jane@example.com');
    await email.press('Enter');
    await expect.poll(() => nexts.length).toBe(1);
    expect(JSON.parse(nexts[0].postData() || '{}').interactionId).toBe(
      'continueButton',
    );
  });

  // Enter waits at most 1000ms for the live answer, and the submit waits up to
  // another 1000ms. The answer is delayed past both, so a regressed Enter that
  // carried on after the first wait would submit a stale button and fail here.
  test('Enter while the live answer takes over a second submits nothing; Enter again after it lands submits', async ({
    page,
  }) => {
    const nexts = countNext(page);
    const { email, sso, cont } = await mount(page, FAIL_FLOW);
    await page.route(`**${LIVE_PATH}`, async (route) => {
      await new Promise((resolve) => {
        setTimeout(resolve, 2500);
      });
      await route.continue();
    });
    const answer = liveAnswer(page);
    await email.pressSequentially(SSO_EMAIL, { delay: 20 });
    await email.press('Enter');
    await answer;
    await settle(page);
    await expect(sso).toBeVisible();
    await expect(cont).toBeHidden();
    expect(nexts).toHaveLength(0);

    await email.press('Enter');
    await expect.poll(() => nexts.length).toBe(1);
    expect(JSON.parse(nexts[0].postData() || '{}').interactionId).toBe(
      'ssoButton',
    );
  });

  // The SDK retries a failed /next (2s later), so one dropped request is
  // recovered by the retry, not by the submit's catch block.
  test('one dropped /next is retried by the SDK, the button works again, and the next click sends', async ({
    page,
  }) => {
    const nexts = countNext(page);
    const { email, cont } = await mount(page, FAIL_FLOW);
    await email.fill('jane@example.com');
    await settle(page);
    await page.route('**/v1/flow/next', (route) => route.abort(), {
      times: 1,
    });
    await cont.click();
    await expect.poll(() => nexts.length).toBeGreaterThanOrEqual(2); // the dropped one and the retry
    await expect(cont).not.toHaveAttribute('loading', 'true', {
      timeout: 15000,
    });
    const before = nexts.length;
    await cont.click();
    await expect.poll(() => nexts.length).toBeGreaterThan(before);
  });

  // The browser support for passkey autofill and the passkey start call are
  // stood in for (a headless browser has no authenticator); the field rename
  // and the live call are real.
  test('a passkey field renamed user-<name> while empty still drives a live condition', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'PublicKeyCredential', {
        value: Object.assign(() => {}, {
          isConditionalMediationAvailable: async () => true,
          isUserVerifyingPlatformAuthenticatorAvailable: async () => true,
        }),
      });
      navigator.credentials.get = () => new Promise(() => {});
    });
    await page.route('**/v1/auth/webauthn/signin/start', (route) =>
      route.fulfill({
        json: {
          transactionId: 'tx',
          options: JSON.stringify({
            publicKey: { challenge: 'AAAA', userVerification: 'preferred' },
          }),
        },
      }),
    );
    const { liveCalls, welcome } = await mount(page, WEBAUTHN_FLOW);
    const wc = page.locator('descope-wc');
    const field = wc.locator('descope-text-field#externalId');
    const input = field.locator('input');
    // the rename happens while the field is empty
    await expect(field).toHaveAttribute('name', 'user-externalId');
    await expect(welcome).toBeHidden();

    const answer = liveAnswer(page);
    await input.fill(KNOWN_EMAIL);
    await answer;
    await expect(welcome).toBeVisible();
    await expect(field).toHaveAttribute('name', 'externalId');
    expect(
      JSON.parse(liveCalls[liveCalls.length - 1].postData() || '{}').inputs,
    ).toEqual({ externalId: KNOWN_EMAIL });
  });

  test('a radio group pick is sent as a live input', async ({ page }) => {
    const { liveCalls, email } = await mount(page, CHOICE_FLOW);
    const wc = page.locator('descope-wc');
    const proText = wc.locator('descope-text#proText');
    await expect(proText).toBeVisible();

    let answer = liveAnswer(page);
    await wc.locator('descope-radio-button[value="pro"]').click();
    await answer;
    // plan is pro and the (empty) email is an unknown user
    await expect(proText).toBeHidden();
    expect(
      JSON.parse(liveCalls[liveCalls.length - 1].postData() || '{}').inputs,
    ).toMatchObject({ plan: 'pro' });

    answer = liveAnswer(page);
    await email.fill(KNOWN_EMAIL);
    await answer;
    await expect(proText).toBeVisible();
    expect(
      JSON.parse(liveCalls[liveCalls.length - 1].postData() || '{}').inputs,
    ).toEqual({ email: KNOWN_EMAIL, plan: 'pro' });
  });
});
