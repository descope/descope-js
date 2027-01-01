// Click conditions against a REAL local backend. Only static content (page,
// config.json, theme.json, screen HTML, web-components-ui) and the OAuth
// provider page are mocked. All flow requests go to the backend.
//
// Run: pnpm build && pnpm test:e2e:live (see playwright.live.config.ts).
// DESCOPE_E2E_WC_BUNDLE runs another SDK bundle. With DESCOPE_E2E_OLD_SDK=1
// only the cases for an SDK without click conditions run. With
// DESCOPE_E2E_CLICK_OFF=1 (backend runs with
// ORCHESTRATION_SERVICE_CLICK_CONDITIONS=false) only the kill switch case runs.
// DESCOPE_E2E_HOSTED_DIR is a hosted login page build that bundles this SDK.
import { chromium, expect, test, Locator, Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const PROJECT_ID = process.env.DESCOPE_E2E_PROJECT_ID || '';
const MANAGEMENT_KEY = process.env.DESCOPE_E2E_MANAGEMENT_KEY || '';
const BASE_URL = process.env.DESCOPE_E2E_BASE_URL || 'http://localhost:8000';
const OLD_SDK = !!process.env.DESCOPE_E2E_OLD_SDK;
const CLICK_OFF = !!process.env.DESCOPE_E2E_CLICK_OFF;
const HOSTED_DIR = process.env.DESCOPE_E2E_HOSTED_DIR || '';

const PAGE_URL = 'http://localhost:3000/';
const STATIC_URL = 'https://static.e2e.test/pages';
const COMPONENTS_VERSION = '1.2.3';
const WC_BUNDLE = path.resolve(
  process.env.DESCOPE_E2E_WC_BUNDLE || path.join(__dirname, '../dist/index.js'),
);

const stamp = Date.now();
const SSO_DOMAIN = `click${stamp}.com`;
const SSO_EMAIL = `jane@${SSO_DOMAIN}`;

const emailHas = (value: string, field = 'email') => ({
  operator: 'contains',
  target: { type: 'context', value: `form.${field}` },
  predicate: { type: 'inline', value },
});

const ssoEnabled = {
  operator: 'is-true',
  target: { type: 'context', value: 'ssoEnabled' },
};
const expectTarget = (go: Locator, hidden: boolean) =>
  hidden ? expect(go).toHaveClass(/\bhidden\b/) : expect(go).toBeVisible();
const clientGo = {
  operator: 'equal',
  target: { type: 'context', value: 'client.go' },
  predicate: { type: 'inline', value: 'yes' },
};

const locked = {
  operator: 'not-equal',
  target: { type: 'context', value: 'form.unlock' },
  predicate: { type: 'inline', value: 'open' },
};

const condition = (
  id: string,
  atomic: unknown,
  action: string,
  componentId: string,
) => ({
  id,
  rules: [{ atomicConditions: [atomic] }],
  then: { action, componentIds: [componentId] },
});

const screenTask = (
  id: string,
  screenId: string,
  inputKeys: string[],
  rules: { interactionId: string; taskId: string }[],
  extra: Record<string, unknown> = {},
) => ({
  id,
  name: `Screen ${id}`,
  type: 'screen',
  screenId,
  allInputKeys: inputKeys,
  inputKeys,
  calculatedInputKeys: true,
  next: { rules },
  ...extra,
});

const flowOf = (name: string, tasks: Record<string, unknown>) => ({
  name,
  startTask: '1',
  tasks: {
    start: { id: 'start', name: 'start', next: { rules: [{ taskId: '1' }] } },
    ...tasks,
  },
});

const DONE = 'SCclickdonee2e';

// one screen with click conditions, then a "done" screen
const simpleFlow = (
  name: string,
  screenId: string,
  inputKeys: string[],
  componentsConditions: unknown[],
  extra: Record<string, unknown> = {},
) =>
  flowOf(name, {
    '1': screenTask(
      '1',
      screenId,
      inputKeys,
      [{ interactionId: 'go', taskId: '2' }],
      { componentsConditions, ...extra },
    ),
    '2': screenTask('2', DONE, [], []),
  });

const CLIENT_FLOW = 'click-client-e2e';
const LIVE_FLOW = 'click-live-e2e';
const BE_FLOW = 'click-be-e2e';
const HIDDEN_FLOW = 'click-hidden-e2e';
const DISABLED_FLOW = 'click-disabled-e2e';
const FAIL_FLOW = 'click-failed-submit-e2e';
const REDIRECT_FLOW = 'click-redirect-e2e';
const BACK_FLOW = 'click-back-e2e';
const PREFILLED_FLOW = 'click-prefilled-required-e2e';

const flows: Record<string, unknown> = {
  [CLIENT_FLOW]: simpleFlow(
    CLIENT_FLOW,
    'SCclickemaile2e',
    ['email'],
    [condition('c', emailHas('@go.test'), 'click', 'go')],
  ),
  [LIVE_FLOW]: simpleFlow(
    LIVE_FLOW,
    'SCclickemaile2e',
    ['email'],
    [condition('c', ssoEnabled, 'click', 'go')],
    { liveConditionsEnabled: true },
  ),
  [BE_FLOW]: simpleFlow(
    BE_FLOW,
    'SCclickemaile2e',
    ['email'],
    [condition('c', clientGo, 'click', 'go')],
  ),
  [HIDDEN_FLOW]: simpleFlow(
    HIDDEN_FLOW,
    'SCclickcodee2e',
    ['code', 'unlock'],
    [
      condition('h', locked, 'hide', 'go'),
      condition('c', emailHas('go', 'code'), 'click', 'go'),
    ],
  ),
  [DISABLED_FLOW]: simpleFlow(
    DISABLED_FLOW,
    'SCclickcodee2e',
    ['code', 'unlock'],
    [
      condition('d', locked, 'disable', 'go'),
      condition('c', emailHas('go', 'code'), 'click', 'go'),
    ],
  ),
  // the sign-in fails (no password), and the same screen returns with an error
  [FAIL_FLOW]: flowOf(FAIL_FLOW, {
    '1': screenTask(
      '1',
      'SCclickemaile2e',
      ['email'],
      [{ interactionId: 'go', taskId: '2' }],
      {
        componentsConditions: [
          condition('c', emailHas('@go.test'), 'click', 'go'),
        ],
      },
    ),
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
  }),
  [REDIRECT_FLOW]: flowOf(REDIRECT_FLOW, {
    '1': screenTask(
      '1',
      'SCclickemaile2e',
      ['email'],
      [{ interactionId: 'go', taskId: '2' }],
      {
        componentsConditions: [
          condition('c', emailHas('@go.test'), 'click', 'go'),
        ],
      },
    ),
    '2': {
      id: '2',
      name: 'OAuth',
      type: 'automated',
      action: 'oauth-start',
      arguments: {
        defaultProvider: { type: 'inline', value: 'google' },
        exchangeStepId: { type: 'inline', value: '3' },
        redirectUrl: { type: 'inline', value: '' },
      },
      next: { rules: [{ interactionId: 'success', taskId: '3' }] },
    },
    '3': {
      id: '3',
      name: 'Exchange',
      type: 'automated',
      action: 'exchange-oauth-code',
      next: { rules: [{ interactionId: 'success', taskId: '4' }] },
    },
    '4': {
      id: '4',
      name: 'End',
      type: 'automated',
      action: 'logged-in',
      next: {},
    },
  }),
  [BACK_FLOW]: flowOf(BACK_FLOW, {
    '1': screenTask(
      '1',
      'SCclickemaile2e',
      ['email'],
      [{ interactionId: 'go', taskId: '2' }],
      { componentsConditions: [condition('c', clientGo, 'click', 'go')] },
    ),
    '2': screenTask(
      '2',
      'SCclickbacke2e',
      [],
      [{ interactionId: 'back', taskId: '1' }],
    ),
  }),
  [PREFILLED_FLOW]: simpleFlow(
    PREFILLED_FLOW,
    'SCclickprefillede2e',
    ['first', 'code'],
    [condition('c', emailHas('go', 'code'), 'click', 'go')],
  ),
};

const button = (id: string, text: string) =>
  `<descope-button id="${id}" data-type="button" full-width="true">${text}</descope-button>`;
const textField = (name: string, attrs = '') =>
  `<descope-text-field id="${name}" name="${name}" label="${name}" ${attrs}></descope-text-field>`;
const container = (content: string) =>
  `<descope-container direction="column">${content}</descope-container>`;

// Hand-written stand-ins for the rendered screen HTML
const screens: Record<string, string> = {
  SCclickemaile2e: container(
    `<descope-email-field id="email" name="email" label="Email"></descope-email-field>${button(
      'go',
      'Go',
    )}`,
  ),
  SCclickcodee2e: container(
    textField('code') + textField('unlock') + button('go', 'Go'),
  ),
  SCclickprefillede2e: container(
    textField('first', 'required="true"') +
      textField('code') +
      button('go', 'Go'),
  ),
  SCclickbacke2e: container(button('back', 'Back')),
  [DONE]: container('<descope-text id="done">Done</descope-text>'),
  SCclickpasswde2e: container(
    `<descope-email-field id="email" name="email" label="Email"></descope-email-field>${textField(
      'password',
    )}${button('go', 'Go')}${button('extra', 'Extra')}`,
  ),
  // the input that offers passkeys in the browser autofill
  SCclickautofille2e: container(
    `<input id="login" name="login" autocomplete="webauthn" />${textField(
      'code',
    )}${button('go', 'Go')}`,
  ),
};
// a password rule next to a live rule, on a screen with no click condition
const LIVE_PASSWORD_FLOW = 'click-live-password-rule-e2e';
flows[LIVE_PASSWORD_FLOW] = simpleFlow(
  LIVE_PASSWORD_FLOW,
  'SCclickpasswde2e',
  ['email', 'password'],
  [
    condition('p', emailHas('hide', 'password'), 'hide', 'extra'),
    condition('d', ssoEnabled, 'disable', 'go'),
  ],
  { liveConditionsEnabled: true },
);

// the same screen with a click condition
const LIVE_PASSWORD_CLICK_FLOW = 'click-live-password-click-e2e';
flows[LIVE_PASSWORD_CLICK_FLOW] = simpleFlow(
  LIVE_PASSWORD_CLICK_FLOW,
  'SCclickpasswde2e',
  ['email', 'password'],
  [
    condition('p', emailHas('hide', 'password'), 'hide', 'extra'),
    condition('d', ssoEnabled, 'disable', 'go'),
    condition('c', emailHas('pressme'), 'click', 'go'),
  ],
  { liveConditionsEnabled: true },
);

// presses when no user has the email the flow starts with
const NO_USER_FLOW = 'click-no-user-e2e';
flows[NO_USER_FLOW] = simpleFlow(
  NO_USER_FLOW,
  'SCclickpasswde2e',
  ['email', 'password'],
  [
    condition(
      'c',
      {
        operator: 'empty',
        target: { type: 'context', value: 'unauthUser.userId' },
      },
      'click',
      'go',
    ),
  ],
);

const AUTOFILL_FLOW = 'click-passkey-autofill-e2e';
flows[AUTOFILL_FLOW] = simpleFlow(
  AUTOFILL_FLOW,
  'SCclickautofille2e',
  ['login', 'code'],
  [condition('c', emailHas('go', 'code'), 'click', 'go')],
);
// an empty required field on the screen that is met at load
const REQUIRED_EMPTY_FLOW = 'click-required-empty-e2e';
flows[REQUIRED_EMPTY_FLOW] = simpleFlow(
  REQUIRED_EMPTY_FLOW,
  'SCclickprefillede2e',
  ['first', 'code'],
  [condition('c', clientGo, 'click', 'go')],
);

// the failing sign-in again, with a condition the server answers while typing
const LIVE_FAIL_FLOW = 'click-live-failed-submit-e2e';
const failTasks = (flows[FAIL_FLOW] as any).tasks;
flows[LIVE_FAIL_FLOW] = {
  ...(flows[FAIL_FLOW] as object),
  name: LIVE_FAIL_FLOW,
  tasks: {
    ...failTasks,
    '1': {
      ...failTasks['1'],
      componentsConditions: (flows[LIVE_FLOW] as any).tasks['1']
        .componentsConditions,
      liveConditionsEnabled: true,
    },
  },
};

// the same, with the target hidden by the backend when `when` is met
const hiddenTarget = (base: string, id: string, when: unknown = clientGo) => {
  const { tasks } = flows[base] as any;
  flows[id] = {
    ...(flows[base] as object),
    name: id,
    tasks: {
      ...tasks,
      '1': {
        ...tasks['1'],
        componentsConditions: [
          ...tasks['1'].componentsConditions,
          condition('h', when, 'hide', 'go'),
        ],
      },
    },
  };
};
const HIDDEN_FAIL_FLOW = 'click-hidden-failed-submit-e2e';
const LIVE_HIDDEN_FAIL_FLOW = 'click-live-hidden-failed-submit-e2e';
hiddenTarget(FAIL_FLOW, HIDDEN_FAIL_FLOW);
hiddenTarget(LIVE_FAIL_FLOW, LIVE_HIDDEN_FAIL_FLOW);
const HIDDEN_BACK_FLOW = 'click-hidden-back-e2e';
hiddenTarget(BACK_FLOW, HIDDEN_BACK_FLOW);

// one live answer both hides the target and presses it
const LIVE_SAME_RULE_FLOW = 'click-live-hide-and-click-e2e';
hiddenTarget(LIVE_FAIL_FLOW, LIVE_SAME_RULE_FLOW, ssoEnabled);

// the browser meets the click, only the server knows the target is disabled
const LIVE_DISABLE_FLOW = 'click-client-live-disable-e2e';
flows[LIVE_DISABLE_FLOW] = simpleFlow(
  LIVE_DISABLE_FLOW,
  'SCclickemaile2e',
  ['email'],
  [
    condition('c', emailHas('@click'), 'click', 'go'),
    condition('d', ssoEnabled, 'disable', 'go'),
  ],
  { liveConditionsEnabled: true },
);

// the OAuth provider opens in a popup
const POPUP_FLOW = 'click-popup-e2e';
const redirectTasks = (flows[REDIRECT_FLOW] as any).tasks;
flows[POPUP_FLOW] = {
  ...(flows[REDIRECT_FLOW] as object),
  name: POPUP_FLOW,
  tasks: {
    ...redirectTasks,
    '2': {
      ...redirectTasks['2'],
      arguments: {
        ...redirectTasks['2'].arguments,
        popup: { type: 'inline', value: true },
      },
    },
  },
};

// the click target starts a passkey sign up
const PASSKEY_FLOW = 'click-passkey-e2e';
flows[PASSKEY_FLOW] = flowOf(PASSKEY_FLOW, {
  '1': screenTask(
    '1',
    'SCclickemaile2e',
    ['email'],
    [{ interactionId: 'go', taskId: '2' }],
    {
      componentsConditions: [
        condition('c', emailHas('@go.test'), 'click', 'go'),
      ],
    },
  ),
  '2': {
    id: '2',
    name: 'Passkey Start',
    type: 'automated',
    action: 'webauthn-sign-up-start',
    arguments: { finishStepId: { type: 'inline', value: '3' } },
    next: { rules: [{ interactionId: 'success', taskId: '3' }] },
  },
  '3': {
    id: '3',
    name: 'Passkey Finish',
    type: 'automated',
    action: 'webauthn-sign-up-finish',
    next: { rules: [{ interactionId: 'success', taskId: '4' }] },
  },
  '4': screenTask('4', DONE, [], []),
});
const PASSKEY_EMAILS = {
  ok: `passkey-ok-${stamp}@go.test`,
  failed: `passkey-failed-${stamp}@go.test`,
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

const mount = async (
  page: Page,
  flowId: string,
  {
    form,
    client,
    restartOnError,
    customScreen,
    hosted,
  }: {
    form?: Record<string, string>;
    client?: Record<string, string>;
    restartOnError?: boolean;
    // every screen is taken over by onScreenUpdate
    customScreen?: boolean;
    // serve the hosted login page build instead of a bare <descope-wc>
    hosted?: boolean;
  } = {},
) => {
  // interaction ids of the flow/next requests, in order
  const submits: string[] = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().includes('/v1/flow/next'))
      submits.push(JSON.parse(req.postData() || '{}').interactionId);
  });
  const attr = (name: string, value?: Record<string, string>) =>
    value ? ` ${name}='${JSON.stringify(value)}'` : '';
  await page.route(/^http:\/\/localhost:3000\/(\?.*)?$/, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><body>
<descope-wc project-id="${PROJECT_ID}" flow-id="${flowId}" base-url="${BASE_URL}"
  base-static-url="${STATIC_URL}"${attr('form', form)}${attr(
    'client',
    client,
  )}${restartOnError ? ' restart-on-error="true"' : ''}></descope-wc>
<script src="/wc.js"></script>${
        customScreen
          ? `<script>window.customContexts = [];
document.querySelector('descope-wc').onScreenUpdate = (name, context) => {
  window.customContexts.push(context);
  return true;
};</script>`
          : ''
      }</body></html>`,
    }),
  );
  if (hosted) {
    await page.route(`${PAGE_URL}**`, (route) => {
      // the build is served under its "homepage" path
      const pathname = new URL(route.request().url()).pathname.replace(
        /^\/login/,
        '',
      );
      // the runtime env of the deployment
      if (pathname.endsWith('/env.js'))
        return route.fulfill({
          contentType: 'application/javascript',
          body: `window.env = ${JSON.stringify({
            REACT_APP_DESCOPE_BASE_URL: BASE_URL,
            REACT_APP_CONTENT_BASE_URL: STATIC_URL,
          })}`,
        });
      const file = path.join(HOSTED_DIR, pathname);
      return route.fulfill({
        path:
          fs.existsSync(file) && fs.statSync(file).isFile()
            ? file
            : path.join(HOSTED_DIR, 'index.html'),
      });
    });
  }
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
    const html =
      screens[
        url
          .split('/')
          .pop()!
          .replace(/\.html$/, '')
      ];
    if (html) return route.fulfill({ contentType: 'text/html', body: html });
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
  const started = page.waitForResponse(
    (res) => res.url().includes('/v1/flow/start') && res.status() === 200,
  );
  await page.goto(
    hosted ? `${PAGE_URL}login/${PROJECT_ID}?flow=${flowId}` : PAGE_URL,
  );
  const start = await (await started).json();
  const wc = page.locator('descope-wc');
  return {
    submits,
    start,
    wc,
    email: wc.locator('descope-email-field input'),
    input: (name: string) => wc.locator(`descope-text-field#${name} input`),
    go: wc.locator('descope-button#go'),
    done: wc.locator('descope-text#done'),
  };
};

