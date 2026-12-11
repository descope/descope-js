import { expect, Page, Route } from '@playwright/test';
import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { gunzipSync } from 'zlib';
import { test } from './fixtures/cspFixture.js';

// Runs the real flow-scripts `amplitude.js` with the real Amplitude Browser SDK and
// Session Replay plugin inside descope-wc, and checks what reaches Amplitude.
// - amplitude.js: from FLOW_SCRIPTS_DIST (a flow-scripts `dist` folder, e.g. a local
//   content build) or from the installed @descope/flow-scripts package.
// - Amplitude CDN files: committed copies of the pinned builds (MIT licensed), stored
//   gzipped in fixtures/amplitude to keep the repo small.
// - Amplitude hosts are all routed here, nothing leaves the machine, except in the
//   live test at the end, which runs only when AMPLITUDE_E2E_BROWSER_KEY is set.

const resolveFlowScriptsDist = () => {
  if (process.env.FLOW_SCRIPTS_DIST) return process.env.FLOW_SCRIPTS_DIST;
  try {
    return join(
      dirname(require.resolve('@descope/flow-scripts/package.json')),
      'dist',
    );
  } catch (e) {
    return '';
  }
};
const AMPLITUDE_SCRIPT = join(resolveFlowScriptsDist(), 'amplitude.js');
const HAS_AMPLITUDE_SCRIPT = existsSync(AMPLITUDE_SCRIPT);

const FIXTURES = join(__dirname, 'fixtures', 'amplitude');
// the exact files amplitude.ts loads (its SRI hashes must match these bytes)
const CDN_FILES = {
  '/libs/analytics-browser-2.52.0-min.js.gz':
    'analytics-browser-2.52.0-min.js.gz',
  '/libs/plugin-session-replay-browser-1.39.2-min.js.gz':
    'plugin-session-replay-browser-1.39.2-min.js.gz',
};

// The hosts the connector README tells customers to allow
// (content/connectors/templates/amplitude/README.md). The page below allows exactly
// these on top of the shared e2e policy, so a CSP error means the README list is wrong.
const README_CSP = {
  'script-src': ['https://cdn.amplitude.com'],
  'connect-src': [
    'https://api2.amplitude.com',
    'https://api-sr.amplitude.com',
    'https://sr-client-cfg.amplitude.com',
    'https://api.eu.amplitude.com',
    'https://api-sr.eu.amplitude.com',
    'https://sr-client-cfg.eu.amplitude.com',
  ],
  'worker-src': ['blob:'],
};
const README_HOSTS = [
  ...README_CSP['script-src'],
  ...README_CSP['connect-src'],
].map((url) => new URL(url).host);

