/* eslint-disable import/order */
// @ts-nocheck

import {
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  fixtures,
  fetchMock,
  flowEventMock,
  generateSdkResponse,
  WAIT_TIMEOUT,
  ensureFingerprintIds,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { waitFor } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';

import '../src/lib/descope-wc';

import { ASSETS_FOLDER } from '../src/lib/constants';
import { sha256Hex } from '../src/lib/helpers';

describe('web-component config', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  it('it loads the fonts from the config when loading', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());

    fixtures.configContent = {
      ...fixtures.configContent,
      cssTemplate: {
        light: { fonts: { font1: { url: 'font.url' } } },
      },
    };

    fixtures.pageContent =
      '<descope-button id="submitterId">click</descope-button><span>It works!</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" theme="light" project-id="1"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('It works!'), {
      timeout: 20000,
    });

    await waitFor(
      () =>
        expect(
          document.head.querySelector(`link[href="font.url"]`),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );
  }, 20000);

  it('loads flow start screen if its in config file', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());

    fixtures.configContent = {
      ...fixtures.configContent,
      flows: {
        'sign-in': { startScreenId: 'screen-0' },
      },
    };

    fixtures.pageContent = '<div>hey</div>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('hey'), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startMock).not.toBeCalled();
    const expectedHtmlPath = `/pages/1/${ASSETS_FOLDER}/screen-0.html`;

    const htmlUrlPathRegex = new RegExp(`//[^/]+${expectedHtmlPath}$`);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(htmlUrlPathRegex),
      expect.any(Object),
    );
  });

  it('should fetch config file once', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());

    fixtures.pageContent = '<div>hey</div>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('hey'), {
      timeout: WAIT_TIMEOUT,
    });

    expect(
      fetchMock.mock.calls.filter((call) => call[0].endsWith('config.json'))
        .length,
    ).toBe(1);
  });

  it('runs fingerprint when config contains the correct fields', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());

    fixtures.configContent = {
      flows: {
        'sign-in': {
          startScreenId: 'screen-0',
          fingerprintEnabled: true,
          fingerprintKey: 'fp-public-key',
        },
      },
    };

    fixtures.pageContent = '<div>hey</div>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" base-url="http://base.url"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('hey'), {
      timeout: WAIT_TIMEOUT,
    });
    expect(ensureFingerprintIds).toHaveBeenCalledWith(
      'fp-public-key',
      'http://base.url',
    );
  });

  // Client-side validation tracking is per flow and off unless config.json says
  // otherwise. These drive the component's own submit path, so they cover the
  // wiring from config.json through to what actually goes on the wire.
  describe('client-side validation tracking', () => {
    // A screen shaped like a real one: a required field and the button
    // #hydrate binds to, so clicking it runs the component's own validation.
    const SCREEN = `<input name="email" required />
      <button data-type="button" id="submit-btn">Continue</button>`;

    const mountFlow = async (
      flowConfig: Record<string, any>,
      startResponse?: any,
    ) => {
      startMock.mockReturnValueOnce(startResponse ?? generateSdkResponse());
      fixtures.configContent = { flows: { 'sign-in': flowConfig } };
      fixtures.pageContent = SCREEN;
      document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1" base-url="http://base.url"></descope-wc>`;
      const el: any = await waitFor(
        () => {
          const node: any = document.querySelector('descope-wc');
          if (!node?.shadowRoot?.querySelector('#submit-btn')) {
            throw new Error('screen not rendered yet');
          }
          return node;
        },
        { timeout: WAIT_TIMEOUT },
      );
      return el;
    };

    // What a user does: press the button with the field left empty.
    const submitEmpty = (el: any) => {
      el.shadowRoot.querySelector('#submit-btn').click();
      window.dispatchEvent(new Event('pagehide')); // force any pending flush
    };

    // Validation events go out over the SDK, the same as flow.start/flow.next.
    const eventCalls = () => flowEventMock.mock.calls;

    const lastEvent = () => {
      const [, events] = eventCalls()[eventCalls().length - 1];
      return events[0];
    };

    it('sends nothing when the flow config omits the flag', async () => {
      const el = await mountFlow({ startScreenId: 'screen-0' });

      submitEmpty(el);

      expect(eventCalls()).toHaveLength(0);
    });

    it('holds a start-screen failure, then sends it with the start screen identity', async () => {
      const el = await mountFlow({
        startScreenId: 'start-screen-id',
        startScreenName: 'Welcome Screen',
        clientValidationTrackingEnabled: true,
      });

      submitEmpty(el);
      // The start screen renders before the flow starts, so there is nothing to
      // attribute this to yet.
      expect(eventCalls()).toHaveLength(0);

      // The flow starts (user fixed the input and continued).
      el.setValidationTrackingExecution('exec-1');

      expect(eventCalls()).toHaveLength(1);
      expect(eventCalls()[0][0]).toBe('exec-1');
      const event = lastEvent();
      expect(event.field).toBe('email');
      expect(event.rule).toBe('required');
      // identity comes from config.json, the only place that knows it
      expect(event.screenId).toBe('start-screen-id');
      expect(event.screenName).toBe('Welcome Screen');
    });

    it('uses the condition-resolved screen, not the flow-level config', async () => {
      // With conditions, the screen the config renders first is picked by
      // calculateConditions and there is no flow-level startScreenId at all.
      // The held error must carry the resolved screen, not an empty identity.
      // 'ELSE' always matches, so the resolved screen is deterministic here.
      const el = await mountFlow({
        clientValidationTrackingEnabled: true,
        conditions: [
          {
            key: 'ELSE',
            met: {
              screenId: 'condition-screen-id',
              screenName: 'Condition Screen',
              interactionId: 'else-branch',
            },
          },
        ],
      });

      submitEmpty(el);
      expect(eventCalls()).toHaveLength(0); // held, no execution yet

      el.setValidationTrackingExecution('exec-1');

      expect(eventCalls()).toHaveLength(1);
      const event = lastEvent();
      expect(event.screenId).toBe('condition-screen-id');
      expect(event.screenName).toBe('Condition Screen');
    });

    it('uses the running flow screen identity once the flow has started', async () => {
      // No startScreenId, so the component starts the flow and renders the
      // screen the response names.
      const el = await mountFlow(
        { clientValidationTrackingEnabled: true },
        generateSdkResponse({
          executionId: 'exec-1',
          screenId: 'screen-9',
          stepName: 'Step Nine',
        }),
      );

      submitEmpty(el);

      expect(eventCalls()).toHaveLength(1);
      const event = lastEvent();
      expect(event.screenId).toBe('screen-9');
      expect(event.screenName).toBe('Step Nine');
    });
  });

  describe('hosted page host check', () => {
    const originalHostname = window.location.hostname;
    const BLOCKED_CODE = 'J151002';

    const mount = (attrs: string, hostname: string, config: object) => {
      startMock.mockReturnValue(generateSdkResponse());
      fixtures.configContent = { ...fixtures.configContent, ...config };
      fixtures.pageContent = '<span>It works!</span>';
      window.location.hostname = hostname;
      document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1" ${attrs}></descope-wc>`;
      return document.querySelector('descope-wc');
    };

    // SHA-256 of auth.acme.com, as the backend writes it
    const acmeHash =
      'd87161d2da236a3fb9493db60c6ebcde585088843e45f3bbf32cbf83f74921d4';
    const domains = {
      customDomainHashes: [acmeHash],
      descopeDomains: ['descope.com', 'api.use1.descope.com'],
    };

    afterEach(() => {
      window.location.hostname = originalHostname;
    });

    // jsdom has no crypto.subtle or TextEncoder. Node's webcrypto settles on the
    // thread pool, which the harness's fake timers never wait for, so digest is
    // backed by createHash, which settles at once
    beforeAll(() => {
      // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
      const { createHash } = require('crypto');
      // eslint-disable-next-line @typescript-eslint/no-var-requires, global-require
      const { TextEncoder } = require('util');
      Object.defineProperty(globalThis, 'TextEncoder', {
        value: TextEncoder,
        configurable: true,
      });
      Object.defineProperty(globalThis.crypto, 'subtle', {
        value: {
          digest: async (_alg: string, data: Uint8Array) =>
            Uint8Array.from(createHash('sha256').update(data).digest()).buffer,
        },
        configurable: true,
      });
    });

    // the backend's TestHashHostnames checks the same vector
    it('hashes a hostname the way the backend does', async () => {
      await expect(sha256Hex('auth.owner.example.com')).resolves.toBe(
        'bf75219282db5f402ef6a699b62c670d3ddc1ad9822fd57abdbb921126c0994f',
      );
    });

    it.each([
      ['no attribute', '', 'evil.example'],
      ['hosted-page="false"', 'hosted-page="false"', 'evil.example'],
      ['listed custom domain', 'hosted-page="true"', 'auth.acme.com'],
      [
        'custom domain with trailing dot and caps',
        'hosted-page="true"',
        'Auth.Acme.com.',
      ],
      ['a Descope domain', 'hosted-page="true"', 'descope.com'],
      ['under a Descope domain', 'hosted-page="true"', 'auth.use1.descope.com'],
      ['the API host', 'hosted-page="true"', 'api.use1.descope.com'],
      ['localhost', 'hosted-page="true"', 'localhost'],
      ['a localhost subdomain', 'hosted-page="true"', 'app.localhost'],
      ['an IPv4 loopback', 'hosted-page="true"', '127.0.0.5'],
    ])('starts the flow: %s', async (_name, attrs, host) => {
      mount(attrs, host, domains);
      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });
      expect(startMock).toHaveBeenCalled();
    });

    it('starts the flow when descopeDomains is absent', async () => {
      mount('hosted-page="true"', 'evil.example', {
        customDomainHashes: [acmeHash],
        descopeDomains: undefined,
      });
      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });
      expect(startMock).toHaveBeenCalled();
    });

    it.each([null, undefined, acmeHash])(
      'does not throw when customDomainHashes is %p',
      async (customDomainHashes) => {
        mount('hosted-page="true"', 'auth.use1.descope.com', {
          ...domains,
          customDomainHashes,
        });
        await waitFor(() => screen.getByShadowText('It works!'), {
          timeout: WAIT_TIMEOUT,
        });
        expect(startMock).toHaveBeenCalled();
      },
    );

    it.each([null, undefined])(
      'blocks a foreign host when customDomainHashes is %p',
      async (customDomainHashes) => {
        const el = mount('hosted-page="true"', 'evil.example', {
          ...domains,
          customDomainHashes,
        });
        const onError = jest.fn();
        el.addEventListener('error', onError);
        await waitFor(() => expect(onError).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });
        expect(startMock).not.toHaveBeenCalled();
      },
    );

    // config.json names no hostname, so a plain hostname in the list matches nothing
    it('blocks a custom domain listed by name instead of hash', async () => {
      const el = mount('hosted-page="true"', 'auth.acme.com', {
        ...domains,
        customDomainHashes: ['auth.acme.com'],
      });
      const onError = jest.fn();
      el.addEventListener('error', onError);
      await waitFor(() => expect(onError).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      expect(startMock).not.toHaveBeenCalled();
    });

    it('checks the host again when project-id changes after init', async () => {
      const el = mount('hosted-page="true"', 'auth.acme.com', domains);
      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });
      const onError = jest.fn();
      el.addEventListener('error', onError);
      startMock.mockClear();

      // the other project does not list this host
      fixtures.configContent = {
        ...fixtures.configContent,
        customDomainHashes: [],
      };
      el.setAttribute('project-id', '2');

      await waitFor(() => expect(onError).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      expect(onError.mock.calls[0][0].detail.errorCode).toBe(BLOCKED_CODE);
      expect(startMock).not.toHaveBeenCalled();
    });

    it('fetches config.json once on a normal load', async () => {
      fetchMock.mockClear();
      mount('hosted-page="true"', 'auth.acme.com', domains);
      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });
      expect(
        fetchMock.mock.calls.filter((call) => call[0].endsWith('config.json')),
      ).toHaveLength(1);
    });

    it('starts the flow when the project goes A, B, A before the check of B ends', async () => {
      const el = mount('hosted-page="true"', 'auth.acme.com', domains);
      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });
      startMock.mockClear();
      startMock.mockReturnValue(generateSdkResponse());

      el.setAttribute('project-id', '2');
      el.setAttribute('project-id', '1');

      await waitFor(() => expect(startMock).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
    });

    it('keeps a blocked project blocked when another attribute changes', async () => {
      const el = mount('hosted-page="true"', 'auth.acme.com', domains);
      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });
      const onError = jest.fn();
      el.addEventListener('error', onError);
      startMock.mockClear();

      fixtures.configContent = {
        ...fixtures.configContent,
        customDomainHashes: [],
      };
      el.setAttribute('project-id', '2');
      // changed in the same tick, while the host check is pending
      el.setAttribute('flow-id', 'sign-up');
      await waitFor(() => expect(onError).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      // a later change must not start the flow either
      el.setAttribute('flow-id', 'sign-in');
      // let the state callbacks and the pending checks run
      for (let i = 0; i < 10; i += 1) {
        jest.advanceTimersByTime(10);
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
      }
      expect(startMock).not.toHaveBeenCalled();
    });

    it.each([
      'evil.example',
      'notdescope.com',
      'descope.com.evil.example',
      'auth.acme.com.evil.example',
    ])('blocks an unlisted host (%s)', async (host) => {
      const el = document.createElement('descope-wc');
      const onError = jest.fn();
      el.addEventListener('error', onError);
      startMock.mockReturnValue(generateSdkResponse());
      fixtures.configContent = { ...fixtures.configContent, ...domains };
      fixtures.pageContent = '<span>It works!</span>';
      window.location.hostname = host;
      el.setAttribute('flow-id', 'sign-in');
      el.setAttribute('project-id', '1');
      el.setAttribute('hosted-page', 'true');
      document.body.appendChild(el);

      await waitFor(() => expect(onError).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      expect(onError.mock.calls[0][0].detail).toEqual(
        expect.objectContaining({ errorCode: BLOCKED_CODE }),
      );
      expect(startMock).not.toHaveBeenCalled();
      expect(screen.queryByShadowText('It works!')).not.toBeInTheDocument();
    });
  });
});
