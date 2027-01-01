/* eslint-disable import/order */
// @ts-nocheck

import {
  sdk,
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  nextMock,
  fixtures,
  generateSdkResponse,
  WAIT_TIMEOUT,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { fireEvent, waitFor } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';

import '../src/lib/descope-wc';
// eslint-disable-next-line import/no-namespace
import * as helpers from '../src/lib/helpers/helpers';

import {
  LIVE_CONDITION_DEBOUNCE_MS,
  LIVE_CONDITION_SUBMIT_WAIT_MS,
  REALTIME_CONDITION_DEBOUNCE_MS,
} from '../src/lib/helpers/realtime-conditions/config';

describe('web-component real-time conditions integration', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  it('toggles a component class as the user types in a referenced input', async () => {
    // A condition that hides _chk while form.phone is empty.
    startMock.mockReturnValue(
      generateSdkResponse({
        screenState: {
          form: { phone: '' },
          componentsState: { _chk: 'hide' },
          realtimeComponentsConditions: [
            {
              id: 'cc1',
              componentIds: ['_chk'],
              action: 'hide',
              rules: [
                {
                  atomicConditions: [
                    {
                      operator: 'empty',
                      target: { kind: 'form', form: 'form.phone' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );

    fixtures.pageContent = `
      <input name="phone" id="phone" />
      <span id="_chk">Checkbox</span>
    `;

    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    // Wait for the page to render. The mounted component is the <span id="_chk">.
    const chk = await waitFor(() => screen.getByShadowText('Checkbox'), {
      timeout: WAIT_TIMEOUT,
    });
    expect(chk).toBeTruthy();

    // Baseline: server-applied componentsState says hide → class should be set.
    expect(chk).toHaveClass('hidden');

    const phone = chk
      .getRootNode()
      .querySelector('input[name="phone"]') as HTMLInputElement;
    expect(phone).toBeTruthy();

    // User types into phone → condition stops firing → _chk becomes visible.
    // Advance timers once to let DescopeWc's post-render setTimeout — which
    // wraps initRealtimeConditions so it runs AFTER updateScreenFromScreenState
    // populates carried .value/.checked properties — finish. Without this,
    // the realtime listener isn't attached yet when we dispatch input below.
    jest.advanceTimersByTime(0);
    phone.value = '+1';
    phone.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);

    expect(chk).not.toHaveClass('hidden');

    // User clears the field → condition fires again → re-hide.
    phone.value = '';
    phone.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);

    expect(chk).toHaveClass('hidden');
  });

  // Regression for descope/etc#19151, real-time half. The rule hides a
  // CONTAINER, so the required input inside it never gets the class itself.
  // Before the fix the submit was silently blocked with nothing shown.
  it('does not validate a required input inside a container hidden by a rule', async () => {
    startMock.mockReturnValue(
      generateSdkResponse({
        screenState: {
          form: { phone: '+1' },
          componentsState: {},
          realtimeComponentsConditions: [
            {
              id: 'cc1',
              componentIds: ['zip-box'],
              action: 'hide',
              rules: [
                {
                  atomicConditions: [
                    {
                      operator: 'empty',
                      target: { kind: 'form', form: 'form.phone' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );

    fixtures.pageContent = `
      <input name="phone" id="phone" />
      <div id="zip-box"><input name="zip" id="zip" required /></div>
      <descope-button id="submit-button">Submit</descope-button>
    `;

    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('Submit'), {
      timeout: WAIT_TIMEOUT,
    });
    jest.advanceTimersByTime(0);

    const wc = document.querySelector('descope-wc') as any;
    const zipBox = wc.shadowRoot.querySelector('[id="zip-box"]');
    const zipInput = wc.shadowRoot.querySelector('[id="zip"]');
    const phone = wc.shadowRoot.querySelector(
      '[id="phone"]',
    ) as HTMLInputElement;

    // phone starts filled, so the rule does not fire and the container is open.
    expect(zipBox).not.toHaveClass('hidden');

    // Clearing it makes the rule fire. Going through a real value change is
    // the point: this covers the real-time path, not just the state the
    // server painted on first render.
    phone.value = '';
    phone.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);

    expect(zipBox).toHaveClass('hidden');
    expect(zipInput).not.toHaveClass('hidden');

    zipInput.checkValidity = jest.fn().mockReturnValue(false);
    zipInput.reportValidity = jest.fn();

    wc.shadowRoot.querySelector('[id="submit-button"]').click();

    await waitFor(() => expect(nextMock).toHaveBeenCalled(), {
      timeout: WAIT_TIMEOUT,
    });
    expect(zipInput.checkValidity).not.toHaveBeenCalled();
    expect(zipInput.reportValidity).not.toHaveBeenCalled();
  });

  it('re-evaluates on a `change` event, not just `input`', async () => {
    // descope-radio-group and the button selection-groups re-emit `change`
    // (not `input`) from the host on selection. This pins that `change` is a
    // valid trigger so a future trim of REALTIME_CONDITION_EVENTS can't
    // silently re-break those components.
    startMock.mockReturnValue(
      generateSdkResponse({
        screenState: {
          form: { phone: '' },
          componentsState: { _chk: 'hide' },
          realtimeComponentsConditions: [
            {
              id: 'cc1',
              componentIds: ['_chk'],
              action: 'hide',
              rules: [
                {
                  atomicConditions: [
                    {
                      operator: 'empty',
                      target: { kind: 'form', form: 'form.phone' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );

    fixtures.pageContent = `
      <input name="phone" id="phone" />
      <span id="_chk">Checkbox</span>
    `;

    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    const chk = await waitFor(() => screen.getByShadowText('Checkbox'), {
      timeout: WAIT_TIMEOUT,
    });
    expect(chk).toHaveClass('hidden');

    const phone = chk
      .getRootNode()
      .querySelector('input[name="phone"]') as HTMLInputElement;
    expect(phone).toBeTruthy();

    jest.advanceTimersByTime(0);

    // Only a `change` event — no `input`. Condition should still re-evaluate.
    phone.value = '+1';
    phone.dispatchEvent(new Event('change', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);

    expect(chk).not.toHaveClass('hidden');
  });

  it('applies the read-only action and clears it when the rule stops firing', async () => {
    // Use the boolean toggle as the trigger and the text input as the target.
    startMock.mockReturnValue(
      generateSdkResponse({
        screenState: {
          form: { agree: 'false' },
          // Server applied nothing — at start agree=false → is-true=false → rule doesn't fire.
          componentsState: {},
          realtimeComponentsConditions: [
            {
              id: 'cc-readonly',
              componentIds: ['_text'],
              action: 'read-only',
              rules: [
                {
                  atomicConditions: [
                    {
                      operator: 'is-true',
                      target: { kind: 'form', form: 'form.agree' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );

    fixtures.pageContent = `
      <input name="agree" id="agree" value="false" />
      <input name="text" id="_text" />
    `;
    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    const wc = document.querySelector('descope-wc') as HTMLElement;
    // Wait for the screen to mount.
    await waitFor(
      () => expect(wc.shadowRoot!.querySelector('[id="_text"]')).toBeTruthy(),
      { timeout: WAIT_TIMEOUT },
    );
    const target = wc.shadowRoot!.querySelector(
      '[id="_text"]',
    ) as HTMLInputElement;
    expect(target.hasAttribute('readonly')).toBe(false);

    // Flip the toggle to "true" → rule fires → read-only applied.
    const agree = wc.shadowRoot!.querySelector(
      '[name="agree"]',
    ) as HTMLInputElement;
    // Let DescopeWc's post-render setTimeout fire so initRealtimeConditions
    // attaches its listener before we dispatch (init is wrapped in setTimeout
    // so it runs after updateScreenFromScreenState populates carried values).
    jest.advanceTimersByTime(0);
    agree.value = 'true';
    agree.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);

    expect(target.getAttribute('readonly')).toBe('true');

    // Flip back → cleared.
    agree.value = 'false';
    agree.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);

    expect(target.hasAttribute('readonly')).toBe(false);
  });

  it('evaluates an atomic where the predicate side is itself a form ref', async () => {
    // form.text equal form.expected → hide _chk.
    // Both sides are live form keys; mutating either should re-fire.
    startMock.mockReturnValue(
      generateSdkResponse({
        screenState: {
          form: { text: '', expected: 'go' },
          componentsState: {}, // text="" != expected="go" → rule doesn't fire at baseline
          realtimeComponentsConditions: [
            {
              id: 'cc-pred-form',
              componentIds: ['_chk'],
              action: 'hide',
              rules: [
                {
                  atomicConditions: [
                    {
                      operator: 'equal',
                      target: { kind: 'form', form: 'form.text' },
                      predicate: { kind: 'form', form: 'form.expected' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );

    fixtures.pageContent = `
      <input name="text" id="text" value="" />
      <input name="expected" id="expected" value="go" />
      <span id="_chk">Checkbox</span>
    `;
    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    const chk = await waitFor(() => screen.getByShadowText('Checkbox'), {
      timeout: WAIT_TIMEOUT,
    });
    expect(chk).not.toHaveClass('hidden'); // text != expected at start

    const wc = document.querySelector('descope-wc') as HTMLElement;
    const text = wc.shadowRoot!.querySelector(
      '[name="text"]',
    ) as HTMLInputElement;
    const expected = wc.shadowRoot!.querySelector(
      '[name="expected"]',
    ) as HTMLInputElement;

    // Let DescopeWc's post-render setTimeout fire so initRealtimeConditions
    // attaches its listener before we dispatch.
    jest.advanceTimersByTime(0);

    // Make text match the expected → rule fires → hide.
    text.value = 'go';
    text.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);
    expect(chk).toHaveClass('hidden');

    // Change the OTHER side — the predicate-side form ref — so equality breaks.
    expected.value = 'changed';
    expected.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);
    expect(chk).not.toHaveClass('hidden');
  });

  it('cleans up runtime state across screens (multi-screen lifecycle)', async () => {
    // Screen 1: form.s1 empty → hide _btn1.
    // After interaction, screen 2 mounts with form.s2 empty → hide _btn2.
    // Verify (a) screen-2 state is fresh, (b) screen-1 listeners don't leak.
    const screen1Page = `
      <input name="s1" id="s1" value="" />
      <span id="_btn1">B1</span>
      <descope-button id="next-btn">go</descope-button>
    `;
    const screen2Page = `
      <input name="s2" id="s2" value="" />
      <span id="_btn2">B2</span>
    `;

    startMock.mockReturnValue(
      generateSdkResponse({
        screenState: {
          form: { s1: '' },
          componentsState: { _btn1: 'hide' },
          realtimeComponentsConditions: [
            {
              id: 'cc-s1',
              componentIds: ['_btn1'],
              action: 'hide',
              rules: [
                {
                  atomicConditions: [
                    {
                      operator: 'empty',
                      target: { kind: 'form', form: 'form.s1' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );
    fixtures.pageContent = screen1Page;

    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    const btn1 = await waitFor(() => screen.getByShadowText('B1'), {
      timeout: WAIT_TIMEOUT,
    });
    expect(btn1).toHaveClass('hidden');

    // Simulate transitioning to screen 2: change the fetched HTML and mock the
    // next response so the SDK renders a new screen.
    fixtures.pageContent = screen2Page;
    nextMock.mockReturnValueOnce(
      generateSdkResponse({
        screenState: {
          form: { s2: '' },
          componentsState: { _btn2: 'hide' },
          realtimeComponentsConditions: [
            {
              id: 'cc-s2',
              componentIds: ['_btn2'],
              action: 'hide',
              rules: [
                {
                  atomicConditions: [
                    {
                      operator: 'empty',
                      target: { kind: 'form', form: 'form.s2' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );

    // Drive a transition by clicking the screen-1 next button. descope-wc
    // intercepts the click and calls flow.next() — which our mock answers
    // with the screen-2 state.
    fireEvent.click(screen.getByShadowText('go'));
    await waitFor(() => screen.getByShadowText('B2'), {
      timeout: WAIT_TIMEOUT,
    });

    const wc = document.querySelector('descope-wc') as any;

    const btn2 = screen.getByShadowText('B2');
    expect(btn2).toHaveClass('hidden');

    // The old screen-1 elements should be gone from the shadow DOM.
    expect(wc.shadowRoot.querySelector('[id="_btn1"]')).toBeNull();
    expect(wc.shadowRoot.querySelector('[name="s1"]')).toBeNull();

    // Let DescopeWc's post-render setTimeout fire so initRealtimeConditions
    // attaches its listener on the new screen-2 root before we dispatch.
    jest.advanceTimersByTime(0);

    // Driving form.s2 should now work via the freshly-initialized runtime.
    const s2 = wc.shadowRoot.querySelector('[name="s2"]') as HTMLInputElement;
    s2.value = 'x';
    s2.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);
    expect(btn2).not.toHaveClass('hidden');
  });

  it('no-ops when the server response omits realtimeComponentsConditions (old backend)', async () => {
    startMock.mockReturnValue(
      generateSdkResponse({
        screenState: {
          form: { phone: '' },
          componentsState: { _chk: 'hide' },
          // intentionally absent: realtimeComponentsConditions
        },
      }),
    );

    fixtures.pageContent = `
      <input name="phone" id="phone" />
      <span id="_chk">Checkbox</span>
    `;

    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    const chk = await waitFor(() => screen.getByShadowText('Checkbox'), {
      timeout: WAIT_TIMEOUT,
    });

    // Server applied hide via componentsState.
    expect(chk).toHaveClass('hidden');

    const phone = chk
      .getRootNode()
      .querySelector('input[name="phone"]') as HTMLInputElement;
    phone.value = '+1';
    phone.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);

    // Nothing real-time — class should remain.
    expect(chk).toHaveClass('hidden');
  });

  // Regression for descope/etc#18730 and #18750: a server error brings the user
  // back to the SAME screen. The screen re-renders, the server's componentsState
  // already carries the right verdict, and the realtime layer must leave it
  // alone instead of stripping it off the freshly mounted elements.
  //
  // Covers all three actions, because they share one applier and the bug hit
  // all of them equally.
  it('keeps hide / disable / read-only when an error returns to the same screen', async () => {
    const page = `
      <input name="customerClass" value="Residential" />
      <span id="_zip">ZIP</span>
      <span id="_pin">PIN</span>
      <span id="_note">NOTE</span>
      <descope-button id="next-btn">go</descope-button>
    `;

    const conditionFor = (
      componentId: string,
      action: 'hide' | 'disable' | 'read-only',
    ) => ({
      id: `cc-${componentId}`,
      componentIds: [componentId],
      action,
      rules: [
        {
          atomicConditions: [
            {
              operator: 'equal',
              target: { kind: 'form', form: 'form.customerClass' },
              predicate: { kind: 'value', value: 'Residential' },
            },
          ],
        },
      ],
    });

    const conditions = [
      conditionFor('_zip', 'hide'),
      conditionFor('_pin', 'disable'),
      conditionFor('_note', 'read-only'),
    ];

    fixtures.pageContent = page;

    // First render: the server has no form value yet, so it paints nothing and
    // the client applies all three actions itself.
    startMock.mockReturnValue(
      generateSdkResponse({
        screenId: '0',
        screenState: {
          form: { customerClass: 'Residential' },
          componentsState: {},
          realtimeComponentsConditions: conditions,
        },
      }),
    );

    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

    const zip = await waitFor(() => screen.getByShadowText('ZIP'), {
      timeout: WAIT_TIMEOUT,
    });
    jest.advanceTimersByTime(0);

    const wc = document.querySelector('descope-wc') as any;
    const pin = wc.shadowRoot.querySelector('[id="_pin"]') as HTMLElement;
    const note = wc.shadowRoot.querySelector('[id="_note"]') as HTMLElement;

    expect(zip).toHaveClass('hidden');
    expect(pin).toHaveAttribute('disabled', 'true');
    expect(note).toHaveAttribute('readonly', 'true');

    // Submit fails. Same screen comes back with an error, and this time the
    // server HAS the form value, so componentsState already carries the verdict.
    //
    // stepId is deliberately left at its default. A changed stepId makes
    // `getAnimationDirection` return a direction, and the page-switch transition
    // then waits for a `transitionend` that jsdom never fires. The realtime
    // teardown and init run in the same order either way, the transition only
    // delays `injectNextPage`.
    nextMock.mockReturnValueOnce(
      generateSdkResponse({
        screenId: '0',
        screenState: {
          errorText: 'Something went wrong',
          form: { customerClass: 'Residential' },
          componentsState: {
            _zip: 'hide',
            _pin: 'disable',
            _note: 'read-only',
          },
          realtimeComponentsConditions: conditions,
        },
      }),
    );

    fireEvent.click(screen.getByShadowText('go'));
    // Wait for the re-render, then let the post-render setTimeout run so
    // initRealtimeConditions (and its teardown) have both happened.
    await waitFor(
      () => expect(wc.shadowRoot.querySelector('[id="_zip"]')).not.toBe(zip),
      { timeout: WAIT_TIMEOUT },
    );
    jest.advanceTimersByTime(0);

    const zip2 = wc.shadowRoot.querySelector('[id="_zip"]') as HTMLElement;
    const pin2 = wc.shadowRoot.querySelector('[id="_pin"]') as HTMLElement;
    const note2 = wc.shadowRoot.querySelector('[id="_note"]') as HTMLElement;

    // The whole bug: these were visible / enabled / editable before the fix.
    expect(zip2).toHaveClass('hidden');
    expect(pin2).toHaveAttribute('disabled', 'true');
    expect(note2).toHaveAttribute('readonly', 'true');
  });

  // The same screen comes back after a failed submit. Errors alone do not
  // re-render the screen, so the listeners from the first render must still
  // work, and live calls must resume once the request is no longer loading.
  it.each([
    [
      'returns the same screen with an error',
      (screenState: object) => {
        nextMock.mockReturnValueOnce(
          generateSdkResponse({
            screenId: '0',
            screenState: { ...screenState, errorText: 'Something went wrong' },
          }),
        );
        return nextMock;
      },
    ],
    [
      'throws before the request',
      (_: object, wc: any) => {
        // Stands in for any throw inside the submit, such as a client script
        // or handling the response.
        const thrown = jest.fn().mockRejectedValue(new Error('boom'));
        // eslint-disable-next-line no-param-reassign
        wc.emailVerificationToken = thrown;
        return thrown;
      },
    ],
  ])(
    'keeps live conditions working after a failed submit that %s',
    async (_, failSubmit) => {
      // A thrown submit is rethrown from the click handler and nothing catches
      // it, which would crash the test run. Catch it where the handler is built.
      const realDebounce = helpers.leadingDebounce;
      const debounceSpy = jest
        .spyOn(helpers, 'leadingDebounce')
        .mockImplementation((fn, wait) =>
          realDebounce(
            function caught(...args) {
              const res = fn.apply(this, args) as unknown as
                | Promise<void>
                | undefined;
              res?.catch?.(() => {});
            } as typeof fn,
            wait,
          ),
        );
      const liveRule = {
        id: 'cc-live',
        componentIds: ['_note'],
        action: 'hide',
        rules: [
          {
            atomicConditions: [
              {
                operator: 'is-true',
                target: { kind: 'form', form: 'liveConditions.0' },
              },
            ],
          },
        ],
      };
      const screenState = {
        form: { email: 'a@b.com' },
        componentsState: {},
        liveConditions: {
          realtimeComponentsConditions: [liveRule],
          serverOnlyComponentsState: {},
          values: { 'liveConditions.0': false },
          inputs: ['email'],
        },
      };

      const evaluateMock = jest.fn().mockResolvedValue({
        ok: true,
        data: { values: { 'liveConditions.0': true } },
      });
      sdk.flow.evaluateScreenConditions = evaluateMock;

      fixtures.pageContent = `
      <input name="email" value="a@b.com" />
      <span id="_note">NOTE</span>
      <descope-button id="next-btn">go</descope-button>
    `;
      startMock.mockReturnValue(
        generateSdkResponse({ screenId: '0', screenState }),
      );

      document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;

      const note = await waitFor(() => screen.getByShadowText('NOTE'), {
        timeout: WAIT_TIMEOUT,
      });
      jest.advanceTimersByTime(0);
      const wc = document.querySelector('descope-wc') as any;
      // The submit handler was built when the element was created, so the
      // spy is no longer needed.
      debounceSpy.mockRestore();
      expect(note).not.toHaveClass('hidden');

      // Submit fails: no new screen renders.
      const failed = failSubmit(screenState, wc);
      fireEvent.click(screen.getByShadowText('go'));
      await waitFor(() => expect(failed).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      await waitFor(
        () => expect(wc.nextRequestStatus.current.isLoading).toBe(false),
        {
          timeout: WAIT_TIMEOUT,
        },
      );
      // Same DOM node: the error did not re-render the screen.
      expect(wc.shadowRoot.querySelector('[id="_note"]')).toBe(note);
      jest.advanceTimersByTime(0);
      evaluateMock.mockClear();

      // The user edits the email: a live call goes out after the debounce and
      // its answer is applied.
      const email = wc.shadowRoot.querySelector(
        'input[name="email"]',
      ) as HTMLInputElement;
      email.value = 'new@b.com';
      email.dispatchEvent(new Event('input', { bubbles: true }));
      jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 5);

      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      expect(evaluateMock.mock.calls[0][2]).toEqual({ email: 'new@b.com' });
      jest.advanceTimersByTime(REALTIME_CONDITION_DEBOUNCE_MS + 5);
      await waitFor(
        () =>
          expect(wc.shadowRoot.querySelector('[id="_note"]')).toHaveClass(
            'hidden',
          ),
        { timeout: WAIT_TIMEOUT },
      );
    },
  );

  // A click while the live answer is still on its way waits for it, and does
  // not submit when the answer hides the clicked button.
  describe('submit while a live check is pending', () => {
    const mkScreen = (liveHides: string) => ({
      form: { email: 'a@b.com' },
      componentsState: {},
      liveConditions: {
        realtimeComponentsConditions: [
          {
            id: 'cc-live',
            componentIds: [liveHides],
            action: 'hide',
            rules: [
              {
                atomicConditions: [
                  {
                    operator: 'is-true',
                    target: { kind: 'form', form: 'liveConditions.0' },
                  },
                ],
              },
            ],
          },
        ],
        serverOnlyComponentsState: {},
        values: { 'liveConditions.0': false },
        inputs: ['email'],
      },
    });

    const open = async (liveHides: string, extraHtml = '') => {
      let answer!: (v: object) => void;
      const evaluateMock = jest.fn().mockImplementation(
        () =>
          new Promise((r) => {
            answer = r;
          }),
      );
      sdk.flow.evaluateScreenConditions = evaluateMock;
      fixtures.pageContent = `
        <input name="email" value="a@b.com" />
        <span id="_note">NOTE</span>
        <descope-button id="next-btn">go</descope-button>
        ${extraHtml}
      `;
      startMock.mockReturnValue(
        generateSdkResponse({
          screenId: '0',
          screenState: mkScreen(liveHides),
        }),
      );
      document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;
      await waitFor(() => screen.getByShadowText('NOTE'), {
        timeout: WAIT_TIMEOUT,
      });
      jest.advanceTimersByTime(0);
      const wc = document.querySelector('descope-wc') as any;
      const email = wc.shadowRoot.querySelector(
        'input[name="email"]',
      ) as HTMLInputElement;
      // typed, the typing pause has not ended yet
      email.value = 'new@b.com';
      email.dispatchEvent(new Event('input', { bubbles: true }));
      nextMock.mockClear();
      return {
        evaluateMock,
        answer: (v: object) => answer({ ok: true, data: { values: v } }),
      };
    };

    it('submits only after the answer arrives', async () => {
      const { evaluateMock, answer } = await open('_note');

      fireEvent.click(screen.getByShadowText('go'));
      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      expect(nextMock).not.toHaveBeenCalled();

      answer({ 'liveConditions.0': true });
      await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
    });

    it('submits once when the button is clicked twice while waiting', async () => {
      const { evaluateMock, answer } = await open('_note');

      fireEvent.click(screen.getByShadowText('go'));
      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      // past the 100ms click debounce, still inside the wait
      jest.advanceTimersByTime(150);
      fireEvent.click(screen.getByShadowText('go'));
      expect(nextMock).not.toHaveBeenCalled();

      answer({ 'liveConditions.0': true });
      await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 5);
      expect(nextMock).toHaveBeenCalledTimes(1);
    });

    it('does not submit when the answer hides the clicked button', async () => {
      const { evaluateMock, answer } = await open('next-btn');

      fireEvent.click(screen.getByShadowText('go'));
      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      answer({ 'liveConditions.0': true });
      await waitFor(
        () => expect(screen.getByShadowText('go')).toHaveClass('hidden'),
        { timeout: WAIT_TIMEOUT },
      );
      jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 5);
      expect(nextMock).not.toHaveBeenCalled();
    });

    const pressEnter = () => {
      const rootEle = document
        .getElementsByTagName('descope-wc')[0]
        .shadowRoot.querySelector('#root');
      fireEvent.keyDown(rootEle, { key: 'Enter', code: 13, charCode: 13 });
    };

    it('Enter submits only after the answer arrives', async () => {
      const { evaluateMock, answer } = await open('_note');

      pressEnter();
      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      expect(nextMock).not.toHaveBeenCalled();

      answer({ 'liveConditions.0': true });
      await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
    });

    it('Enter clicks the button the answer reveals', async () => {
      const { evaluateMock, answer } = await open(
        'next-btn',
        '<descope-button id="sso-btn">sso</descope-button>',
      );
      const wc = document.querySelector('descope-wc') as any;
      const sso = wc.shadowRoot.querySelector('#sso-btn') as HTMLElement;
      const ssoClick = jest.spyOn(sso, 'click');

      pressEnter();
      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      expect(ssoClick).not.toHaveBeenCalled();

      // the answer hides "go", so "sso" is the only button left
      answer({ 'liveConditions.0': true });
      await waitFor(() => expect(ssoClick).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
    });

    it('Enter does not click a button that left the page while waiting', async () => {
      const { evaluateMock, answer } = await open('_note');
      const wc = document.querySelector('descope-wc') as any;
      const go = wc.shadowRoot.querySelector('#next-btn') as HTMLElement;
      const goClick = jest.spyOn(go, 'click');

      pressEnter();
      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      // a new screen replaces this one before the answer lands
      go.remove();
      answer({ 'liveConditions.0': true });
      await jest.advanceTimersByTimeAsync(LIVE_CONDITION_DEBOUNCE_MS + 5);
      expect(goClick).not.toHaveBeenCalled();
    });

    it('Enter submits nothing when the answer does not arrive in time', async () => {
      const { evaluateMock } = await open('_note');

      pressEnter();
      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      // past the wait cap, the request is still open
      // long enough for a click to finish its own wait too
      await jest.advanceTimersByTimeAsync(LIVE_CONDITION_SUBMIT_WAIT_MS * 3);
      expect(nextMock).not.toHaveBeenCalled();
    });

    it('Enter does not submit a button the answer hides', async () => {
      const { evaluateMock, answer } = await open('next-btn');

      pressEnter();
      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      answer({ 'liveConditions.0': true });
      await waitFor(
        () => expect(screen.getByShadowText('go')).toHaveClass('hidden'),
        { timeout: WAIT_TIMEOUT },
      );
      jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 5);
      expect(nextMock).not.toHaveBeenCalled();
    });

    // Live calls and flow/next share one flow nonce, and only next rotates it.
    // A live call sent while next is running could carry a nonce that next just
    // used up, so none may go out until the submit ends.
    it('sends no live call while the submit is running', async () => {
      const { evaluateMock, answer } = await open('_note');
      // the submit stays in flight: next never answers
      nextMock.mockReturnValueOnce(new Promise(() => {}));

      fireEvent.click(screen.getByShadowText('go'));
      await waitFor(() => expect(evaluateMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      answer({ 'liveConditions.0': true });
      await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });

      // typing while next is in flight
      const wc = document.querySelector('descope-wc') as any;
      const email = wc.shadowRoot.querySelector(
        'input[name="email"]',
      ) as HTMLInputElement;
      email.value = 'other@b.com';
      email.dispatchEvent(new Event('input', { bubbles: true }));
      jest.advanceTimersByTime(LIVE_CONDITION_DEBOUNCE_MS + 5);

      expect(evaluateMock).toHaveBeenCalledTimes(1);
    });
  });

  // Without liveConditions a click submits at once, even on a button that a
  // client-side rule hides: a click submits as before (the Enter key skips
  // hidden buttons on every screen, see descope-wc.enterKey.test.ts).
  it('submits at once and ignores the hidden state when the screen has no liveConditions', async () => {
    const evaluateMock = jest.fn();
    sdk.flow.evaluateScreenConditions = evaluateMock;
    fixtures.pageContent = `
      <input name="email" value="a@b.com" />
      <span id="_note">NOTE</span>
      <descope-button id="next-btn">go</descope-button>
    `;
    startMock.mockReturnValue(
      generateSdkResponse({
        screenId: '0',
        screenState: {
          form: { email: 'a@b.com' },
          componentsState: { 'next-btn': 'hide' },
          realtimeComponentsConditions: [
            {
              id: 'cc1',
              componentIds: ['next-btn'],
              action: 'hide',
              rules: [
                {
                  atomicConditions: [
                    {
                      operator: 'not-empty',
                      target: { kind: 'form', form: 'form.email' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );
    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;
    await waitFor(() => screen.getByShadowText('NOTE'), {
      timeout: WAIT_TIMEOUT,
    });
    jest.advanceTimersByTime(0);
    expect(screen.getByShadowText('go')).toHaveClass('hidden');
    nextMock.mockClear();

    fireEvent.click(screen.getByShadowText('go'));

    await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(evaluateMock).not.toHaveBeenCalled();
  });

  // The server leaves liveConditions out when the feature is off for the
  // screen: the screen must then behave exactly as it did before.
  it('keeps client-side rules working and does not call the live endpoint when the screen has no liveConditions', async () => {
    const evaluateMock = jest.fn();
    sdk.flow.evaluateScreenConditions = evaluateMock;
    fixtures.pageContent = `
      <input name="email" value="a@b.com" />
      <span id="_note">NOTE</span>
    `;
    startMock.mockReturnValue(
      generateSdkResponse({
        screenId: '0',
        screenState: {
          form: { email: 'a@b.com' },
          componentsState: {},
          // an ordinary client-side rule: hide the note when email is empty
          realtimeComponentsConditions: [
            {
              id: 'cc1',
              componentIds: ['_note'],
              action: 'hide',
              rules: [
                {
                  atomicConditions: [
                    {
                      operator: 'empty',
                      target: { kind: 'form', form: 'form.email' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    );
    document.body.innerHTML = `<descope-wc project-id="1" flow-id="otpSignInEmail"></descope-wc>`;
    const note = await waitFor(() => screen.getByShadowText('NOTE'), {
      timeout: WAIT_TIMEOUT,
    });
    jest.advanceTimersByTime(0);
    const wc = document.querySelector('descope-wc') as any;
    expect(note).not.toHaveClass('hidden');
    const email = wc.shadowRoot.querySelector(
      'input[name="email"]',
    ) as HTMLInputElement;
    email.value = '';
    email.dispatchEvent(new Event('input', { bubbles: true }));
    jest.advanceTimersByTime(
      LIVE_CONDITION_DEBOUNCE_MS + REALTIME_CONDITION_DEBOUNCE_MS + 50,
    );
    // the rule ran, so the input listener was attached
    await waitFor(() => expect(note).toHaveClass('hidden'), {
      timeout: WAIT_TIMEOUT,
    });
    expect(evaluateMock).not.toHaveBeenCalled();
  });
});

describe('web-component click conditions integration', () => {
  const STORAGE_KEY = 'dls_click_conditions_1_otpSignInEmail';
  const PAGE = `
    <input name="code" id="code" />
    <input name="lock" id="lock" />
    <descope-button id="go">Go</descope-button>
    <descope-button id="other">Other</descope-button>
  `;

  const rule = (operator: string, form: string, value?: string) => ({
    atomicConditions: [
      {
        operator,
        target: { kind: 'form', form },
        ...(value !== undefined && { predicate: { kind: 'value', value } }),
      },
    ],
  });

  const click = (id = 'go') => ({
    componentIds: [id],
    action: 'click',
    rules: [rule('equal', 'form.code', 'x')],
  });

  // a screen whose condition is met at load unless `code` says otherwise
  const screenResponse = (extra = {}) =>
    generateSdkResponse({
      screenState: {
        form: { code: 'x' },
        clickConditions: [click()],
      },
      ...extra,
    });

  const errorResponse = () =>
    screenResponse({
      screenState: {
        errorText: 'bad',
        form: { code: 'x' },
        clickConditions: [click()],
      },
    });

  const tag = (flowId = 'otpSignInEmail', attrs = '') =>
    `<descope-wc project-id="1" flow-id="${flowId}" ${attrs}></descope-wc>`;

  const run = async () => jest.advanceTimersByTimeAsync(5000);

  const getEl = (id: string, index = 0) =>
    document
      .querySelectorAll('descope-wc')
      [index].shadowRoot.querySelector(`[id="${id}"]`) as any;

  const type = async (id: string, value: string) => {
    const el = getEl(id);
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const mount = async (html = tag()) => {
    document.body.innerHTML = html;
    await waitFor(
      () => expect(screen.getAllByShadowText('Go').length).toBeGreaterThan(0),
      { timeout: WAIT_TIMEOUT },
    );
  };

  beforeEach(() => {
    setupWebComponentTestEnv();
    window.sessionStorage.clear();
    fixtures.pageContent = PAGE;
    startMock.mockReturnValue(screenResponse());
    nextMock.mockReturnValue(errorResponse());
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  it('presses a button that a live condition hides, and counts the press', async () => {
    const rules = [rule('is-true', 'liveConditions.0')];
    startMock.mockReturnValue(
      screenResponse({
        screenState: {
          form: { code: 'x' },
          clickConditions: [{ componentIds: ['go'], action: 'click', rules }],
          liveConditions: {
            inputs: ['code'],
            values: { 'liveConditions.0': true },
            serverOnlyComponentsState: {},
            realtimeComponentsConditions: [
              { id: 'h', componentIds: ['go'], action: 'hide', rules },
            ],
          },
        },
      }),
    );
    await mount();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toContain('"presses":1');
  });

  const liveState = (value: boolean) => ({
    inputs: ['email'],
    values: { 'liveConditions.0': value },
    serverOnlyComponentsState: {},
    realtimeComponentsConditions: [],
  });

  const slowSender = () => {
    const resolvers: ((value: unknown) => void)[] = [];
    sdk.flow.evaluateScreenConditions = jest.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        }),
    );
    return () =>
      resolvers[0]({
        ok: true,
        data: { values: { 'liveConditions.0': false } },
      });
  };

  it.each([
    ['the clicked value', 'code', 'xy'],
    ['a live input', 'email', 'a@b.com.au'],
  ])(
    'does not submit when %s changes while it waits for a live answer',
    async (_, field, value) => {
      fixtures.pageContent = `${PAGE}<input name="email" id="email" />`;
      startMock.mockReturnValue(
        screenResponse({
          screenState: {
            form: { code: '' },
            clickConditions: [click()],
            liveConditions: liveState(false),
          },
        }),
      );
      const answerFirst = slowSender();
      await mount();
      await run();
      await type('email', 'a@b.com');
      await type('code', 'x');
      // pressed, and now waiting for the live answer
      await jest.advanceTimersByTimeAsync(1100);
      await type(field, value);
      answerFirst();
      await jest.advanceTimersByTimeAsync(10);
      expect(nextMock).not.toHaveBeenCalled();
    },
  );

  it('does not submit on a wait that ends with no answer', async () => {
    fixtures.pageContent = `${PAGE}<input name="email" id="email" />`;
    startMock.mockReturnValue(
      screenResponse({
        screenState: {
          form: { code: '' },
          clickConditions: [click()],
          liveConditions: liveState(false),
        },
      }),
    );
    sdk.flow.evaluateScreenConditions = jest
      .fn()
      .mockImplementation(() => new Promise(() => {}));
    await mount();
    await run();
    await type('email', 'a@b.com');
    await type('code', 'x');
    // pressed, and now waiting for the live answer
    await jest.advanceTimersByTimeAsync(1100);
    await run();
    expect(nextMock).not.toHaveBeenCalled();
  });

  it('does not press before a slow live answer, and presses when it arrives', async () => {
    fixtures.pageContent = `${PAGE}<input name="email" id="email" />`;
    startMock.mockReturnValue(
      screenResponse({
        screenState: {
          form: { code: '' },
          clickConditions: [click()],
          liveConditions: liveState(false),
        },
      }),
    );
    let answer: (value: unknown) => void;
    sdk.flow.evaluateScreenConditions = jest.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    await mount();
    await run();
    await type('email', 'a@b.com');
    await type('code', 'x');
    await run();
    expect(nextMock).not.toHaveBeenCalled();
    answer({ ok: true, data: { values: { 'liveConditions.0': false } } });
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
  });

  it('does not use an older live answer after a live request failed', async () => {
    fixtures.pageContent = `${PAGE}<input name="email" id="email" />`;
    const clickConditions = [
      {
        componentIds: ['go'],
        action: 'click',
        rules: [rule('is-true', 'liveConditions.0')],
      },
    ];
    const response = screenResponse({
      screenState: {
        form: {},
        clickConditions,
        liveConditions: liveState(true),
      },
    });
    startMock.mockReturnValue(response);
    nextMock.mockReturnValue(response);
    sdk.flow.evaluateScreenConditions = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        data: { values: { 'liveConditions.0': false } },
      })
      .mockRejectedValue(new Error('network'));
    await mount();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
    await type('email', 'a@a.com');
    await run();
    await type('email', 'b@b.com');
    await run();
    // the failure put the render answer (true) back, it is not for this value
    await type('email', 'a@a.com');
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
  });

  it('presses once, and not again when the error returns the same screen', async () => {
    await mount();
    await run();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
    expect(nextMock.mock.calls[0]).toEqual(expect.arrayContaining(['go']));
  });

  it('does not press again in a new instance of the same run, and does in a new run', async () => {
    await mount();
    await run();
    await mount();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);

    startMock.mockReturnValue(screenResponse({ executionId: '1' }));
    nextMock.mockReturnValue(screenResponse({ executionId: '1' }));
    await mount();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(2);
  });

  it('keeps two flows on one page apart', async () => {
    await mount();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);

    // mounted after the first has stored its press
    document.body.insertAdjacentHTML('beforeend', tag('versioned-flow'));
    await run();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(2);
  });

  it('does not press a field that code cleared with no input event', async () => {
    startMock.mockReturnValue(
      screenResponse({
        screenState: { form: { code: 'x' }, clickConditions: [click()] },
      }),
    );
    document.body.innerHTML = tag();
    const wc = document.querySelector('descope-wc');
    const ready = jest.fn(() => {
      (wc.shadowRoot.querySelector('[id="code"]') as HTMLInputElement).value =
        '';
    });
    wc.addEventListener('ready', ready);
    await waitFor(() => screen.getByShadowText('Go'), {
      timeout: WAIT_TIMEOUT,
    });
    await run();
    expect(ready).toHaveBeenCalled();
    expect(nextMock).not.toHaveBeenCalled();
  });

  it('does not press again after A -> B -> A', async () => {
    nextMock
      .mockReturnValueOnce(screenResponse({ screenId: '1', screenState: {} }))
      .mockReturnValue(screenResponse());
    await mount();
    fixtures.pageContent = '<descope-button id="back">Back</descope-button>';
    await run();
    await waitFor(() => screen.getByShadowText('Back'), {
      timeout: WAIT_TIMEOUT,
    });
    fixtures.pageContent = PAGE;
    await run();
    getEl('back').click();
    await waitFor(() => screen.getByShadowText('Go'), {
      timeout: WAIT_TIMEOUT,
    });
    await run();
    expect(nextMock).toHaveBeenCalledTimes(2);
  });

  it('presses on the next screen right after the previous press', async () => {
    nextMock
      .mockReturnValueOnce(screenResponse({ screenId: '1' }))
      .mockReturnValue(screenResponse({ screenId: '1' }));
    await mount();
    await run();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(2);
  });

  it('does not press after a submit by hand that failed', async () => {
    startMock.mockReturnValue(
      screenResponse({
        screenState: { form: { code: '' }, clickConditions: [click()] },
      }),
    );
    await mount();
    await run();
    await type('code', 'x');
    getEl('go').click();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
  });

  it('presses a button that was blocked during a failed submit by hand, once it is freed', async () => {
    startMock.mockReturnValue(
      screenResponse({
        screenState: {
          form: { code: 'x', lock: 'y' },
          componentsState: { go: 'disable' },
          realtimeComponentsConditions: [
            {
              componentIds: ['go'],
              action: 'disable',
              rules: [rule('equal', 'form.lock', 'y')],
            },
          ],
          clickConditions: [click()],
        },
      }),
    );
    nextMock.mockReturnValue(generateSdkResponse({ ok: false }));
    fixtures.pageContent = PAGE.replace('id="lock"', 'id="lock" value="y"');
    await mount();
    await run();
    getEl('other').click();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);

    await type('lock', '');
    await run();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(2);
    expect(nextMock.mock.calls[1]).toEqual(expect.arrayContaining(['go']));
  });

  it('presses once more after a restart caused by a timeout', async () => {
    let executionId = 0;
    startMock.mockImplementation(() => {
      executionId += 1;
      return screenResponse({ executionId: String(executionId) });
    });
    nextMock
      .mockReturnValueOnce(
        generateSdkResponse({ requestErrorCode: 'E102004', ok: false }),
      )
      .mockReturnValue(screenResponse({ executionId: '2', stepId: '0' }));
    await mount(tag('otpSignInEmail', 'restart-on-error="true"'));
    await run();
    await run();
    expect(startMock).toHaveBeenCalledTimes(2);
    expect(nextMock).toHaveBeenCalledTimes(2);
  });

  it('stops at 3 presses when each press restarts the flow', async () => {
    let executionId = 0;
    startMock.mockImplementation(() => {
      executionId += 1;
      return screenResponse({ executionId: String(executionId) });
    });
    nextMock.mockReturnValue(
      generateSdkResponse({ requestErrorCode: 'E102004', ok: false }),
    );
    await mount(tag('otpSignInEmail', 'restart-on-error="true"'));
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await run();
    }
    expect(nextMock).toHaveBeenCalledTimes(3);
  });

  it('does not press on the start screen after a restart', async () => {
    fixtures.configContent = {
      flows: {
        otpSignInEmail: { version: 1, startScreenId: 'screen-0' },
      },
    };
    nextMock.mockReturnValue(
      generateSdkResponse({ requestErrorCode: 'E102004', ok: false }),
    );
    await mount(tag('otpSignInEmail', 'restart-on-error="true"'));
    await run();
    expect(startMock).not.toHaveBeenCalled();
    // the one click by hand: it starts the flow, whose screen is pressed once
    fireEvent.click(getEl('go'));
    for (let i = 0; i < 3; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await run();
    }
    expect(nextMock).toHaveBeenCalledTimes(1);
    expect(startMock).toHaveBeenCalledTimes(1);
  });

  it('sends one request when a passcode auto submits on the same screen', async () => {
    fixtures.pageContent = `${PAGE}<descope-passcode id="pc" name="pc" data-auto-submit="true"></descope-passcode>`;
    startMock.mockReturnValue(
      screenResponse({
        screenState: { form: { code: '' }, clickConditions: [click()] },
      }),
    );
    await mount();
    await run();
    await type('code', 'x');
    // the unregistered element has no shadow root, which the passcode cleanup reads
    getEl('pc').attachShadow({ mode: 'open' });
    getEl('pc').checkValidity = () => true;
    await type('pc', '123456');
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
  });

  it('does not press again after an error when storage throws', async () => {
    const setItem = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation((key: string) => {
        if (key === STORAGE_KEY) throw new Error('full');
      });
    startMock.mockReturnValue(
      screenResponse({
        screenState: { form: { code: '' }, clickConditions: [click()] },
      }),
    );
    await mount();
    await run();
    await type('code', 'x');
    await run();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
    setItem.mockRestore();
  });

  it('ignores a stored record of a wrong shape', async () => {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      '{"executionId":"0","steps":null}',
    );
    await mount();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
  });

  it('writes no storage key on a screen with only a hide rule', async () => {
    startMock.mockReturnValue(
      screenResponse({
        screenState: {
          form: { code: '' },
          realtimeComponentsConditions: [
            {
              componentIds: ['go'],
              action: 'hide',
              rules: [rule('equal', 'form.code', 'y')],
            },
          ],
        },
      }),
    );
    nextMock.mockReturnValue(screenResponse({ screenState: {} }));
    await mount();
    await run();
    await type('code', 'x');
    getEl('go').click();
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('checks the fields without showing errors while the user types', async () => {
    fixtures.pageContent = `${PAGE}<input name="zip" id="zip" required />`;
    startMock.mockReturnValue(
      screenResponse({
        screenState: { form: { code: '' }, clickConditions: [click()] },
      }),
    );
    await mount();
    await run();
    const report = jest.fn();
    getEl('zip').reportValidity = report;
    await type('code', 'x');
    await run();
    expect(nextMock).not.toHaveBeenCalled();
    expect(report).not.toHaveBeenCalled();

    await type('zip', '12345');
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
  });

  it('recomputes a stale validity of a Descope field before the silent check', async () => {
    fixtures.pageContent = `${PAGE}<descope-text-field name="first" id="first"></descope-text-field><input name="zip" id="zip" />`;
    startMock.mockReturnValue(
      screenResponse({
        screenState: { form: { code: '' }, clickConditions: [click()] },
      }),
    );
    await mount();
    await run();
    // filled by code: invalid until its validity is computed again
    let stale = true;
    getEl('first').checkValidity = () => !stale;
    getEl('first').setCustomValidity = () => {
      stale = false;
    };
    const native = jest.fn();
    getEl('zip').setCustomValidity = native;
    await type('code', 'x');
    await run();
    expect(nextMock).toHaveBeenCalledTimes(1);
    expect(native).not.toHaveBeenCalled();
  });

  it('frees the screen when the browser blocks the popup', async () => {
    const response = screenResponse({ action: 'redirect' });
    response.data.redirect = { url: 'https://idp.test', isPopup: true } as any;
    nextMock.mockReturnValue(response);
    (window.open as jest.Mock).mockReturnValue(null);
    await mount();
    const onClosed = jest.fn();
    document
      .querySelector('descope-wc')
      .addEventListener('popupclosed', onClosed);
    await run();
    expect(onClosed).toHaveBeenCalled();
    expect(getEl('go')).not.toHaveAttribute('loading');
    expect(getEl('other')).toBeEnabled();
  });
});