const sharedCsp = () => {
  const html = readFileSync(
    join(__dirname, '..', 'build', 'index.html'),
    'utf8',
  );
  const policy = html.match(
    /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/,
  )?.[1];
  if (!policy) throw new Error('No CSP found in build/index.html');
  const directives = new Map<string, string[]>();
  policy
    .split(';')
    .map((d) => d.trim().split(/\s+/))
    .filter((parts) => parts[0])
    .forEach(([name, ...values]) => directives.set(name, values));
  // test-only: the password and passcode components load their font from the
  // components CDN, which the shared policy does not allow. Not an Amplitude host.
  directives.set('font-src', [
    ...(directives.get('font-src') || []),
    'descopecdn.com',
  ]);
  Object.entries(README_CSP).forEach(([name, values]) =>
    directives.set(name, [...(directives.get(name) || []), ...values]),
  );
  return Array.from(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
};

const PAGE_PATH = '/amplitude-e2e.html';
const pageHtml = () => `<!doctype html>
<html>
  <head>
    <title>Amplitude e2e</title>
    <meta http-equiv="Content-Security-Policy" content="${sharedCsp()}" />
  </head>
  <body>
    <div id="host-text">HOST-PAGE-TEXT</div>
    <descope-wc project-id="pid" flow-id="amp-flow" nonce="rAnd0m" restart-on-error="true"></descope-wc>
    <script type="module" src="./index.js"></script>
  </body>
</html>`;

const COMPONENTS_VERSION = '1.2.3';
const EXECUTION_ID = 'pass|#|2tlLFAOthDriBZIOVXahmLnYv8Q';
const BROWSER_KEY = 'e2e-browser-key';
// a real Amplitude test project key, for the live test only (never commit it)
const LIVE_KEY = process.env.AMPLITUDE_E2E_BROWSER_KEY;

const PASSWORD = 'Pw-SeCrEt-9137';
const OTP = '864279';
const SECURITY_ANSWER = 'answer-SeCrEt-label';
const RECOVERY_CODE = 'recovery-SeCrEt-code';
const SHOWN_CODE = 'shown-SeCrEt-code';
const TOTP_IMAGE = 'TotpSeCrEtQrImage';
const TOTP_URL = 'otpauth://totp/e2e?secret=TOTPSECRETKEY';

const ampScript = (serverZone?: string, key = BROWSER_KEY) => ({
  id: 'amplitude',
  initArgs: { browserApiKey: key, ...(serverZone && { serverZone }) },
});

// screen id -> html. Texts in capitals are what the tests look for in the replay.
const screens: Record<string, string> = {
  amp1: `<span>AMP-ONE-VISIBLE-TEXT</span>
    <descope-password name="password" label="Password"></descope-password>
    <descope-passcode name="code" digits="6" label="Code"></descope-passcode>
    <descope-button id="submitAmp1" type="button">Continue</descope-button>`,
  ampSecrets: `<span>AMP-SECRETS-VISIBLE-TEXT</span>
    <descope-text-field name="answer" label="Security answer"></descope-text-field>
    <descope-text-area name="recovery" label="Recovery code"></descope-text-area>
    <descope-button id="submitSecrets" type="button">Continue</descope-button>`,
  nonAmpCodes: `<span>NON-AMP-CODES-VISIBLE-TEXT</span>
    <descope-recovery-codes data='[{"value":"${SHOWN_CODE}"}]'></descope-recovery-codes>
    <descope-button id="submitShown" type="button">Continue</descope-button>`,
  ampTotp: `<span>AMP-TOTP-VISIBLE-TEXT</span>
    <descope-totp-image></descope-totp-image>
    <descope-link data-type="totp-link">Open authenticator</descope-link>
    <descope-button id="submitTotp" type="button">Continue</descope-button>`,
  amp2: `<span>AMP-TWO-VISIBLE-TEXT</span>
    <descope-button id="submitAmp2" type="button">Continue</descope-button>`,
  amp3: `<span>AMP-THREE-VISIBLE-TEXT</span>
    <descope-button id="submitAmp3" type="button">Continue</descope-button>`,
  ampPoll: `<span>AMP-POLL-VISIBLE-TEXT</span><div data-type="polling"></div>`,
  nonAmp: `<span>NON-AMP-VISIBLE-TEXT</span>
    <descope-password name="nonAmpPassword" label="Other"></descope-password>
    <descope-button id="submitNonAmp" type="button">Continue</descope-button>`,
  startAmp: `<span>START-AMP-VISIBLE-TEXT</span>
    <descope-button id="submitStart" type="button">Continue</descope-button>`,
};

type FlowResponse = Record<string, any>;
const screenResponse = (
  screenId: string,
  {
    amp,
    serverZone,
    state = {},
    key,
  }: { amp: boolean; serverZone?: string; state?: object; key?: string },
): FlowResponse => ({
  executionId: EXECUTION_ID,
  stepId: screenId,
  stepName: screenId,
  status: 'waiting',
  action: '',
  screen: {
    id: screenId,
    state: {
      project: { name: 'e2e' },
      ...state,
      ...(amp && { clientScripts: [ampScript(serverZone, key)] }),
    },
  },
});
const pollResponse = (): FlowResponse => ({
  executionId: EXECUTION_ID,
  stepId: 'poll',
  status: 'waiting',
  action: 'poll',
});
const completedResponse = (): FlowResponse => ({
  executionId: EXECUTION_ID,
  stepId: 'end',
  status: 'completed',
  action: '',
  authInfo: {},
});

type AmpRequest = {
  url: string;
  host: string;
  pathname: string;
  headers: Record<string, string>;
  body: string;
  at: number;
  // live test only: the real response
  status?: number;
  response?: string;
};

const decodeBody = (buffer: Buffer | null, headers: Record<string, string>) => {
  if (!buffer) return '';
  let raw = buffer;
  if (
    headers['content-encoding'] === 'gzip' ||
    (raw[0] === 0x1f && raw[1] === 0x8b)
  ) {
    raw = gunzipSync(raw);
  }
  return raw.toString('utf8');
};

// replay bodies are {version, events: [<rrweb event as a JSON string>]}
const decodeReplay = (body: string): any[] => {
  try {
    const parsed = JSON.parse(body);
    return (parsed.events || []).map((e: unknown) => {
      if (typeof e !== 'string') return e;
      try {
        return JSON.parse(e);
      } catch {
        return e;
      }
    });
  } catch {
    return [body];
  }
};

const isReplayHost = (host: string) => host.startsWith('api-sr.');
const isEventsHost = (host: string) =>
  host === 'api2.amplitude.com' || host === 'api.eu.amplitude.com';

type Setup = {
  config?: Record<string, any>;
  start?: () => FlowResponse;
  next?: (body: any, call: number) => FlowResponse;
  // resolves when the route may answer (used to hold sr-client-cfg or a CDN file)
  hold?: { cfg?: Promise<void>; replayBundle?: Promise<void> };
  query?: string;
  // send Amplitude requests to the real hosts instead of answering them here
  live?: boolean;
  // privacy settings the Amplitude project sends (sr_privacy_config)
  privacy?: Record<string, any>;
};

const setup = async (page: Page, options: Setup) => {
  const requests: AmpRequest[] = [];
  const flowCalls: { kind: string; body: any }[] = [];
  const consoleLines: string[] = [];
  page.on('console', (m) => {
    if (/amplitude/i.test(m.text()))
      consoleLines.push(`${m.type()}: ${m.text()}`);
  });

  await page.route(
    new RegExp(`^http://localhost:5565${PAGE_PATH}(\\?|$)`),
    (route) => route.fulfill({ contentType: 'text/html', body: pageHtml() }),
  );
  await page.route('*/**/config.json', (route) =>
    route.fulfill({
      json: {
        flows: { 'amp-flow': { version: 1, ...(options.config || {}) } },
        componentsVersion: COMPONENTS_VERSION,
      },
    }),
  );
  await page.route('*/**/theme.json', (route) =>
    route.fulfill({
      json: {
        light: { globals: '', components: {} },
        dark: { globals: '', components: {} },
      },
    }),
  );
  await page.route('https://static.descope.com/pages/**/*.html', (route) => {
    const file = new URL(route.request().url()).pathname.split('/').pop();
    const id = Object.keys(screens).find(
      (s) => file === `${s}.html` || file?.startsWith(`${s}-`),
    );
    return route.fulfill({
      contentType: 'text/html',
      body: id ? screens[id] : '',
    });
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
  await page.route('**/@descope/flow-scripts@*/dist/amplitude.js', (route) =>
    route.fulfill({
      path: AMPLITUDE_SCRIPT,
      contentType: 'application/javascript',
    }),
  );

  await page.route('**/v1/flow/start', (route) => {
    flowCalls.push({ kind: 'start', body: route.request().postDataJSON() });
    return route.fulfill({ json: options.start?.() || {} });
  });
  let nextCall = 0;
  await page.route('**/v1/flow/next', (route) => {
    const body = route.request().postDataJSON();
    flowCalls.push({ kind: 'next', body });
    nextCall += 1;
    // a response with __status answers with that HTTP status (an error response)
    const { __status: status = 200, ...json } =
      options.next?.(body, nextCall) || {};
    return route.fulfill({ status, json });
  });

  // every Amplitude host
  await page.route(/^https:\/\/[^/]*amplitude\.com\//, async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = request.headers();
    const entry: AmpRequest = {
      url: request.url(),
      host: url.host,
      pathname: url.pathname,
      headers,
      body: decodeBody(request.postDataBuffer(), headers),
      at: Date.now(),
    };
    requests.push(entry);

    if (options.live) {
      // the real CDN bytes must match the SRI hashes, so they pass through untouched
      if (url.host === 'cdn.amplitude.com') return route.continue();
      const response = await route.fetch();
      entry.status = response.status();
      entry.response = await response.text();
      return route.fulfill({ response });
    }

    if (url.host === 'cdn.amplitude.com') {
      const file = CDN_FILES[url.pathname as keyof typeof CDN_FILES];
      if (!file) return route.fulfill({ status: 404, body: '' });
      if (file.startsWith('plugin-session-replay'))
        await options.hold?.replayBundle;
      return route.fulfill({
        contentType: 'application/javascript',
        headers: { 'access-control-allow-origin': '*' },
        body: gunzipSync(readFileSync(join(FIXTURES, file))),
      });
    }
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
    };
    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: cors });
    }
    if (url.host.startsWith('sr-client-cfg.')) {
      await options.hold?.cfg;
      // capture on, every session sampled. Without privacy settings Amplitude's
      // default masking applies
      return route.fulfill({
        headers: cors,
        json: {
          configs: {
            sessionReplay: {
              sr_sampling_config: { capture_enabled: true, sample_rate: 1 },
              ...(options.privacy && { sr_privacy_config: options.privacy }),
            },
          },
        },
      });
    }
    if (isEventsHost(url.host)) {
      return route.fulfill({
        headers: cors,
        json: {
          code: 200,
          events_ingested: 1,
          payload_size_bytes: 1,
          server_upload_time: Date.now(),
        },
      });
    }
    return route.fulfill({ headers: cors, json: {} });
  });

  await page.goto(`http://localhost:5565${PAGE_PATH}${options.query || ''}`);

  const ofKind = (match: (host: string) => boolean, since = 0) =>
    requests.filter((r) => match(r.host) && r.at >= since && r.body);
  const net = {
    requests,
    flowCalls,
    consoleLines,
    replayRequests: (since = 0) => ofKind(isReplayHost, since),
    eventRequests: (since = 0) => ofKind(isEventsHost, since),
    replayEvents: (since = 0) =>
      net.replayRequests(since).flatMap((r) => decodeReplay(r.body)),
    replayText: (since = 0) => JSON.stringify(net.replayEvents(since)),
    events: (since = 0): any[] =>
      net.eventRequests(since).flatMap((r) => {
        try {
          return JSON.parse(r.body).events || [];
        } catch {
          return [];
        }
      }),
    eventTypes: (since = 0) => net.events(since).map((e) => e.event_type),
    // waits until no Amplitude request was made for `ms`, then returns the time. The default
    // outlasts the second replay send that amplitude.js makes 3s after a stop.
    quiet: async (ms = 3500) => {
      await expect
        .poll(
          () => {
            const last = requests[requests.length - 1]?.at || 0;
            return Date.now() - last >= ms;
          },
          { timeout: 30000, intervals: [250] },
        )
        .toBe(true);
      return Date.now();
    },
  };
  return net;
};
type Net = Awaited<ReturnType<typeof setup>>;

