/* eslint-disable import/order */
// @ts-nocheck

import {
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  nextMock,
  fixtures,
  scriptMock,
  orginalCreateElement,
  mockClientScript,
  mockPresentScript,
  mockRefreshScript,
  WAIT_TIMEOUT,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { waitFor, fireEvent } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';

import '../src/lib/descope-wc';

import { SDK_SCRIPTS_LOAD_TIMEOUT } from '../src/lib/constants';
import { generateSdkResponse } from './testUtils';

describe('web-component', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  describe('clientScripts', () => {
    beforeEach(() => {
      jest.spyOn(document, 'createElement').mockImplementation((element) => {
        if (element.toLowerCase() === 'script') {
          return scriptMock;
        }
        return orginalCreateElement.apply(document, [element]);
      });
      window.descope = { grecaptcha: mockClientScript };
    });
    it('should run client script from config.json', async () => {
      fixtures.configContent = {
        flows: {
          'sign-in': {
            startScreenId: 'screen-0',
            clientScripts: [
              {
                id: 'grecaptcha',
                initArgs: {
                  enterprise: true,
                  siteKey: 'SITE_KEY',
                },
                resultKey: 'riskToken',
              },
            ],
          },
        },
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="email" name="email"></input><span>hey</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('hey'), {
        timeout: WAIT_TIMEOUT,
      });
      scriptMock.onload();

      await waitFor(() =>
        expect(mockClientScript).toHaveBeenCalledWith(
          {
            enterprise: true,
            siteKey: 'SITE_KEY',
          },
          expect.any(Object),
          expect.any(Function),
          expect.any(Object),
        ),
      );
    });
    it('should run client script from client conditions', async () => {
      fixtures.configContent = {
        ...fixtures.configContent,
        flows: {
          'sign-in': {
            conditions: [
              {
                key: 'idpInitiated',
                met: {
                  interactionId: 'vhz8zebfaw',
                  screenId: 'recaptcha/SC2scMzI9OUnOEqJzEy3cg99U5f1t',
                },
                operator: 'is-true',
                predicate: '',
                unmet: {
                  clientScripts: [
                    {
                      id: 'grecaptcha',
                      initArgs: {
                        enterprise: true,
                        siteKey: 'SITE_KEY',
                      },
                      resultKey: 'riskToken',
                    },
                  ],
                  interactionId: 'ELSE',
                  screenId: 'recaptcha/SC2sJnbxyv3mFNePczbiDTL4AfuNN',
                },
              },
              {
                key: 'ELSE',
                met: {
                  clientScripts: [
                    {
                      id: 'grecaptcha',
                      initArgs: {
                        enterprise: true,
                        siteKey: 'SITE_KEY',
                      },
                      resultKey: 'riskToken',
                    },
                  ],
                  interactionId: 'ELSE',
                  screenId: 'recaptcha/SC2sJnbxyv3mFNePczbiDTL4AfuNN',
                },
                unmet: {},
              },
            ],
          },
        },
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="email" name="email"></input><span>hey</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('hey'), {
        timeout: WAIT_TIMEOUT,
      });
      scriptMock.onload();

      await waitFor(() =>
        expect(mockClientScript).toHaveBeenCalledWith(
          {
            enterprise: true,
            siteKey: 'SITE_KEY',
          },
          expect.any(Object),
          expect.any(Function),
          expect.any(Object),
        ),
      );
    });
    describe('should run client script from sdk response', () => {
      beforeEach(async () => {
        mockPresentScript.mockClear();
        mockRefreshScript.mockClear();

        startMock.mockReturnValueOnce(
          generateSdkResponse({
            screenState: {
              clientScripts: [
                {
                  id: 'grecaptcha',
                  initArgs: {
                    enterprise: true,
                    siteKey: 'SITE_KEY',
                  },
                  resultKey: 'riskToken',
                },
              ],
            },
          }),
        );
        nextMock.mockReturnValueOnce(generateSdkResponse());

        fixtures.pageContent =
          '<descope-button id="submitterId">click</descope-button><input id="email" name="email"></input><span>hey</span>';

        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

        await waitFor(() => screen.findByShadowText('hey'), {
          timeout: WAIT_TIMEOUT,
        });

        scriptMock.onload();
        await waitFor(() =>
          expect(mockClientScript).toHaveBeenCalledWith(
            {
              enterprise: true,
              siteKey: 'SITE_KEY',
            },
            expect.any(Object),
            expect.any(Function),
            expect.any(Object),
          ),
        );
      });
      it('should run client script perform and refresh', async () => {
        mockPresentScript.mockResolvedValueOnce(true);

        fireEvent.click(screen.getByShadowText('click'));

        await waitFor(() => expect(mockPresentScript).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        await waitFor(() => expect(mockRefreshScript).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        await waitFor(() => expect(nextMock).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });
      });
    });
    it('should send the next request if timeout is reached', async () => {
      // a module without `present` signals readiness via the callback, so a
      // module that never calls it is only released by the load timeout
      const mockSilentScript = jest.fn(() => ({
        id: 'grecaptcha',
        start: jest.fn(),
        stop: jest.fn(),
      }));
      window.descope = { grecaptcha: mockSilentScript };
      fixtures.configContent = {
        ...fixtures.configContent,
        flows: {
          'sign-in': {
            startScreenId: 'screen-0',
            clientScripts: [
              {
                id: 'grecaptcha',
                initArgs: {
                  enterprise: true,
                  siteKey: 'SITE_KEY',
                },
                resultKey: 'riskToken',
              },
            ],
          },
        },
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="email" name="email"></input><span>hey</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('hey'), {
        timeout: WAIT_TIMEOUT,
      });

      scriptMock.onload();
      await waitFor(() =>
        expect(mockSilentScript).toHaveBeenCalledWith(
          {
            enterprise: true,
            siteKey: 'SITE_KEY',
          },
          expect.any(Object),
          expect.any(Function),
          expect.any(Object),
        ),
      );

      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(() => expect(startMock).not.toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      await waitFor(
        () =>
          expect(screen.getByShadowText('click')).toHaveAttribute(
            'loading',
            'true',
          ),
        {
          timeout: WAIT_TIMEOUT,
        },
      );

      jest.advanceTimersByTime(SDK_SCRIPTS_LOAD_TIMEOUT + 1);

      await waitFor(() => expect(startMock).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      await waitFor(
        () =>
          expect(screen.getByShadowText('click')).toHaveAttribute('loading'),
        {
          timeout: WAIT_TIMEOUT,
        },
      );
    });

    // The mirror of the test below: a module with no `present` has no submit-time
    // gate, so its result can only arrive via the load callback. Releasing it at
    // construction would let the flow request go out without that result - e.g.
    // fingerprint and forter, which expose neither `present` nor `refresh`.
    it('should keep waiting for a module that has no present hook', async () => {
      const mockSilentScript = jest.fn(() => ({
        id: 'grecaptcha',
        start: jest.fn(),
        stop: jest.fn(),
      }));
      window.descope = { grecaptcha: mockSilentScript };

      fixtures.configContent = {
        ...fixtures.configContent,
        flows: {
          'sign-in': {
            startScreenId: 'screen-0',
            clientScripts: [
              {
                id: 'grecaptcha',
                initArgs: {
                  enterprise: true,
                  siteKey: 'SITE_KEY',
                },
                resultKey: 'riskToken',
              },
            ],
          },
        },
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="email" name="email"></input><span>hey</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('hey'), {
        timeout: WAIT_TIMEOUT,
      });

      scriptMock.onload();
      await waitFor(() => expect(mockSilentScript).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });

      fireEvent.click(screen.getByShadowText('click'));

      // Flush microtasks only. The module never called the callback, so nothing
      // should release the submit until the load timeout elapses.
      for (let i = 0; i < 50; i += 1) {
        await Promise.resolve(); // eslint-disable-line no-await-in-loop
      }

      expect(startMock).not.toHaveBeenCalled();

      jest.advanceTimersByTime(SDK_SCRIPTS_LOAD_TIMEOUT + 1);

      await waitFor(() => expect(startMock).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
    });

    it('should not wait for the load timeout when the module implements present', async () => {
      mockPresentScript.mockClear();
      mockPresentScript.mockResolvedValueOnce(true);

      fixtures.configContent = {
        ...fixtures.configContent,
        flows: {
          'sign-in': {
            startScreenId: 'screen-0',
            clientScripts: [
              {
                id: 'grecaptcha',
                initArgs: {
                  enterprise: true,
                  siteKey: 'SITE_KEY',
                },
                resultKey: 'riskToken',
              },
            ],
          },
        },
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="email" name="email"></input><span>hey</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('hey'), {
        timeout: WAIT_TIMEOUT,
      });

      scriptMock.onload();
      await waitFor(() => expect(mockClientScript).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });

      fireEvent.click(screen.getByShadowText('click'));

      // the module never calls the load callback - it produces its token when
      // presented - so the submit must go through without the load timeout
      // firing. Flush microtasks only, never advancing timers, so reaching the
      // next call cannot depend on SDK_SCRIPTS_LOAD_TIMEOUT elapsing.
      for (let i = 0; i < 50; i += 1) {
        await Promise.resolve(); // eslint-disable-line no-await-in-loop
      }

      expect(mockPresentScript).toHaveBeenCalled();
      expect(startMock).toHaveBeenCalled();
    });

    it('should not log the load timeout when scripts load in time', async () => {
      const warnMock = jest.fn();

      fixtures.configContent = {
        ...fixtures.configContent,
        flows: {
          'sign-in': {
            startScreenId: 'screen-0',
            clientScripts: [
              {
                id: 'grecaptcha',
                initArgs: {
                  enterprise: true,
                  siteKey: 'SITE_KEY',
                },
                resultKey: 'riskToken',
              },
            ],
          },
        },
      };
      fixtures.pageContent = '<span>hey</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;
      document.querySelector('descope-wc').logger = { warn: warnMock };

      await waitFor(() => screen.findByShadowText('hey'), {
        timeout: WAIT_TIMEOUT,
      });

      scriptMock.onload();
      await waitFor(() => expect(mockClientScript).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      // let the race settle and clear its timer before the timeout elapses
      for (let i = 0; i < 50; i += 1) {
        await Promise.resolve(); // eslint-disable-line no-await-in-loop
      }

      jest.advanceTimersByTime(SDK_SCRIPTS_LOAD_TIMEOUT + 1);

      expect(warnMock).not.toHaveBeenCalledWith(
        'SDK scripts loading timeout',
        expect.anything(),
      );
    });

    describe('preview', () => {
      const makeModule = () =>
        jest.fn(() => ({
          start: jest.fn(),
          stop: jest.fn(),
          refresh: jest.fn(),
        }));

      const renderWithScreenScripts = async (preview: boolean) => {
        const clientSignals = makeModule();
        const hcaptcha = makeModule();
        window.descope = { clientSignals, hcaptcha };

        // no start screen in config, so both scripts arrive only from the
        // start response's screen.state.clientScripts (no flag seed)
        startMock.mockReturnValueOnce(
          generateSdkResponse({
            screenState: {
              clientScripts: [
                { id: 'clientSignals', initArgs: {}, resultKey: 'signals' },
                {
                  id: 'hcaptcha',
                  initArgs: { siteKey: 'SITE_KEY' },
                  resultKey: 'riskToken',
                },
              ],
            },
          }),
        );
        fixtures.pageContent = '<span>hey</span>';

        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" ${
          preview ? 'preview="true"' : ''
        }></descope-wc>`;

        await waitFor(() => screen.findByShadowText('hey'), {
          timeout: WAIT_TIMEOUT,
        });
        await waitFor(() => expect(hcaptcha).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        const wc = document.querySelector('descope-wc');
        return { wc, clientSignals, hcaptcha };
      };

      it('should not load client signals in preview, but still load other scripts', async () => {
        const { wc, clientSignals } = await renderWithScreenScripts(true);

        expect(clientSignals).not.toHaveBeenCalled();
        expect(
          wc.shadowRoot.querySelector('div[data-script-id="clientSignals"]'),
        ).toBeNull();
        expect(
          wc.shadowRoot.querySelector('div[data-script-id="hcaptcha"]'),
        ).toBeTruthy();
      });

      it('should load client signals when not in preview', async () => {
        const { wc, clientSignals } = await renderWithScreenScripts(false);

        expect(clientSignals).toHaveBeenCalled();
        expect(
          wc.shadowRoot.querySelector('div[data-script-id="clientSignals"]'),
        ).toBeTruthy();
      });
    });

    it('should load sdk script when flow configured with sdk script', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      const mockForterScript = jest.fn(() => ({
        id: 'forter',
        start: jest.fn(),
        stop: jest.fn(),
        refresh: jest.fn(),
        present: jest.fn(),
      }));
      window.descope = { forter: mockForterScript };
      const scriptId = 'forter';
      const resultKey = 'some-result-key';
      const resultValue = 'some-value';

      fixtures.configContent = {
        flows: {
          'sign-in': {
            startScreenId: 'screen-0',
            sdkScripts: [
              {
                id: scriptId,
                initArgs: {
                  siteId: 'some-site-id',
                },
                resultKey,
              },
            ],
          },
        },
      };

      fixtures.pageContent = `<descope-button type="button" id="interactionId">Click</descope-button>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" base-cdn-url="https://localhost" base-url="http://base.url"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('Click'), {
        timeout: WAIT_TIMEOUT,
      });
      scriptMock.onload();

      await waitFor(() =>
        expect(mockForterScript).toHaveBeenCalledWith(
          {
            siteId: 'some-site-id',
          },
          expect.objectContaining({
            baseUrl: 'http://base.url',
          }),
          expect.any(Function),
          expect.any(Object),
        ),
      );

      const callback = (mockForterScript as jest.Mock).mock.calls[0][2];
      callback(resultValue);

      fireEvent.click(screen.getByShadowText('Click'));

      await waitFor(() => expect(startMock).toHaveBeenCalled());

      const startInput = startMock.mock.calls[0][6];
      expect(startInput).toEqual(
        expect.objectContaining({
          [`sdkScriptsResults.${scriptId}_${resultKey}`]: resultValue,
        }),
      );
    });

    it('should still submit when a client script fails to load', async () => {
      // A script that cannot load - blocked by an extension, a strict CSP, a CDN
      // outage - rejects the loading promise. The submit must carry on without it
      // rather than leaving the button stuck in its loading state.
      startMock.mockReturnValueOnce(generateSdkResponse());
      const explodingScript = jest.fn(() => {
        throw new Error('script blocked');
      });
      window.descope = { exploding: explodingScript };

      fixtures.configContent = {
        flows: {
          'sign-in': {
            startScreenId: 'screen-0',
            sdkScripts: [{ id: 'exploding', initArgs: {}, resultKey: 'x' }],
          },
        },
      };

      fixtures.pageContent = `<descope-button type="button" id="interactionId">Click</descope-button>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" base-cdn-url="https://localhost" base-url="http://base.url"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('Click'), {
        timeout: WAIT_TIMEOUT,
      });

      await waitFor(() => expect(explodingScript).toHaveBeenCalled());

      fireEvent.click(screen.getByShadowText('Click'));

      // The proof: the flow request goes out anyway. Before the guard in
      // loadSdkScripts this rejection propagated through next() and startMock
      // was never reached.
      await waitFor(() => expect(startMock).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });

      const startInput = startMock.mock.calls[0][6];
      expect(
        Object.keys(startInput).some((k) => k.startsWith('sdkScriptsResults.')),
      ).toBe(false);
    });

    it('resolves instead of rejecting when a client script fails to load', async () => {
      // The guard sits inside loadSdkScripts, not at the await site, because one
      // caller never awaits the promise at all. A rejection there is an
      // unhandled rejection, which some hosts treat as a fatal error.
      startMock.mockReturnValueOnce(generateSdkResponse());
      window.descope = {
        exploding2: jest.fn(() => {
          throw new Error('script blocked');
        }),
      };

      fixtures.configContent = {
        flows: {
          'sign-in': { startScreenId: 'screen-0' },
        },
      };

      fixtures.pageContent = `<descope-button type="button" id="interactionId">Click</descope-button>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" base-cdn-url="https://localhost" base-url="http://base.url"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('Click'), {
        timeout: WAIT_TIMEOUT,
      });

      const wc = document.getElementsByTagName('descope-wc')[0] as any;

      await expect(
        wc.loadSdkScripts([{ id: 'exploding2', initArgs: {}, resultKey: 'x' }]),
      ).resolves.toBeDefined();
    });

    it('keeps waiting for a healthy script when another one fails', async () => {
      // Promise.all rejects on the first failure. Without a catch per script the
      // whole batch would settle on the blocked one while the healthy script was
      // still loading, so it would never be refreshed and its result would miss
      // the first submit.
      startMock.mockReturnValueOnce(generateSdkResponse());
      let readyHealthy: () => void;
      const healthyScript = jest.fn(
        (_initArgs: any, _ctx: any, onTokenReady: (t: string) => void) => {
          // no `present`, and the callback is held back, so this script stays
          // pending until we release it
          readyHealthy = () => onTokenReady('token');
          return {
            id: 'healthy',
            start: jest.fn(),
            stop: jest.fn(),
            refresh: jest.fn(),
          };
        },
      );
      window.descope = {
        exploding3: jest.fn(() => {
          throw new Error('script blocked');
        }),
        healthy: healthyScript,
      };

      fixtures.configContent = {
        flows: {
          'sign-in': { startScreenId: 'screen-0' },
        },
      };

      fixtures.pageContent = `<descope-button type="button" id="interactionId">Click</descope-button>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" base-cdn-url="https://localhost" base-url="http://base.url"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('Click'), {
        timeout: WAIT_TIMEOUT,
      });

      const wc = document.getElementsByTagName('descope-wc')[0] as any;

      let settled = false;
      const loading = wc
        .loadSdkScripts([
          { id: 'exploding3', initArgs: {}, resultKey: 'x' },
          { id: 'healthy', initArgs: {}, resultKey: 'y' },
        ])
        .then(() => {
          settled = true;
        });

      expect(healthyScript).toHaveBeenCalled();
      // this suite runs on fake timers, so let the rejection travel through the
      // microtask queue rather than waiting on a real timer
      for (let i = 0; i < 10; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
      }

      // the blocked script has already thrown by now
      expect(settled).toBe(false);

      readyHealthy!();
      await loading;
      expect(settled).toBe(true);
    });

    it('builds a script once when it is requested again while still downloading', async () => {
      // The flow config and the first screen both list clientSignals, and the
      // second request arrives before flow-scripts finished downloading
      jest
        .spyOn(document, 'createElement')
        .mockImplementation((el) => orginalCreateElement.apply(document, [el]));
      const moduleFn = jest.fn(() => ({
        id: 'clientSignals',
        start: jest.fn(),
        stop: jest.fn(() => false),
        refresh: jest.fn(),
      }));
      window.descope = {};
      const clientSignals = {
        id: 'clientSignals',
        initArgs: {},
        resultKey: 'signals',
      };
      fixtures.configContent = {
        ...fixtures.configContent,
        flows: { 'sign-in': { clientScripts: [clientSignals] } },
      };
      startMock.mockReturnValueOnce(
        generateSdkResponse({
          screenState: { clientScripts: [clientSignals] },
        }),
      );
      fixtures.pageContent = '<span>hey</span>';

      document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;
      await waitFor(() => screen.findByShadowText('hey'), {
        timeout: WAIT_TIMEOUT,
      });

      const flowScriptsTags = document.querySelectorAll(
        'script[id^="npmlib-descope_flow-scripts"]',
      );
      window.descope.clientSignals = moduleFn;
      flowScriptsTags.forEach((tag) => tag.dispatchEvent(new Event('load')));

      await waitFor(() => expect(moduleFn).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      const wc = document.querySelector('descope-wc');
      await waitFor(() =>
        expect(
          wc.shadowRoot.querySelectorAll('div[data-script-id="clientSignals"]'),
        ).toHaveLength(1),
      );
      expect(moduleFn).toHaveBeenCalledTimes(1);
    });

    it('should skip npm lib injection when script is already available in globalThis.descope', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      const mockForterScript = jest.fn(() => ({
        id: 'forter',
        start: jest.fn(),
        stop: jest.fn(),
        refresh: jest.fn(),
        present: jest.fn(),
      }));
      window.descope = { forter: mockForterScript };

      fixtures.configContent = {
        flows: {
          'sign-in': {
            startScreenId: 'screen-0',
            sdkScripts: [
              {
                id: 'forter',
                initArgs: { siteId: 'some-site-id' },
                resultKey: 'some-result-key',
              },
            ],
          },
        },
      };

      fixtures.pageContent = `<descope-button type="button" id="interactionId">Click</descope-button>`;

      // Spy on appendChild to verify no script injection
      const appendChildSpy = jest.spyOn(document.body, 'appendChild');

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      // module is called directly from globalThis.descope without needing scriptMock.onload()
      await waitFor(() => expect(mockForterScript).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });

      // no script element should have been injected into document.body
      const appendChildCalls = appendChildSpy.mock.calls;
      const scriptWasInjected = appendChildCalls.some(
        ([el]: [HTMLElement]) => el?.localName === 'script',
      );
      expect(scriptWasInjected).toBe(false);

      appendChildSpy.mockRestore();
    });

    describe('sdk script stop behavior', () => {
      let mockStopFn: jest.Mock;
      let mockForterScript: jest.Mock;

      beforeEach(() => {
        startMock.mockReturnValueOnce(generateSdkResponse());
        nextMock.mockReturnValue(generateSdkResponse());

        mockStopFn = jest.fn();
        mockForterScript = jest.fn(() => ({
          id: 'forter',
          start: jest.fn(),
          stop: mockStopFn,
          refresh: jest.fn(),
          present: jest.fn(),
        }));
        window.descope = { forter: mockForterScript };

        fixtures.configContent = {
          flows: {
            'sign-in': {
              startScreenId: 'screen-0',
              sdkScripts: [
                {
                  id: 'forter',
                  initArgs: { siteId: 'some-site-id' },
                  resultKey: 'some-result-key',
                },
              ],
            },
          },
        };

        fixtures.pageContent = `<descope-button type="button" id="submitterId">Click</descope-button>`;
      });

      // adds a loaded script module next to forter, the way loadSdkScripts stores it
      const addModule = (wc: Element, moduleRes: Record<string, unknown>) => {
        const el = document.createElement('div') as any;
        el.setAttribute('data-script-id', moduleRes.id);
        el.moduleRes = moduleRes;
        wc.shadowRoot.appendChild(el);
      };

      it('should remove script element from DOM and unsubscribe when stop returns truthy', async () => {
        mockStopFn.mockReturnValue(true);

        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

        await waitFor(() => screen.findByShadowText('Click'), {
          timeout: WAIT_TIMEOUT,
        });
        await waitFor(() => expect(mockForterScript).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        const wc = document.querySelector('descope-wc');
        expect(
          wc.shadowRoot.querySelector('[data-script-id="forter"]'),
        ).toBeTruthy();

        fireEvent.click(screen.getByShadowText('Click'));

        await waitFor(
          () =>
            expect(
              wc.shadowRoot.querySelector('[data-script-id="forter"]'),
            ).toBeNull(),
          { timeout: WAIT_TIMEOUT },
        );

        expect(mockStopFn).toHaveBeenCalledTimes(1);
      });

      it('should not remove script element from DOM when stop returns falsy', async () => {
        mockStopFn.mockReturnValue(false);

        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

        await waitFor(() => screen.findByShadowText('Click'), {
          timeout: WAIT_TIMEOUT,
        });
        await waitFor(() => expect(mockForterScript).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        const wc = document.querySelector('descope-wc');
        expect(
          wc.shadowRoot.querySelector('[data-script-id="forter"]'),
        ).toBeTruthy();

        fireEvent.click(screen.getByShadowText('Click'));

        await waitFor(() => expect(mockStopFn).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        expect(
          wc.shadowRoot.querySelector('[data-script-id="forter"]'),
        ).toBeTruthy();
      });

      it('should not call stop on a module without onDisconnect when the element is removed from the DOM', async () => {
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

        await waitFor(() => screen.findByShadowText('Click'), {
          timeout: WAIT_TIMEOUT,
        });
        await waitFor(() => expect(mockForterScript).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        document.querySelector('descope-wc').remove();

        expect(mockStopFn).not.toHaveBeenCalled();
      });

      it('should call onDisconnect on a module that has it when the element is removed from the DOM', async () => {
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

        await waitFor(() => screen.findByShadowText('Click'), {
          timeout: WAIT_TIMEOUT,
        });
        await waitFor(() => expect(mockForterScript).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        const wc = document.querySelector('descope-wc');
        const onDisconnect = jest.fn();
        const stop = jest.fn();
        addModule(wc, { id: 'second', stop, onDisconnect });

        expect(onDisconnect).not.toHaveBeenCalled();

        wc.remove();

        expect(onDisconnect).toHaveBeenCalledTimes(1);
        expect(stop).not.toHaveBeenCalled();
        expect(mockStopFn).not.toHaveBeenCalled();
      });

      it('should not call onDisconnect on submit', async () => {
        mockStopFn.mockReturnValue(false);

        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

        await waitFor(() => screen.findByShadowText('Click'), {
          timeout: WAIT_TIMEOUT,
        });
        await waitFor(() => expect(mockForterScript).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        const wc = document.querySelector('descope-wc');
        const onDisconnect = jest.fn();
        addModule(wc, { id: 'second', onDisconnect });

        fireEvent.click(screen.getByShadowText('Click'));

        await waitFor(() => expect(mockStopFn).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        expect(onDisconnect).not.toHaveBeenCalled();
      });

      it('should call onDisconnect on the other modules when one onDisconnect throws', async () => {
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

        await waitFor(() => screen.findByShadowText('Click'), {
          timeout: WAIT_TIMEOUT,
        });
        await waitFor(() => expect(mockForterScript).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        const wc = document.querySelector('descope-wc');
        const first = jest.fn(() => {
          throw new Error('onDisconnect failed');
        });
        const second = jest.fn();
        addModule(wc, { id: 'first', onDisconnect: first });
        addModule(wc, { id: 'second', onDisconnect: second });

        expect(() => wc.remove()).not.toThrow();

        expect(first).toHaveBeenCalledTimes(1);
        expect(second).toHaveBeenCalledTimes(1);
      });
    });
  });
});