// longer than the 1000ms typing pause, so a press would have happened
const settle = (page: Page) => page.waitForTimeout(3000);

test.beforeAll(async () => {
  if (!PROJECT_ID || !MANAGEMENT_KEY) return;
  await Promise.all(
    Object.entries(flows).map(([flowId, dsl]) =>
      mgmt('/v1/mgmt/flow/import', {
        flowId,
        flow: { id: flowId, name: flowId, dsl },
        screens: [],
      }),
    ),
  );
  const tenant = await mgmt('/v1/mgmt/tenant/create', {
    name: `click-conditions-${stamp}`,
    selfProvisioningDomains: [SSO_DOMAIN],
  });
  tenantId = tenant.id;
  // ssoEnabled only needs SAML to be configured
  await mgmt('/v1/mgmt/sso/saml', {
    tenantId,
    settings: {
      idpUrl: `https://idp.${SSO_DOMAIN}/sso`,
      entityId: `https://idp.${SSO_DOMAIN}`,
      idpCert: 'not-a-real-cert',
    },
    domains: [SSO_DOMAIN],
  });
});

test.afterAll(async () => {
  if (!PROJECT_ID || !MANAGEMENT_KEY) return;
  await mgmt('/v1/mgmt/flow/delete', { ids: Object.keys(flows) }).catch(
    () => {},
  );
  if (tenantId)
    await mgmt('/v1/mgmt/tenant/delete', { id: tenantId }).catch(() => {});
  await Promise.all(
    Object.values(PASSKEY_EMAILS).map((loginId) =>
      mgmt('/v1/mgmt/user/delete', { loginId }).catch(() => {}),
    ),
  );
});