const wc = (page: Page) => page.locator('descope-wc').first();

const waitForInit = (page: Page) =>
  expect
    .poll(
      // eslint-disable-next-line no-underscore-dangle -- the script's own global
      () => page.evaluate(() => !!(window as any).__descopeAmplitude?.initDone),
      {
        timeout: 15000,
      },
    )
    .toBe(true);

// sends one custom event through our own instance, through the screen gate
const trackProbe = (page: Page, name: string) =>
  page.evaluate(async (eventType) => {
    // eslint-disable-next-line no-underscore-dangle -- the script's own global
    const shared = (window as any).__descopeAmplitude;
    shared.client.track(eventType);
    await shared.client.flush().promise;
  }, name);

// the web component ignores a submit within 100ms of the previous one, and a mocked
// next screen can render faster than that
const waitSubmitDebounce = (page: Page) => page.waitForTimeout(150);

// the web component downloaded amplitude.js (it runs the module right after), so a
// "nothing happened" check below cannot pass only because the script never ran
const waitForScript = (page: Page) =>
  expect
    .poll(
      () => page.evaluate(() => typeof (globalThis as any).descope?.amplitude),
      {
        timeout: 15000,
      },
    )
    .toBe('function');

const expectEvent = (net: Net, name: string) =>
  expect
    .poll(() => net.eventTypes().includes(name), { timeout: 15000 })
    .toBe(true);

const expectReplayText = (net: Net, text: string) =>
  expect
    .poll(() => net.replayText().includes(text), {
      timeout: 20000,
      message: `replay holds "${text}"`,
    })
    .toBe(true)
    .catch((e) => {
      const sent = net.replayRequests().map((r) => {
        const types = decodeReplay(r.body).map((ev) => ev?.type);
        return `${new URL(r.url).pathname} ${r.body.length}B types=${types.join(
          '',
        )}`;
      });
      throw new Error(
        `${e.message}\nreplay requests: ${JSON.stringify(
          sent,
        )}\nall hosts: ${net.requests
          .map((r) => r.host + r.pathname)
          .join(' ')}`,
      );
    });

