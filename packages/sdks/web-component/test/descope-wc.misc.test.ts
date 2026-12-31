/* eslint-disable import/order */
// @ts-nocheck

import {
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  nextMock,
  fixtures,
  WAIT_TIMEOUT,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { waitFor, fireEvent } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';

import '../src/lib/descope-wc';

import { generateSdkResponse } from './testUtils';

describe('web-component', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  it(
    'There are no multiple calls to submit',
    async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="email" name="email"></input><span>It works!</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });

      fireEvent.click(screen.getByShadowText('click'));
      fireEvent.keyDown(screen.getByShadowText('click'), {
        key: 'Enter',
        code: 'Enter',
        charCode: 13,
      });

      await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1));
    },
    WAIT_TIMEOUT,
  );

  it(
    'should submit when a named element has no checkValidity',
    async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

      // e.g. the reCAPTCHA disclosure text, which carries name="recaptcha"
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><descope-enriched-text name="recaptcha">protected</descope-enriched-text><span>It works!</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });

      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
    },
    WAIT_TIMEOUT,
  );

  it('should call report validity on blur when validate-on-blur is set to true', async () => {
    startMock.mockReturnValue(generateSdkResponse());

    fixtures.pageContent =
      '<input name="email" id="email" placeholder="email"></input>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc project-id="1" flow-id="otpSignInEmail" validate-on-blur="true"></descope-wc>`;

    const emailInput = await waitFor(
      () => screen.getByShadowPlaceholderText('email'),
      {
        timeout: WAIT_TIMEOUT,
      },
    );

    (<HTMLInputElement>emailInput).reportValidity = jest.fn();

    await waitFor(() => {
      fireEvent.blur(emailInput);

      expect(
        (<HTMLInputElement>emailInput).reportValidity,
      ).toHaveBeenCalledTimes(1);
    });
  });

  // A same-screen render keeps the inputs, so each render removes the blur
  // listeners of the one before. Two renders can start before the first one's
  // post-render timeout runs, and that timeout must still use its own render's
  // signal, or its listener is never removed
  it('should report validity once on blur after same-screen renders that overlap', async () => {
    startMock.mockReturnValue(generateSdkResponse());

    fixtures.pageContent =
      '<input name="email" id="email" placeholder="email"></input>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc project-id="1" flow-id="otpSignInEmail" validate-on-blur="true"></descope-wc>`;

    const emailInput = (await waitFor(
      () => screen.getByShadowPlaceholderText('email'),
      { timeout: WAIT_TIMEOUT },
    )) as HTMLInputElement;
    jest.runOnlyPendingTimers();

    const wc = document.querySelector('descope-wc') as any;
    const renderSameScreen = (value: string) =>
      wc.stepState.update((state) => ({
        ...state,
        screenState: {
          ...state.screenState,
          errorText: 'Wrong',
          form: { ...state.screenState?.form, other: value },
        },
      }));

    const flushPromises = async () => {
      for (let i = 0; i < 50; i += 1) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.resolve();
      }
    };
    const posts = jest.spyOn(wc, 'initRealtimeConditions');

    // the state notifies in a timeout, so run it to start both renders, then let
    // both mount before either post-render timeout runs
    renderSameScreen('1');
    renderSameScreen('2');
    jest.runOnlyPendingTimers();
    await flushPromises();
    // both mounted, neither post-render timeout has run yet
    expect(posts).not.toHaveBeenCalled();
    jest.runOnlyPendingTimers();
    expect(posts).toHaveBeenCalledTimes(2);

    expect(screen.getByShadowPlaceholderText('email')).toBe(emailInput);
    emailInput.reportValidity = jest.fn();
    emailInput.value = 'not empty';
    fireEvent.blur(emailInput);

    expect(emailInput.reportValidity).toHaveBeenCalledTimes(1);
  });

  it('should auto submit a passcode kept by a same-screen render with that render', async () => {
    startMock.mockReturnValue(generateSdkResponse());
    globalThis.DescopeUI = { 'descope-passcode': jest.fn() };
    fixtures.pageContent =
      '<descope-passcode data-auto-submit="true" data-testid="otp-code"></descope-passcode><span>It works!</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });
    const code = screen.getByShadowTestId('otp-code') as HTMLInputElement;
    code.checkValidity = jest.fn(() => true);
    jest.runOnlyPendingTimers();

    const wc = document.querySelector('descope-wc') as any;
    const rendered = jest.spyOn(wc, 'initRealtimeConditions');
    // the same screen from another step, with its own next
    const next = jest.fn(async () => ({ ok: true }));
    wc.stepState.update((state) => ({
      ...state,
      next,
      screenState: {
        ...state.screenState,
        errorText: 'Wrong',
        form: { other: 'x' },
      },
    }));
    await waitFor(
      () => {
        jest.advanceTimersByTime(0);
        expect(rendered).toHaveBeenCalled();
      },
      { timeout: WAIT_TIMEOUT },
    );
    expect(screen.getByShadowTestId('otp-code')).toBe(code);

    fireEvent.input(code);

    // only the listener of the render that kept it, with that render's next
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(nextMock).not.toHaveBeenCalled();
  });

  it('should dismiss the screen error once on input after a same-screen render', async () => {
    startMock.mockReturnValue(generateSdkResponse());
    fixtures.pageContent =
      '<input name="email" id="email" placeholder="email"></input>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc project-id="1" flow-id="otpSignInEmail" dismiss-screen-error-on-input="true"></descope-wc>`;

    const emailInput = (await waitFor(
      () => screen.getByShadowPlaceholderText('email'),
      { timeout: WAIT_TIMEOUT },
    )) as HTMLInputElement;
    jest.runOnlyPendingTimers();

    const wc = document.querySelector('descope-wc') as any;
    const rendered = jest.spyOn(wc, 'initRealtimeConditions');
    wc.stepState.update((state) => ({
      ...state,
      screenState: {
        ...state.screenState,
        errorText: 'Wrong',
        form: { other: 'x' },
      },
    }));
    await waitFor(
      () => {
        jest.advanceTimersByTime(0);
        expect(rendered).toHaveBeenCalled();
      },
      { timeout: WAIT_TIMEOUT },
    );
    expect(screen.getByShadowPlaceholderText('email')).toBe(emailInput);

    const update = jest.spyOn(wc.stepState, 'update');
    fireEvent.input(emailInput);
    expect(update).toHaveBeenCalledTimes(1);
  });

  // Regression for descope/etc#19151. Hiding a focused field is itself what
  // fires blur, so without a guard the user gets a validation error on a
  // field that is no longer on screen.
  //
  // The visible field is a control, not decoration: it proves the blur
  // listener is actually attached at the moment we assert. Without it the
  // test passes whether or not the fix is present, because a blur fired
  // before the listener attaches does nothing.
  it('should not report validity on blur for a field inside a hidden container', async () => {
    startMock.mockReturnValue(
      generateSdkResponse({
        screenState: {
          componentsState: {
            'zip-box': 'hide',
          },
        },
      }),
    );

    fixtures.pageContent =
      '<div id="zip-box"><input name="zip" id="zip" placeholder="zip" required /></div>' +
      '<input name="city" id="city" placeholder="city" required />';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc project-id="1" flow-id="otpSignInEmail" validate-on-blur="true"></descope-wc>`;

    const zipInput = await waitFor(
      () => screen.getByShadowPlaceholderText('zip'),
      {
        timeout: WAIT_TIMEOUT,
      },
    );
    const cityInput = screen.getByShadowPlaceholderText('city');

    const descopeWc = document.querySelector('descope-wc');
    expect(descopeWc.shadowRoot.querySelector('#zip-box')).toHaveClass(
      'hidden',
    );

    // The handler only reaches reportValidity when the field has a value or is
    // already flagged invalid, so give both a value.
    (<HTMLInputElement>zipInput).value = '90210';
    (<HTMLInputElement>cityInput).value = 'Tel Aviv';
    (<HTMLInputElement>zipInput).reportValidity = jest.fn();
    (<HTMLInputElement>cityInput).reportValidity = jest.fn();

    // Retry until the listener is attached, proven by the visible field.
    await waitFor(() => {
      fireEvent.blur(cityInput);
      expect((<HTMLInputElement>cityInput).reportValidity).toHaveBeenCalled();
    });

    fireEvent.blur(zipInput);
    expect((<HTMLInputElement>zipInput).reportValidity).not.toHaveBeenCalled();
  });

  it('should not call report validity on blur by default', async () => {
    startMock.mockReturnValue(generateSdkResponse());

    fixtures.pageContent =
      '<input name="email" id="email" placeholder="email"></input>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    const emailInput = await waitFor(
      () => screen.getByShadowPlaceholderText('email'),
      {
        timeout: WAIT_TIMEOUT,
      },
    );

    (<HTMLInputElement>emailInput).reportValidity = jest.fn();

    fireEvent.blur(emailInput);

    await waitFor(() =>
      expect(
        (<HTMLInputElement>emailInput).reportValidity,
      ).not.toHaveBeenCalled(),
    );
  });

  it('Multiple buttons with auto-submit true, correct button is being called upon enter', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

    fixtures.pageContent =
      '<descope-button id="submitterId" auto-submit="true" data-type="button">click</descope-button><descope-button id="submitterId2" data-type="button">click2</descope-button><input id="email" name="email"></input><span>It works!</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });

    const rootEle = document
      .getElementsByTagName('descope-wc')[0]
      .shadowRoot.querySelector('#root');

    fireEvent.keyDown(rootEle, { key: 'Enter', code: 13, charCode: 13 });

    await waitFor(() =>
      expect(nextMock).toHaveBeenCalledWith(
        '0',
        '0',
        'submitterId',
        1,
        '1.2.3',
        {
          email: '',
          origin: 'http://localhost',
          passkeyDomain: '',
        },
        false,
      ),
    );
  });

  describe('componentsConfig', () => {
    it('should parse componentsConfig values to screen components', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      nextMock.mockReturnValue(
        generateSdkResponse({
          screenState: {
            componentsConfig: { customComponent: { value: 'val1' } },
          },
        }),
      );

      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input class="descope-input" name="customComponent">`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(() => screen.getByShadowDisplayValue('val1'), {
        timeout: WAIT_TIMEOUT,
      });
    });

    it('should parse componentsAttrs values to screen components after next', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      nextMock.mockReturnValue(
        generateSdkResponse({
          screenState: {
            componentsConfig: {
              componentsDynamicAttrs: {
                "[data-connector-id='id123']": {
                  attributes: {
                    'test-attr': 'test-value',
                    'test-attr2': 2,
                  },
                },
                "[id='id456']": {
                  attributes: {
                    'test-attr': 'test-value3',
                  },
                },
              },
            },
          },
        }),
      );

      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input data-connector-id="id123" class="descope-input" placeholder="input1"></input><input id="id456" class="descope-input" placeholder="input2"></input>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(
        () =>
          expect(screen.getByShadowPlaceholderText('input1')).toHaveAttribute(
            'test-attr',
            'test-value',
          ),
        { timeout: WAIT_TIMEOUT },
      );
      expect(screen.getByShadowPlaceholderText('input1')).toHaveAttribute(
        'test-attr2',
        '2',
      );
      expect(screen.getByShadowPlaceholderText('input2')).toHaveAttribute(
        'test-attr',
        'test-value3',
      );
      expect(screen.getByShadowPlaceholderText('input2')).not.toHaveAttribute(
        'test-attr2',
      );
    });

    it('should parse componentsAttrs values to screen components after start', async () => {
      startMock.mockReturnValueOnce(
        generateSdkResponse({
          screenState: {
            componentsConfig: {
              componentsDynamicAttrs: {
                "[placeholder='input1']": {
                  attributes: {
                    'test-attr': 'test-value',
                  },
                },
              },
            },
          },
        }),
      );

      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input class="descope-input" placeholder="input1"></input>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      await waitFor(
        () =>
          expect(screen.getByShadowPlaceholderText('input1')).toHaveAttribute(
            'test-attr',
            'test-value',
          ),
        { timeout: WAIT_TIMEOUT },
      );
    });

    it('should parse componentsAttrs values to screen components from config', async () => {
      fixtures.configContent = {
        ...fixtures.configContent,
        flows: {
          'sign-in': {
            startScreenId: 'screen-0',
            componentsConfig: {
              componentsDynamicAttrs: {
                "[id='id123']": {
                  attributes: {
                    'test-attr': 'test-value',
                  },
                },
              },
            },
          },
        },
      };
      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input id="id123" class="descope-input" placeholder="input1"></input>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      await waitFor(
        () =>
          expect(screen.getByShadowPlaceholderText('input1')).toHaveAttribute(
            'test-attr',
            'test-value',
          ),
        { timeout: WAIT_TIMEOUT },
      );

      expect(startMock).not.toHaveBeenCalled();
      expect(nextMock).not.toHaveBeenCalled();
    });

    it('should parse componentsAttrs values to screen components from config with condition', async () => {
      fixtures.configContent = {
        ...fixtures.configContent,
        flows: {
          'sign-in': {
            conditions: [
              {
                key: 'idpInitiated',
                met: {
                  interactionId: 'vhz8zebfaw',
                  screenId: 'met',
                },
                operator: 'is-true',
                predicate: '',
              },
              {
                key: 'ELSE',
                met: {
                  componentsConfig: {
                    componentsDynamicAttrs: {
                      "[id='id123']": {
                        attributes: {
                          'test-attr': 'test-value',
                        },
                      },
                    },
                  },
                  interactionId: 'ELSE',
                  screenId: 'unmet',
                },
                unmet: {},
              },
            ],
          },
        },
      };

      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input id="id123" class="descope-input" placeholder="input1"></input>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      await waitFor(
        () =>
          expect(screen.getByShadowPlaceholderText('input1')).toHaveAttribute(
            'test-attr',
            'test-value',
          ),
        { timeout: WAIT_TIMEOUT },
      );

      expect(startMock).not.toHaveBeenCalled();
    });
  });

  describe('cssVars', () => {
    it('should set css vars on root element', async () => {
      const spyGet = jest.spyOn(customElements, 'get');
      spyGet.mockReturnValue({ cssVarList: { varName: '--var-name' } } as any);

      startMock.mockReturnValueOnce(
        generateSdkResponse({
          screenState: {
            cssVars: { 'descope-button': { varName: 'value' } },
          },
        }),
      );

      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input class="descope-input" name="customComponent">`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      const shadowEle =
        document.getElementsByTagName('descope-wc')[0].shadowRoot;
      const rootEle = shadowEle.querySelector('#content-root');

      await waitFor(
        () =>
          expect(rootEle).toHaveStyle({
            '--var-name': 'value',
          }),
        { timeout: 20000 },
      );
    });
  });

  describe('Input Flows', () => {
    it('should pre-populate input with flat structure config structure', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());

      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input class="descope-input" name="kuku"/>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc form='{"kuku":"123"}' flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      await waitFor(() => screen.getByShadowDisplayValue('123'), {
        timeout: WAIT_TIMEOUT,
      });
    });

    it('should pre-populate input with nested config structure', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());

      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input class="descope-input" name="kuku"/>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc form='{"kuku":{"value":"456"}}' flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      await waitFor(() => screen.getByShadowDisplayValue('456'), {
        timeout: WAIT_TIMEOUT,
      });
    });

    it('should disable pre-populated input', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());

      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input class="descope-input" name="kuku"/>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc form='{"kuku":{"value":"123", "disabled":"true"}}' flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      await waitFor(
        () =>
          expect(screen.getByShadowDisplayValue('123')).toHaveAttribute(
            'disabled',
            'true',
          ),
        {
          timeout: WAIT_TIMEOUT,
        },
      );
    });

    it('should pre-populate and disable input with combined nested/flat config structure', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());

      fixtures.pageContent = `<descope-button>click</descope-button><div>Loaded</div><input class="descope-input" name="kuku"/><input class="descope-input" name="email"/>`;

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc form='{"kuku":{"value":"456", "disabled":"true"}, "email": "my@email.com"}' flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Loaded'), {
        timeout: WAIT_TIMEOUT,
      });

      await waitFor(() => screen.getByShadowDisplayValue('456'), {
        timeout: WAIT_TIMEOUT,
      });

      await waitFor(
        () =>
          expect(screen.getByShadowDisplayValue('456')).toHaveAttribute(
            'disabled',
            'true',
          ),
        {
          timeout: WAIT_TIMEOUT,
        },
      );
    });
  });

  it('should update page href attribute according to screen state', async () => {
    startMock.mockReturnValue(
      generateSdkResponse({ screenState: { user: { name: 'john' } } }),
    );

    fixtures.pageContent = `<div>Loaded123</div><descope-link class="descope-link" href="{{user.name}}">ho!</descope-link>`;

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('Loaded123'), {
      timeout: WAIT_TIMEOUT,
    });
    await waitFor(() =>
      expect(screen.getByShadowText('ho!')).toHaveAttribute('href', 'john'),
    );
  });

  it('When WC loads it injects the correct content', async () => {
    startMock.mockReturnValue(generateSdkResponse());

    fixtures.pageContent = '<input id="email"></input><span>It works!</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });
  });

  it('should update the page when props are changed', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    startMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

    fixtures.pageContent = '<input id="email"></input><span>It works!</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });

    fixtures.pageContent = '<input id="email"></input><span>It updated!</span>';

    const wcEle = document.getElementsByTagName('descope-wc')[0];

    wcEle.setAttribute('project-id', '2');

    await waitFor(() => screen.findByShadowText('It updated!'), {
      timeout: WAIT_TIMEOUT,
    });
  });
});