test.beforeEach(() => {
  test.skip(
    !PROJECT_ID || !MANAGEMENT_KEY,
    'DESCOPE_E2E_PROJECT_ID and DESCOPE_E2E_MANAGEMENT_KEY are required',
  );
});

test.describe('click conditions (real backend)', () => {
  test.skip(OLD_SDK, 'this SDK has no click conditions');
  test.skip(CLICK_OFF, 'the backend has click conditions switched off');

  test('a blocked popup leaves the screen usable', async () => {
    // Playwright switches the popup blocker off by default
    const browser = await chromium.launch({
      // Playwright's own Chromium builds block nothing, installed Chrome does
      channel: 'chrome',
      ignoreDefaultArgs: ['--disable-popup-blocking'],
      // the page and the backend are both on localhost
      args: ['--disable-features=LocalNetworkAccessChecks'],
    });
    try {
      const context = await browser.newContext({ ignoreHTTPSErrors: true });
      await context.route('https://accounts.google.com/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: 'provider' }),
      );
      const page = await context.newPage();
      // loading the page counts as a user gesture for 5 seconds (Playwright
      // does it), so the first answer comes after that
      let answers = 0;
      await context.route('**/v1/flow/next**', async (route) => {
        answers += 1;
        if (answers === 1)
          await new Promise((r) => {
            setTimeout(r, 6000);
          });
        await route.continue();
      });
      // the SDK reports a popup that could not open as closed. No evaluate
      // before that: Playwright runs it as a user gesture, which opens popups
      await page.addInitScript(() => {
        document.addEventListener(
          'popupclosed',
          // eslint-disable-next-line no-console
          () => console.log('popupclosed'),
          true,
        );
      });
      const closed = page.waitForEvent('console', (msg) =>
        msg.text().includes('popupclosed'),
      );
      const { submits, go } = await mount(page, POPUP_FLOW, {
        form: { email: 'jane@go.test' },
      });
      await closed;
      await settle(page);
      expect(context.pages()).toHaveLength(1);
      expect(submits).toEqual(['go']);
      await expect.poll(() => go.getAttribute('disabled')).not.toBe('true');
      await expect(go).not.toHaveAttribute('loading', 'true');
      const popup = page.waitForEvent('popup');
      await go.click();
      await (await popup).waitForURL('https://accounts.google.com/**');
      expect(submits).toEqual(['go', 'go']);
    } finally {
      await browser.close();
    }
  });

  test('a custom screen gets no click conditions and no automatic press', async ({
    page,
  }) => {
    const { submits, start } = await mount(page, BE_FLOW, {
      client: { go: 'yes' },
      customScreen: true,
    });
    expect(start.screen.state.clickConditions).toHaveLength(1);
    await settle(page);
    const contexts = await page.evaluate(() => (window as any).customContexts);
    expect(contexts).toHaveLength(1);
    expect(JSON.stringify(contexts)).not.toContain('clickConditions');
    expect(submits).toEqual([]);
  });

  // flow/next is sent with a bad nonce, so the backend returns its own nonce
  // error, one of those that restart the flow
  const failRuns = async (page: Page, howMany: number) => {
    let starts = 0;
    let expired = 0;
    const errorCodes: string[] = [];
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/v1/flow/start'))
        starts += 1;
    });
    await page.route('**/v1/flow/next**', async (route) => {
      if (expired >= howMany) return route.continue();
      expired += 1;
      // a good nonce in a cookie would be accepted instead of the bad header
      await page.context().clearCookies();
      const headers: Record<string, string> = {
        ...route.request().headers(),
        'x-descope-flow-nonce': 'bad',
      };
      delete headers.cookie;
      const response = await route.fetch({ headers });
      errorCodes.push((await response.json()).errorCode);
      return route.fulfill({ response });
    });
    return { starts: () => starts, errorCodes };
  };

  test('a restart after a failed press presses once more', async ({ page }) => {
    const run = await failRuns(page, 1);
    const { submits, done } = await mount(page, CLIENT_FLOW, {
      form: { email: 'jane@go.test' },
      restartOnError: true,
    });
    await expect(done).toBeVisible();
    await settle(page);
    expect(run.errorCodes).toEqual(['E108201']);
    expect(run.starts()).toBe(2);
    expect(submits).toEqual(['go', 'go']);
  });

  test('restarts caused by the press stop after 3 presses', async ({
    page,
  }) => {
    const run = await failRuns(page, Infinity);
    const { submits, go } = await mount(page, CLIENT_FLOW, {
      form: { email: 'jane@go.test' },
      restartOnError: true,
    });
    await expect.poll(() => submits.length).toBe(3);
    await settle(page);
    await settle(page);
    expect(submits).toEqual(['go', 'go', 'go']);
    expect(run.starts()).toBe(4);
    await expect(go).toBeVisible();
  });

  [
    { name: 'succeeds', verified: true, email: PASSKEY_EMAILS.ok },
    { name: 'fails', verified: false, email: PASSKEY_EMAILS.failed },
  ].forEach(({ name, verified, email }) => {
    test(`a passkey button is pressed once when the ceremony ${name}`, async ({
      page,
    }) => {
      const devtools = await page.context().newCDPSession(page);
      await devtools.send('WebAuthn.enable');
      await devtools.send('WebAuthn.addVirtualAuthenticator', {
        options: {
          protocol: 'ctap2',
          transport: 'internal',
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: verified,
          automaticPresenceSimulation: true,
        },
      });
      const { submits, go, done } = await mount(page, PASSKEY_FLOW, {
        form: { email },
      });
      // "go" is the automatic press, "submit" carries the browser's answer
      await expect.poll(() => submits.length).toBe(2);
      if (verified) await expect(done).toBeVisible();
      else await expect.poll(() => go.getAttribute('loading')).not.toBe('true');
      await settle(page);
      await settle(page);
      expect(submits).toEqual(['go', 'submit']);
      if (!verified) await expect(go).toBeVisible();
    });
  });

  test('a password rule next to a click condition follows the typed value', async ({
    page,
  }) => {
    const { wc, input } = await mount(page, LIVE_PASSWORD_CLICK_FLOW);
    await input('password').fill('hide');
    await expect(wc.locator('descope-button#extra')).toHaveClass(/\bhidden\b/);
  });

  test('a password rule with no click condition stays at its render answer', async ({
    page,
  }) => {
    const { wc, input } = await mount(page, LIVE_PASSWORD_FLOW);
    await input('password').fill('hide');
    await settle(page);
    await expect(wc.locator('descope-button#extra')).toBeVisible();
  });

  test('a user that is not found is an answer, and the button is pressed', async ({
    page,
  }) => {
    const { submits } = await mount(page, NO_USER_FLOW, {
      form: { email: `nobody-${Date.now()}@go.test` },
    });
    await expect.poll(() => submits).toEqual(['go']);
  });

  test('a passkey picked from autofill while a press is pending sends once', async ({
    page,
  }) => {
    // the autofill list cannot be driven, so the browser call is answered by hand
    await page.addInitScript(() => {
      const bytes = () => new Uint8Array([1, 2, 3, 4]).buffer;
      window.PublicKeyCredential.isConditionalMediationAvailable = async () =>
        true;
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable =
        async () => true;
      navigator.credentials.get = ((options: any) =>
        new Promise((resolve) => {
          if (options.mediation !== 'conditional') return;
          (window as any).pickPasskey = () =>
            resolve({
              id: 'AQIDBA',
              type: 'public-key',
              rawId: bytes(),
              response: {
                authenticatorData: bytes(),
                clientDataJSON: bytes(),
                signature: bytes(),
                userHandle: bytes(),
              },
              getClientExtensionResults: () => ({}),
            });
        })) as any;
    });
    // keep the passkey request running while the typing pause ends
    await page.route(`${BASE_URL}/v1/flow/next**`, async (route) => {
      await new Promise((done) => {
        setTimeout(done, 4000);
      });
      await route.continue();
    });
    const { submits, input } = await mount(page, AUTOFILL_FLOW);
    await page.waitForFunction(() => !!(window as any).pickPasskey);
    await input('code').fill('go');
    await page.evaluate(() => (window as any).pickPasskey());
    await expect.poll(() => submits.length).toBeGreaterThan(0);
    // past the delayed answer, so a press after it is counted too
    await settle(page);
    await settle(page);
    expect(submits).toEqual(['login']);
  });

  // the control for the test above: with no passkey picked the press does happen
  test('a screen that offers passkey autofill presses once', async ({
    page,
  }) => {
    const { submits, input } = await mount(page, AUTOFILL_FLOW);
    await input('code').fill('go');
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  test('the hosted login page presses once', async ({ page }) => {
    test.skip(!HOSTED_DIR, 'DESCOPE_E2E_HOSTED_DIR is not set');
    const { submits, email, done } = await mount(page, CLIENT_FLOW, {
      hosted: true,
    });
    await email.pressSequentially('jane@go.test', { delay: 100 });
    await expect(done).toBeVisible();
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  test('CLIENT condition met at load presses once', async ({ page }) => {
    const { submits, done } = await mount(page, CLIENT_FLOW, {
      form: { email: 'jane@go.test' },
    });
    await expect(done).toBeVisible();
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  test('CLIENT condition met by typing presses once', async ({ page }) => {
    const { submits, email, done } = await mount(page, CLIENT_FLOW);
    await settle(page);
    expect(submits).toEqual([]);
    await email.pressSequentially('jane@go.test', { delay: 100 });
    await expect(done).toBeVisible();
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  test('LIVE condition met at load presses once', async ({ page }) => {
    const { submits, done } = await mount(page, LIVE_FLOW, {
      form: { email: SSO_EMAIL },
    });
    await expect(done).toBeVisible();
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  test('LIVE condition met by typing presses once', async ({ page }) => {
    const { submits, email, done } = await mount(page, LIVE_FLOW);
    await settle(page);
    expect(submits).toEqual([]);
    await email.pressSequentially(SSO_EMAIL, { delay: 50 });
    await expect(done).toBeVisible();
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  test('BE condition met at load presses once', async ({ page }) => {
    const { submits, done } = await mount(page, BE_FLOW, {
      client: { go: 'yes' },
    });
    await expect(done).toBeVisible();
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  test('a hidden button is pressed once, without showing it', async ({
    page,
  }) => {
    const { submits, input, go, done } = await mount(page, HIDDEN_FLOW);
    // toBeHidden also passes when the button is not there at all
    await expect(go).toHaveClass(/\bhidden\b/);
    await input('code').pressSequentially('go', { delay: 100 });
    await expect(done).toBeVisible();
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  test('a disabled button is not pressed, and is pressed once when freed', async ({
    page,
  }) => {
    const { submits, input, go, done } = await mount(page, DISABLED_FLOW);
    await expect(go).toHaveAttribute('disabled', 'true');
    await input('code').pressSequentially('go', { delay: 100 });
    await settle(page);
    expect(submits).toEqual([]);
    await input('unlock').pressSequentially('open', { delay: 100 });
    await expect(done).toBeVisible();
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  test('a failed submit presses once, and a reload presses once more', async ({
    page,
  }) => {
    const { submits, email, wc } = await mount(page, FAIL_FLOW, {
      form: { email: 'jane@go.test' },
    });
    await expect.poll(() => submits.length).toBe(1);
    await settle(page);
    expect(submits).toEqual(['go']);
    // more typing while the condition stays met
    await email.press('End');
    await email.pressSequentially('er', { delay: 100 });
    await settle(page);
    expect(submits).toEqual(['go']);
    await page.reload();
    await expect(wc.locator('descope-button#go')).toBeVisible();
    await expect.poll(() => submits.length).toBe(2);
    await settle(page);
    expect(submits).toEqual(['go', 'go']);
  });

  test('a failed submit by hand is not pressed again', async ({ page }) => {
    const { submits, email, go } = await mount(page, FAIL_FLOW);
    const back = page.waitForResponse((res) =>
      res.url().includes('/v1/flow/next'),
    );
    await email.fill('jane@go.test');
    // before the typing pause ends
    await go.click();
    const body = await (await back).json();
    expect(body.screen?.state?.errorText).toBeTruthy();
    await expect(go).toBeVisible();
    await expect.poll(() => go.getAttribute('disabled')).not.toBe('true');
    await settle(page);
    expect(submits).toEqual(['go']);
  });

  [
    { kind: 'CLIENT', flow: FAIL_FLOW, met: 'jane@go.test', hidden: false },
    { kind: 'LIVE', flow: LIVE_FAIL_FLOW, met: SSO_EMAIL, hidden: false },
    {
      kind: 'CLIENT',
      flow: HIDDEN_FAIL_FLOW,
      met: 'jane@go.test',
      hidden: true,
    },
    { kind: 'LIVE', flow: LIVE_HIDDEN_FAIL_FLOW, met: SSO_EMAIL, hidden: true },
  ].forEach(({ kind, flow, met, hidden }) => {
    const target = hidden ? 'hidden' : 'visible';

    test(`a ${kind} condition that stops and is met again after a failed submit presses a ${target} button again`, async ({
      page,
    }) => {
      const { submits, email, go } = await mount(
        page,
        flow,
        hidden ? { client: { go: 'yes' } } : {},
      );
      await expectTarget(go, hidden);
      const back = page.waitForResponse((res) =>
        res.url().includes('/v1/flow/next'),
      );
      await email.fill(met);
      const body = await (await back).json();
      expect(body.screen?.state?.errorText).toBeTruthy();
      await expect.poll(() => submits.length).toBe(1);
      await expectTarget(go, hidden);
      await expect.poll(() => go.getAttribute('loading')).not.toBe('true');
      await settle(page);
      expect(submits).toEqual(['go']);
      // only the server knows that a LIVE condition stopped being met
      const answered =
        kind === 'LIVE'
          ? page.waitForResponse((res) =>
              res.url().includes('/v1/flow/screen/condition/evaluate'),
            )
          : Promise.resolve();
      await email.fill('jane@other.test');
      await answered;
      await settle(page);
      expect(submits).toEqual(['go']);
      await email.fill(met);
      await expect.poll(() => submits.length).toBe(2);
      await settle(page);
      expect(submits).toEqual(['go', 'go']);
      await expectTarget(go, hidden);
    });
  });

  test('a redirect out and back with an error sends one auto submit', async ({
    page,
  }) => {
    let resume = '';
    let providerVisits = 0;
    await page.route('**/v1/flow/next**', async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      if (body.redirect?.url) resume = `${body.executionId}_${body.stepId}`;
      await route.fulfill({ response });
    });
    await page.route('https://accounts.google.com/**', (route) => {
      providerVisits += 1;
      // a script, since routes do not apply to the target of a 302
      const location = `${PAGE_URL}?descope-login-flow=${encodeURIComponent(
        resume,
      )}&err=access_denied`;
      return route.fulfill({
        contentType: 'text/html',
        body: `<script>window.location.replace(${JSON.stringify(
          location,
        )})</script>`,
      });
    });
    const { submits, go } = await mount(page, REDIRECT_FLOW, {
      form: { email: 'jane@go.test' },
    });
    await expect.poll(() => providerVisits).toBe(1);
    // the exchange error goes back to the backend
    await expect.poll(() => submits.length).toBe(2);
    await expect(go).toBeVisible();
    await settle(page);
    expect(providerVisits).toBe(1);
    expect(submits.filter((id) => id === 'go')).toHaveLength(1);
  });

  [
    { flow: BACK_FLOW, hidden: false },
    { flow: HIDDEN_BACK_FLOW, hidden: true },
  ].forEach(({ flow, hidden }) => {
    const target = hidden ? 'hidden' : 'visible';

    test(`going back to a screen with a ${target} button does not press again`, async ({
      page,
    }) => {
      const { submits, wc, go } = await mount(page, flow, {
        client: { go: 'yes' },
      });
      const back = wc.locator('descope-button#back');
      await back.click();
      await expectTarget(go, hidden);
      await settle(page);
      expect(submits).toEqual(['go', 'back']);
    });
  });

  test('one live rule that hides and presses the button presses it once', async ({
    page,
  }) => {
    const { submits, email, go } = await mount(page, LIVE_SAME_RULE_FLOW);
    await expect(go).toBeVisible();
    const back = page.waitForResponse((res) =>
      res.url().includes('/v1/flow/next'),
    );
    await email.pressSequentially(SSO_EMAIL, { delay: 100 });
    const body = await (await back).json();
    expect(body.screen?.state?.errorText).toBeTruthy();
    await expect.poll(() => submits.length).toBe(1);
    await expectTarget(go, true);
    await expect.poll(() => go.getAttribute('loading')).not.toBe('true');
    await settle(page);
    expect(submits).toEqual(['go']);
    await expectTarget(go, true);
  });

  const EVALUATE = '**/v1/flow/screen/condition/evaluate**';
  const slowAnswers = (page: Page, ms: number) =>
    page.route(EVALUATE, async (route) => {
      await new Promise((resolve) => {
        setTimeout(resolve, ms);
      });
      await route.continue();
    });

  test('a slow live answer that disables the target stops the press', async ({
    page,
  }) => {
    const { submits, email, go } = await mount(page, LIVE_DISABLE_FLOW);
    await slowAnswers(page, 3000);
    await email.pressSequentially(SSO_EMAIL, { delay: 50 });
    await expect(go).toHaveAttribute('disabled', 'true', { timeout: 10000 });
    await settle(page);
    expect(submits).toEqual([]);
  });

  [
    ['only presses the button', LIVE_FAIL_FLOW],
    ['hides and presses the button', LIVE_SAME_RULE_FLOW],
  ].forEach(([name, flowId]) => {
    test(`a click by hand while waiting for an answer that ${name} sends once`, async ({
      page,
    }) => {
      const { submits, email, go } = await mount(page, flowId);
      await slowAnswers(page, 500);
      await email.pressSequentially(SSO_EMAIL, { delay: 50 });
      await go.click();
      await expect.poll(() => submits.length).toBe(1);
      await settle(page);
      expect(submits).toEqual(['go']);
    });
  });

  test('a failed live check presses nothing, and a click by hand still works', async ({
    page,
  }) => {
    const { submits, email, go, done } = await mount(page, LIVE_FLOW);
    await page.route(EVALUATE, (route) =>
      route.fulfill({ status: 403, json: {} }),
    );
    await email.pressSequentially(SSO_EMAIL, { delay: 50 });
    await settle(page);
    expect(submits).toEqual([]);
    await go.click();
    await expect(done).toBeVisible();
    expect(submits).toEqual(['go']);
  });

  test('an empty required field at load shows the error and sends nothing', async ({
    page,
  }) => {
    const { submits, wc, start } = await mount(page, REQUIRED_EMPTY_FLOW, {
      client: { go: 'yes' },
    });
    expect(start.screen.state.clickConditions).toHaveLength(1);
    await expect(wc.locator('descope-text-field#first')).toHaveAttribute(
      'invalid',
      'true',
    );
    await settle(page);
    expect(submits).toEqual([]);
  });

  test('a required field filled by the server does not block a typed press', async ({
    page,
  }) => {
    const { submits, input, done } = await mount(page, PREFILLED_FLOW, {
      form: { first: 'Jane' },
    });
    await expect(input('first')).toHaveValue('Jane');
    await input('code').pressSequentially('go', { delay: 100 });
    await expect(done).toBeVisible();
    expect(submits).toEqual(['go']);
  });
});

test.describe('click conditions switched off in the backend', () => {
  test('a password rule on a live screen stays at its render answer', async ({
    page,
  }) => {
    const { wc, input } = await mount(page, LIVE_PASSWORD_FLOW);
    await input('password').fill('hide');
    await settle(page);
    await expect(wc.locator('descope-button#extra')).toBeVisible();
  });

  test.skip(!CLICK_OFF, 'needs DESCOPE_E2E_CLICK_OFF');

  test('nothing is pressed, and hide and a manual press still work', async ({
    page,
  }) => {
    const { submits, start, input, go, done } = await mount(page, HIDDEN_FLOW);
    expect(start.screen.state.clickConditions).toBeUndefined();
    await expect(go).toBeHidden();
    await input('code').pressSequentially('go', { delay: 100 });
    await input('unlock').pressSequentially('open', { delay: 100 });
    await expect(go).toBeVisible();
    await settle(page);
    expect(submits).toEqual([]);
    await go.click();
    await expect(done).toBeVisible();
    expect(submits).toEqual(['go']);
  });
});

test.describe('click conditions on an SDK without the feature', () => {
  test.skip(!OLD_SDK, 'needs DESCOPE_E2E_OLD_SDK');

  test('a met condition is ignored', async ({ page }) => {
    const { submits, start, go } = await mount(page, CLIENT_FLOW, {
      form: { email: 'jane@go.test' },
    });
    expect(start.screen.state.clickConditions).toHaveLength(1);
    await expect(go).toBeVisible();
    await settle(page);
    expect(submits).toEqual([]);
  });

  test('hide on the click target still works', async ({ page }) => {
    const { submits, start, input, go, done } = await mount(page, HIDDEN_FLOW);
    expect(start.screen.state.clickConditions).toHaveLength(1);
    await expect(go).toBeHidden();
    await input('code').pressSequentially('go', { delay: 100 });
    await input('unlock').pressSequentially('open', { delay: 100 });
    await expect(go).toBeVisible();
    await settle(page);
    expect(submits).toEqual([]);
    await go.click();
    await expect(done).toBeVisible();
  });

  test('disable on the click target still works', async ({ page }) => {
    const { submits, input, go, done } = await mount(page, DISABLED_FLOW);
    await expect(go).toHaveAttribute('disabled', 'true');
    await input('code').pressSequentially('go', { delay: 100 });
    await input('unlock').pressSequentially('open', { delay: 100 });
    await expect.poll(() => go.getAttribute('disabled')).not.toBe('true');
    await settle(page);
    expect(submits).toEqual([]);
    await go.click();
    await expect(done).toBeVisible();
  });
});