// Page activity while no Amplitude screen is shown: DOM changes with a marker text,
// and custom events. Spread over a few seconds of page time so a replay that
// is still recording would reach its send interval.
const inactiveActivity = async (page: Page, marker: string) => {
  await trackProbe(page, `probe-${marker}`);
  for (let i = 0; i < 2; i += 1) {
    // eslint-disable-next-line no-await-in-loop -- the activity is spread over time on purpose
    await page.evaluate(
      ({ text, n }) => {
        const div = document.createElement('div');
        div.textContent = `${text}-${n}`;
        document.body.appendChild(div);
      },
      { text: marker, n: i },
    );
    // eslint-disable-next-line no-await-in-loop
    await page.waitForTimeout(1200);
  }
  await trackProbe(page, `probe-${marker}-late`);
  await page.waitForTimeout(1500);
};

// typing reached the replay as input events, and every typed value in them is masked
const expectInputsMasked = (net: Net) => {
  const inputTexts = net
    .replayEvents()
    .filter((e) => e?.type === 3 && e?.data?.source === 5)
    .map((e) => e.data.text);
  expect(
    inputTexts.length,
    'typing was recorded as input events',
  ).toBeGreaterThan(0);
  inputTexts.forEach((text) => expect(text).toMatch(/^\**$/));
};

const expectNothingSentSince = (net: Net, since: number, marker: string) => {
  expect(
    net.eventRequests(since).map((r) => r.body),
    'no events request after the Amplitude screen was left',
  ).toEqual([]);
  expect(
    net.replayRequests(since).map((r) => r.url),
    'no replay request after the Amplitude screen was left',
  ).toEqual([]);
  expect(net.eventTypes()).not.toContain(`probe-${marker}`);
  expect(net.replayText()).not.toContain(marker);
};

// Report-only data (plan notes 18 and the extra-hosts check), printed to the test log
const report = (net: Net, label: string) => {
  const extraHosts = Array.from(
    new Set(
      net.requests.map((r) => r.host).filter((h) => !README_HOSTS.includes(h)),
    ),
  );
  const cdnPaths = Array.from(
    new Set(
      net.requests
        .filter((r) => r.host === 'cdn.amplitude.com')
        .map((r) => r.pathname)
        .filter((p) => !(p in CDN_FILES)),
    ),
  );
  const pageUrls = Array.from(
    new Set(
      net.events().flatMap((e) =>
        Object.entries(e.event_properties || {})
          .filter(([k]) => /url|location|path|search|referrer/i.test(k))
          .map(([k, v]) => `${k}=${v}`),
      ),
    ),
  );
  const replayUrls = Array.from(
    new Set([
      ...net
        .replayRequests()
        .map((r) => `X-Client-Url=${r.headers['x-client-url']}`),
      ...(net.replayText().match(/"href":"[^"]*"/g) || []),
    ]),
  );
  // eslint-disable-next-line no-console
  console.log(
    `AMP-REPORT ${label} ${JSON.stringify({
      extraHosts,
      cdnPaths,
      pageUrls,
      replayUrls,
    })}`,
  );
};

test.describe('amplitude flow script', () => {
  const MISSING_MSG = `amplitude.js not found at "${AMPLITUDE_SCRIPT}" (set FLOW_SCRIPTS_DIST to a flow-scripts dist folder)`;
  // Locally a missing file skips. In CI it fails, so a green CI never means "all skipped".
  test.skip(!HAS_AMPLITUDE_SCRIPT && !process.env.CI, MISSING_MSG);
  test.beforeAll(() => {
    if (!HAS_AMPLITUDE_SCRIPT) throw new Error(MISSING_MSG);
  });
  test.describe.configure({ timeout: 90000 });
  // Amplitude's Session Replay plugin (rrweb) sets inline styles while it records, which a
  // strict style-src refuses. Some style changes may be missing from the replay, and
  // allowing 'unsafe-inline' is not something we recommend, so this one error is accepted.
  // Every other CSP error, including a host missing from the README list, still fails.
  test.use({ cspIgnore: [/^Refused to apply inline style/] });

  test('masks password and OTP, records screen text, sends events, stops on a screen without Amplitude', async ({
    page,
  }) => {
    const net = await setup(page, {
      start: () => screenResponse('amp1', { amp: true }),
      next: () => screenResponse('nonAmp', { amp: false }),
      query: '?ra-e2e=ra-123&utm_source=e2e-query',
    });

    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);

    const password = wc(page).locator('descope-password input').first();
    // focus, not click: in WebKit the click check sees descope-wc on top of the slotted input
    await password.focus();
    await password.pressSequentially(PASSWORD, { delay: 20 });
    await wc(page).locator('descope-passcode input').first().focus();
    await page.keyboard.type(OTP, { delay: 50 });
    // the secrets really are in the components, so their absence below means masking
    await expect
      .poll(() =>
        page.evaluate(() => {
          const root = document.querySelector('descope-wc').shadowRoot;
          return [
            (root.querySelector('descope-password') as any).value,
            (root.querySelector('descope-passcode') as any).value,
          ];
        }),
      )
      .toEqual([PASSWORD, OTP]);

    await trackProbe(page, 'probe-amp1');
    await expectEvent(net, 'probe-amp1');

    await wc(page).locator('descope-button#submitAmp1').click();
    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible();

    // leaving the screen stops the replay, which sends what it recorded
    await expectReplayText(net, 'AMP-ONE-VISIBLE-TEXT');
    const replay = net.replayText();
    expect(replay).not.toContain(PASSWORD);
    expect(replay).not.toContain(OTP);
    expectInputsMasked(net);

    const since = await net.quiet();
    await wc(page)
      .locator('descope-password input')
      .first()
      .fill('NON-AMP-TYPED');
    await inactiveActivity(page, 'INACTIVE-AFTER-SUBMIT');
    expectNothingSentSince(net, since, 'INACTIVE-AFTER-SUBMIT');
    expect(net.replayText()).not.toContain('NON-AMP-VISIBLE-TEXT');
    report(net, 'masking');
  });

  test('masks typed text fields even when the Amplitude project sets the light masking level and unmasks inputs', async ({
    page,
  }) => {
    // light masks only password, hidden, email, tel and card inputs, and the project's unmask
    // selectors match these inputs, so they stay masked only because the script's maskSelector
    // is checked first and is not overwritten by them
    const net = await setup(page, {
      start: () => screenResponse('ampSecrets', { amp: true }),
      next: () => screenResponse('nonAmp', { amp: false }),
      privacy: {
        defaultMaskLevel: 'light',
        unmaskSelector: ['input', 'textarea'],
      },
    });

    await expect(wc(page).getByText('AMP-SECRETS-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);

    const answer = wc(page).locator('descope-text-field input').first();
    await answer.focus();
    await answer.pressSequentially(SECURITY_ANSWER, { delay: 20 });
    const recovery = wc(page).locator('descope-text-area textarea').first();
    await recovery.focus();
    await recovery.pressSequentially(RECOVERY_CODE, { delay: 20 });
    // the secrets really are in the components, so their absence below means masking
    await expect
      .poll(() =>
        page.evaluate(() => {
          const root = document.querySelector('descope-wc').shadowRoot;
          return [
            (root.querySelector('descope-text-field') as any).value,
            (root.querySelector('descope-text-area') as any).value,
          ];
        }),
      )
      .toEqual([SECURITY_ANSWER, RECOVERY_CODE]);

    await wc(page).locator('descope-button#submitSecrets').click();
    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible();

    // leaving the screen stops the replay, which sends what it recorded
    await expectReplayText(net, 'AMP-SECRETS-VISIBLE-TEXT');
    const replay = net.replayText();
    expect(replay).not.toContain(SECURITY_ANSWER);
    expect(replay).not.toContain(RECOVERY_CODE);
    expectInputsMasked(net);
    report(net, 'light masking');
  });

  test('does not record recovery codes on a screen without Amplitude, nor the TOTP setup or later while its QR code stays', async ({
    page,
  }) => {
    const totp = { image: TOTP_IMAGE, provisionUrl: TOTP_URL };
    const net = await setup(page, {
      start: () => screenResponse('amp1', { amp: true }),
      next: (_body, call) =>
        [
          screenResponse('nonAmpCodes', { amp: false }),
          screenResponse('ampTotp', { amp: true, state: { totp } }),
          screenResponse('amp2', { amp: true }),
          screenResponse('nonAmp', { amp: false }),
        ][call - 1],
    });

    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await wc(page).locator('descope-button#submitAmp1').click();

    await expect(
      wc(page).getByText('NON-AMP-CODES-VISIBLE-TEXT'),
    ).toBeVisible();
    // the secrets really are on the page, so their absence below means not recorded
    await expect(wc(page).getByText(SHOWN_CODE)).toBeVisible();
    await waitSubmitDebounce(page);
    await wc(page).locator('descope-button#submitShown').click();

    await expect(wc(page).getByText('AMP-TOTP-VISIBLE-TEXT')).toBeVisible();
    const qrOnPage = () =>
      page.evaluate(
        (image) =>
          !!document
            .querySelector('descope-wc')
            .shadowRoot.querySelector('#content-root')
            ?.getAttribute('style')
            ?.includes(image),
        TOTP_IMAGE,
      );
    expect(await qrOnPage()).toBe(true);
    await waitSubmitDebounce(page);
    await wc(page).locator('descope-button#submitTotp').click();

    // the web component leaves the QR code on its content root after the TOTP screen
    await expect(wc(page).getByText('AMP-TWO-VISIBLE-TEXT')).toBeVisible();
    expect(await qrOnPage()).toBe(true);
    await waitSubmitDebounce(page);
    await wc(page).locator('descope-button#submitAmp2').click();
    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible();

    await expectReplayText(net, 'AMP-ONE-VISIBLE-TEXT');
    // a replay that recorded a later screen sends it when that screen is left, after this
    await net.quiet();
    const replay = net.replayText();
    expect(replay).not.toContain(SHOWN_CODE);
    expect(replay).not.toContain('NON-AMP-CODES-VISIBLE-TEXT');
    expect(replay).not.toContain(TOTP_IMAGE);
    expect(replay).not.toContain('TOTPSECRETKEY');
    expect(replay).not.toContain('AMP-TOTP-VISIBLE-TEXT');
    expect(replay).not.toContain('AMP-TWO-VISIBLE-TEXT');
    report(net, 'shown secrets');
  });

  test('keeps sending from one Amplitude screen to the next, stops when the element is removed', async ({
    page,
  }) => {
    const net = await setup(page, {
      start: () => screenResponse('amp1', { amp: true }),
      next: () => screenResponse('amp2', { amp: true }),
    });
    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await trackProbe(page, 'probe-amp1');
    await expectEvent(net, 'probe-amp1');

    await wc(page).locator('descope-button#submitAmp1').click();
    await expect(wc(page).getByText('AMP-TWO-VISIBLE-TEXT')).toBeVisible();
    await trackProbe(page, 'probe-amp2');
    await expectEvent(net, 'probe-amp2');

    await page.evaluate(() => document.querySelector('descope-wc').remove());
    await expectReplayText(net, 'AMP-TWO-VISIBLE-TEXT');

    const since = await net.quiet();
    await inactiveActivity(page, 'INACTIVE-AFTER-REMOVE');
    expectNothingSentSince(net, since, 'INACTIVE-AFTER-REMOVE');
    report(net, 'amp-to-amp');
  });

  test('sends what was recorded just before the element is removed', async ({
    page,
  }) => {
    // The replay compresses recorded changes later (idle callback, then a web worker), and
    // its stop() sends only what is compressed. Slow the worker down so the last screen is
    // still being compressed when the element is removed.
    await page.addInitScript(() => {
      const Orig = window.Worker;
      (window as any).Worker = class extends Orig {
        set onmessage(fn: any) {
          super.onmessage = (e: MessageEvent) =>
            setTimeout(() => fn.call(this, e), 300);
        }

        get onmessage() {
          return super.onmessage;
        }
      };
    });
    const net = await setup(page, {
      start: () => screenResponse('amp1', { amp: true }),
      next: () => screenResponse('amp2', { amp: true }),
    });
    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await trackProbe(page, 'probe-amp1');
    await expectEvent(net, 'probe-amp1');

    await wc(page).locator('descope-button#submitAmp1').click();
    await expect(wc(page).getByText('AMP-TWO-VISIBLE-TEXT')).toBeVisible();
    await page.evaluate(() => document.querySelector('descope-wc').remove());
    await expectReplayText(net, 'AMP-TWO-VISIBLE-TEXT');

    const since = await net.quiet();
    await inactiveActivity(page, 'INACTIVE-AFTER-LATE-SEND');
    expectNothingSentSince(net, since, 'INACTIVE-AFTER-LATE-SEND');
    report(net, 'late-send');
  });

  test('stays stopped after a same-screen error on a screen without Amplitude (restore path)', async ({
    page,
  }) => {
    const net = await setup(page, {
      // the start screen lists amplitude, so the restore reloads it
      config: { clientScripts: [ampScript()] },
      start: () => screenResponse('amp1', { amp: true }),
      next: (_body, call) =>
        call === 1
          ? screenResponse('nonAmp', { amp: false })
          : screenResponse('nonAmp', {
              amp: false,
              state: { errorText: 'Wrong code' },
            }),
    });
    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await trackProbe(page, 'probe-amp1');
    await expectEvent(net, 'probe-amp1');

    await wc(page).locator('descope-button#submitAmp1').click();
    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible();
    await expectReplayText(net, 'AMP-ONE-VISIBLE-TEXT');
    const since = await net.quiet();

    await wc(page).locator('descope-button#submitNonAmp').click();
    await expect
      .poll(() => net.flowCalls.filter((c) => c.kind === 'next').length)
      .toBe(2);
    // the restore re-enables the button once it ran
    await expect(
      wc(page).locator('descope-button#submitNonAmp'),
    ).not.toHaveAttribute('loading', 'true');
    await inactiveActivity(page, 'INACTIVE-AFTER-RESTORE');
    expectNothingSentSince(net, since, 'INACTIVE-AFTER-RESTORE');
    report(net, 'restore');
  });

  test('stops when a polling step lands on a screen without Amplitude', async ({
    page,
  }) => {
    // keeps polling until the probe event was sent, then the poll lands on nonAmp
    let leave = false;
    const net = await setup(page, {
      start: () => screenResponse('ampPoll', { amp: true }),
      next: () =>
        leave ? screenResponse('nonAmp', { amp: false }) : pollResponse(),
    });
    await expect(wc(page).getByText('AMP-POLL-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await trackProbe(page, 'probe-poll');
    await expectEvent(net, 'probe-poll');
    leave = true;

    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible({
      timeout: 15000,
    });
    await expectReplayText(net, 'AMP-POLL-VISIBLE-TEXT');
    const since = await net.quiet();
    await inactiveActivity(page, 'INACTIVE-AFTER-POLL');
    expectNothingSentSince(net, since, 'INACTIVE-AFTER-POLL');
    report(net, 'polling');
  });

  test('records on the start screen shown from the flow config, also after a remount (row 8)', async ({
    page,
  }) => {
    const net = await setup(page, {
      config: {
        startScreenId: 'startAmp',
        startScreenName: 'Start',
        clientScripts: [ampScript()],
      },
    });
    await expect(wc(page).getByText('START-AMP-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await trackProbe(page, 'probe-start');
    await expectEvent(net, 'probe-start');

    await page.evaluate(() => document.querySelector('descope-wc').remove());
    await expectReplayText(net, 'START-AMP-VISIBLE-TEXT');

    // mount a new element; its start screen has a new text
    screens.startAmp = screens.startAmp.replace(
      'START-AMP-VISIBLE-TEXT',
      'START-AMP-REMOUNT-TEXT',
    );
    try {
      await page.evaluate(() => {
        const el = document.createElement('descope-wc');
        ['project-id=pid', 'flow-id=amp-flow', 'nonce=rAnd0m'].forEach((a) => {
          const [k, v] = a.split('=');
          el.setAttribute(k, v);
        });
        document.body.appendChild(el);
      });
      await expect(wc(page).getByText('START-AMP-REMOUNT-TEXT')).toBeVisible();
      await trackProbe(page, 'probe-remount');
      await expectEvent(net, 'probe-remount');
      await page.evaluate(() => document.querySelector('descope-wc').remove());
      await expectReplayText(net, 'START-AMP-REMOUNT-TEXT');
    } finally {
      screens.startAmp = screens.startAmp.replace(
        'START-AMP-REMOUNT-TEXT',
        'START-AMP-VISIBLE-TEXT',
      );
    }
    expect(net.flowCalls.filter((c) => c.kind === 'start')).toEqual([]);
    report(net, 'start-screen');
  });

  test('stops after the flow succeeds on an Amplitude screen while the element stays mounted (row 9)', async ({
    page,
  }) => {
    const net = await setup(page, {
      start: () => screenResponse('amp1', { amp: true }),
      next: () => completedResponse(),
    });
    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await trackProbe(page, 'probe-before-success');
    await expectEvent(net, 'probe-before-success');

    const success = page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          document
            .querySelector('descope-wc')
            .addEventListener('success', () => resolve());
        }),
    );
    await wc(page).locator('descope-button#submitAmp1').click();
    await success;
    await expect(wc(page)).toBeAttached();
    await expectReplayText(net, 'AMP-ONE-VISIBLE-TEXT');

    const since = await net.quiet();
    await wc(page)
      .locator('descope-password input')
      .first()
      .fill('AFTER-SUCCESS-TYPED');
    await inactiveActivity(page, 'INACTIVE-AFTER-SUCCESS');
    expectNothingSentSince(net, since, 'INACTIVE-AFTER-SUCCESS');
    report(net, 'success');
  });

  (['cfg', 'replayBundle'] as const).forEach((held) => {
    test(`does not record the next screen when the user leaves during the load, ${held} held (row 10)`, async ({
      page,
    }) => {
      let release: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const net = await setup(page, {
        start: () => screenResponse('amp1', { amp: true }),
        next: (_body, call) =>
          call === 1
            ? screenResponse('nonAmp', { amp: false })
            : screenResponse('amp3', { amp: true }),
        hold: { [held]: gate },
      });
      await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
      // the analytics bundle comes from the same host as the replay bundle, so match the path
      const isHeldRequest = (r: { host: string; pathname: string }) =>
        held === 'cfg'
          ? r.host === 'sr-client-cfg.amplitude.com'
          : r.host === 'cdn.amplitude.com' &&
            r.pathname.includes('plugin-session-replay');
      await expect.poll(() => net.requests.some(isHeldRequest)).toBe(true);
      const heldAt = Date.now();

      await wc(page).locator('descope-button#submitAmp1').click();
      await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible();
      const nonAmpShownAt = Date.now();
      // eslint-disable-next-line no-console
      console.log(
        `AMP-REPORT row10-${held} held for ${nonAmpShownAt - heldAt}ms`,
      );
      release();
      await waitForInit(page);
      await net.quiet(1500);

      // back to an Amplitude screen: replay works at all (positive control)
      await wc(page).locator('descope-button#submitNonAmp').click();
      await expect(wc(page).getByText('AMP-THREE-VISIBLE-TEXT')).toBeVisible();
      await trackProbe(page, 'probe-amp3');
      await expectEvent(net, 'probe-amp3');
      await page.evaluate(() => document.querySelector('descope-wc').remove());
      await expectReplayText(net, 'AMP-THREE-VISIBLE-TEXT');
      await net.quiet();

      // evidence: each replay request with the non-Amplitude text, when it was sent
      // relative to the screen change, and which recorded events hold the text
      const leaked = net
        .replayRequests()
        .filter((r) => r.body.includes('NON-AMP-VISIBLE-TEXT'))
        .map((r) => {
          const hits = decodeReplay(r.body)
            .filter((e) => JSON.stringify(e).includes('NON-AMP-VISIBLE-TEXT'))
            .map(
              (e) =>
                `type=${e?.type} source=${e?.data?.source} t=${
                  (e?.timestamp || 0) - nonAmpShownAt
                }ms`,
            );
          return `${r.url.split('?')[0]} sent=${r.at - nonAmpShownAt}ms ${
            r.body.length
          }B events=[${hits.join(', ')}]`;
        });
      expect(
        leaked,
        'replay requests holding the non-Amplitude screen',
      ).toEqual([]);
      report(net, `row10-${held}`);
    });
  });

  // Restart-on-error clears only executionId, the old screenState stays (row 12).
  const restartError = (): FlowResponse => ({
    __status: 400,
    errorCode: 'E102004',
    errorDescription: 'flow requested is in old version',
    errorMessage: 'flow requested is in old version',
  });

  test('restart on error: from an Amplitude screen to a start screen without Amplitude stops recording (row 12)', async ({
    page,
  }) => {
    const net = await setup(page, {
      config: { startScreenId: 'nonAmp', startScreenName: 'Start' },
      start: () => screenResponse('amp1', { amp: true }),
      next: () => restartError(),
    });
    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible();
    await wc(page).locator('descope-button#submitNonAmp').click();
    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await trackProbe(page, 'probe-amp1');
    await expectEvent(net, 'probe-amp1');

    await wc(page).locator('descope-button#submitAmp1').click();
    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeHidden();
    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible();
    await expectReplayText(net, 'AMP-ONE-VISIBLE-TEXT');
    const since = await net.quiet();
    await inactiveActivity(page, 'INACTIVE-AFTER-RESTART');
    expectNothingSentSince(net, since, 'INACTIVE-AFTER-RESTART');
    report(net, 'restart-to-non-amp');
  });

  test('restart on error: from a screen without Amplitude to an Amplitude start screen records again (row 12)', async ({
    page,
  }) => {
    const net = await setup(page, {
      config: {
        startScreenId: 'startAmp',
        startScreenName: 'Start',
        clientScripts: [ampScript()],
      },
      start: () => screenResponse('nonAmp', { amp: false }),
      next: () => restartError(),
    });
    await expect(wc(page).getByText('START-AMP-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await wc(page).locator('descope-button#submitStart').click();
    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible();
    await wc(page).locator('descope-button#submitNonAmp').click();
    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeHidden();
    await expect(wc(page).getByText('START-AMP-VISIBLE-TEXT')).toBeVisible();
    // the probe passes the gate only if the start screen counts as an Amplitude screen
    await trackProbe(page, 'probe-after-restart');
    await expectEvent(net, 'probe-after-restart');
    // new text shown only after the restart: the replay must record again
    await expect
      .poll(() =>
        // eslint-disable-next-line no-underscore-dangle -- the script's own global
        page.evaluate(() => (window as any).__descopeAmplitude?.replayOn),
      )
      .toBe(true);
    await page.evaluate(() => {
      const div = document.createElement('div');
      div.textContent = 'AFTER-RESTART-MARKER';
      document.body.appendChild(div);
    });
    // give the replay time to record the marker; removing the element then stops the
    // replay, which sends what it recorded
    await page.waitForTimeout(1000);
    await page.evaluate(() => document.querySelector('descope-wc').remove());
    await expectReplayText(net, 'AFTER-RESTART-MARKER');
    report(net, 'restart-to-amp');
  });

  test('no browser key: nothing loads and the flow still runs (P3)', async ({
    page,
  }) => {
    const noKey = () => {
      const r = screenResponse('amp1', { amp: true });
      r.screen.state.clientScripts = [{ id: 'amplitude', initArgs: {} }];
      return r;
    };
    const net = await setup(page, {
      start: noKey,
      next: () => screenResponse('amp2', { amp: false }),
    });
    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await wc(page).locator('descope-button#submitAmp1').click();
    await expect(wc(page).getByText('AMP-TWO-VISIBLE-TEXT')).toBeVisible();
    await waitForScript(page);
    // the module runs right after the download, so a short wait is enough to see it send nothing
    await page.waitForTimeout(500);
    expect(net.requests.map((r) => r.host + r.pathname)).toEqual([]);
    expect(
      // eslint-disable-next-line no-underscore-dangle -- the script's own global
      await page.evaluate(() => !!(window as any).__descopeAmplitude),
    ).toBe(false);
  });

  test('host page already runs Amplitude: we load nothing and leave its object alone (P5)', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as any).amplitude = {
        hostOwned: true,
        init: () => {},
        track: () => {},
      };
    });
    const net = await setup(page, {
      start: () => screenResponse('amp1', { amp: true }),
    });
    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForScript(page);
    // the module runs right after the download, so a short wait is enough to see it send nothing
    await page.waitForTimeout(500);
    expect(net.requests.map((r) => r.host + r.pathname)).toEqual([]);
    const state = await page.evaluate(() => ({
      host: (window as any).amplitude?.hostOwned,
      // eslint-disable-next-line no-underscore-dangle -- the script's own global
      ours: !!(window as any).__descopeAmplitude,
    }));
    expect(state).toEqual({ host: true, ours: false });
  });

  test('EU server zone uses the EU hosts', async ({ page }) => {
    const net = await setup(page, {
      start: () => screenResponse('amp1', { amp: true, serverZone: 'EU' }),
    });
    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    await trackProbe(page, 'probe-eu');
    await expectEvent(net, 'probe-eu');
    await page.evaluate(() => document.querySelector('descope-wc').remove());
    await expectReplayText(net, 'AMP-ONE-VISIBLE-TEXT');

    const hosts = new Set(net.requests.map((r) => r.host));
    expect(hosts).toContain('api.eu.amplitude.com');
    expect(hosts).toContain('api-sr.eu.amplitude.com');
    expect(hosts).toContain('sr-client-cfg.eu.amplitude.com');
    [
      'api2.amplitude.com',
      'api-sr.amplitude.com',
      'sr-client-cfg.amplitude.com',
    ].forEach((us) => expect(hosts).not.toContain(us));
    report(net, 'eu');
  });
  // Row 11: the real Amplitude test project (etc#21229). Runs only with the key in the env,
  // e.g. AMPLITUDE_E2E_BROWSER_KEY from 1Password. Real CDN files (so the SRI hashes are
  // checked against them), real remote config, real ingestion. The project must have
  // Session Replay on with a 100% sample rate, or no replay is sent.
  test('live: the real Amplitude project accepts the events and a masked replay (row 11)', async ({
    page,
    browserName,
  }) => {
    test.skip(!LIVE_KEY, 'AMPLITUDE_E2E_BROWSER_KEY is not set');
    test.skip(browserName !== 'chromium', 'one real run is enough');
    const runId = `live-${Date.now()}`;
    const net = await setup(page, {
      live: true,
      start: () => screenResponse('amp1', { amp: true, key: LIVE_KEY }),
      next: () => screenResponse('nonAmp', { amp: false }),
    });

    await expect(wc(page).getByText('AMP-ONE-VISIBLE-TEXT')).toBeVisible();
    await waitForInit(page);
    const ids = await page.evaluate(() => {
      // eslint-disable-next-line no-underscore-dangle -- the script's own global
      const { client } = (window as any).__descopeAmplitude;
      return {
        sessionId: client.getSessionId(),
        deviceId: client.getDeviceId(),
      };
    });

    const password = wc(page).locator('descope-password input').first();
    // focus, not click: in WebKit the click check sees descope-wc on top of the slotted input
    await password.focus();
    await password.pressSequentially(PASSWORD, { delay: 20 });
    await wc(page).locator('descope-passcode input').first().focus();
    await page.keyboard.type(OTP, { delay: 50 });
    await trackProbe(page, `probe-${runId}`);
    await expectEvent(net, `probe-${runId}`);

    await wc(page).locator('descope-button#submitAmp1').click();
    await expect(wc(page).getByText('NON-AMP-VISIBLE-TEXT')).toBeVisible();
    await expectReplayText(net, 'AMP-ONE-VISIBLE-TEXT');
    const since = await net.quiet();
    // quiet() looks at when requests started; wait for the real answers too
    await expect
      .poll(
        () =>
          net.requests
            .filter(
              (r) => r.host !== 'cdn.amplitude.com' && r.status === undefined,
            )
            .map((r) => r.host),
        {
          timeout: 20000,
          message: 'Amplitude responses still pending (hosts below)',
        },
      )
      .toEqual([]);

    const cfg = net.requests.find((r) => r.host.startsWith('sr-client-cfg.'));
    expect(cfg?.status, `remote config: ${cfg?.response}`).toBe(200);
    net.eventRequests().forEach((r) => expect(r.status, r.response).toBe(200));
    net.replayRequests().forEach((r) => expect(r.status, r.response).toBe(200));
    expect(net.replayText()).not.toContain(PASSWORD);
    expect(net.replayText()).not.toContain(OTP);

    await inactiveActivity(page, 'INACTIVE-LIVE');
    expectNothingSentSince(net, since, 'INACTIVE-LIVE');
    // eslint-disable-next-line no-console
    console.log(`AMP-LIVE ${JSON.stringify({ runId, ...ids })}`);
    report(net, 'live');
  });
});
