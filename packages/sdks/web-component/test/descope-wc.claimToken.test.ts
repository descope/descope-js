/* eslint-disable import/order */
// @ts-nocheck

import {
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  nextMock,
  fetchMock,
  fixtures,
  generateSdkResponse,
  WAIT_TIMEOUT,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { waitFor, fireEvent } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';

import '../src/lib/descope-wc';

import {
  URL_CLAIM_TOKEN_PARAM_NAME,
  URL_RUN_IDS_PARAM_NAME,
} from '../src/lib/constants';

const CLAIM_TOKEN = 'fake-claim-token-value';
const CLAIM_TOKEN_INPUT = 'form.claimToken';

const startInput = (call = 0) => startMock.mock.calls[call][6];

describe('web-component claim token url param', () => {
  let consoleSpies: jest.SpyInstance[];

  beforeEach(() => {
    setupWebComponentTestEnv();
    consoleSpies = ['log', 'debug', 'info', 'warn', 'error'].map((level) =>
      jest.spyOn(console, level as any),
    );
  });

  afterEach(() => {
    // the token is a credential, no log line may carry it
    consoleSpies.forEach((spy) =>
      spy.mock.calls.forEach((args) =>
        expect(JSON.stringify(args)).not.toContain(CLAIM_TOKEN),
      ),
    );
    teardownWebComponentTestEnv();
  });

  it('sends the token as a start input and removes it from the url', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';

    window.location.search = `?${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startInput()).toEqual(
      expect.objectContaining({ [CLAIM_TOKEN_INPUT]: CLAIM_TOKEN }),
    );
    await waitFor(() => expect(window.location.search).toBe(''));
  });

  it('sends the token when the flow starts from its first screen', async () => {
    fixtures.configContent = {
      flows: { 'sign-in': { startScreenId: 'screen-0' } },
    };
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent =
      '<descope-button id="submitterId">click</descope-button><span>hey</span>';

    window.location.search = `?${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: WAIT_TIMEOUT,
    });
    // removed before the user does anything
    expect(window.location.search).toBe('');
    expect(startMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByShadowText('click'));

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startInput()).toEqual(
      expect.objectContaining({ [CLAIM_TOKEN_INPUT]: CLAIM_TOKEN }),
    );
  });

  it('keeps the other query params when removing the token', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';

    window.location.search = `?foo=bar&${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(window.location.search).toBe('?foo=bar');
  });

  it('never keeps the token in flow state', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';

    window.location.search = `?${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    // flow state is readable from the host page
    const wc = document.querySelector('descope-wc');
    expect(JSON.stringify(wc.flowState.current)).not.toContain(CLAIM_TOKEN);
  });

  // State.update notifies subscribers in a timer, so a state change made after
  // the start would only show up as a second start once timers ran
  const flushStateUpdates = async () => {
    for (let i = 0; i < 20; i += 1) {
      jest.advanceTimersByTime(50);
      // let the async flow change handler run past its awaits
      // eslint-disable-next-line no-await-in-loop
      await new Promise(jest.requireActual('timers').setImmediate);
    }
  };

  it('starts once when the flow completes on start', async () => {
    startMock.mockReturnValueOnce(
      generateSdkResponse({ status: 'completed', action: undefined }),
    );
    fixtures.pageContent = '<span>It works!</span>';

    window.location.search = `?${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startInput()).toEqual(
      expect.objectContaining({ [CLAIM_TOKEN_INPUT]: CLAIM_TOKEN }),
    );
    await flushStateUpdates();
    expect(startMock).toHaveBeenCalledTimes(1);
  });

  it('does not render the start screen again when the first screen start completes', async () => {
    fixtures.configContent = {
      flows: { 'sign-in': { startScreenId: 'screen-0' } },
    };
    startMock.mockReturnValueOnce(
      generateSdkResponse({ status: 'completed', action: undefined }),
    );
    fixtures.pageContent =
      '<descope-button id="submitterId">click</descope-button><span>hey</span>';

    window.location.search = `?${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: WAIT_TIMEOUT,
    });
    const screenFetches = () =>
      fetchMock.mock.calls.filter(([url]) => String(url).includes('screen-0'))
        .length;
    const before = screenFetches();

    fireEvent.click(screen.getByShadowText('click'));
    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    await flushStateUpdates();

    expect(screenFetches()).toBe(before);
    expect(startMock).toHaveBeenCalledTimes(1);
  });

  it('does not resend the token when a completed flow starts again', async () => {
    startMock.mockReturnValueOnce(
      generateSdkResponse({ status: 'completed', action: undefined }),
    );
    fixtures.pageContent = '<span>It works!</span>';

    window.location.search = `?${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startInput()).toEqual(
      expect.objectContaining({ [CLAIM_TOKEN_INPUT]: CLAIM_TOKEN }),
    );

    // any later state change (tab visible again, a locale change) runs the
    // flow change handler with no execution id, which starts a new run
    startMock.mockReturnValueOnce(generateSdkResponse());
    const wc = document.querySelector('descope-wc');
    wc.flowState.update({ locale: 'fr' });

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(2), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startInput(1)).not.toHaveProperty([CLAIM_TOKEN_INPUT]);
  });

  it('sends the first screen start the token once and never keeps it in flow state', async () => {
    fixtures.configContent = {
      flows: { 'sign-in': { startScreenId: 'screen-0' } },
    };
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent =
      '<descope-button id="submitterId">click</descope-button><span>hey</span>';

    window.location.search = `?${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: WAIT_TIMEOUT,
    });
    const wc = document.querySelector('descope-wc');
    expect(JSON.stringify(wc.flowState.current)).not.toContain(CLAIM_TOKEN);

    fireEvent.click(screen.getByShadowText('click'));
    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startInput()).toEqual(
      expect.objectContaining({ [CLAIM_TOKEN_INPUT]: CLAIM_TOKEN }),
    );
  });

  it('does not send the token on next', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    nextMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent =
      '<descope-button id="submitterId">click</descope-button><span>hey</span>';

    window.location.search = `?${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: WAIT_TIMEOUT,
    });
    fireEvent.click(screen.getByShadowText('click'));

    await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startMock).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(nextMock.mock.calls[0])).not.toContain(CLAIM_TOKEN);
  });

  it('sends no claim token input when the param is absent', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';

    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startInput()).not.toHaveProperty([CLAIM_TOKEN_INPUT]);
  });

  it('reads the token when the url carries a run of another flow', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';

    // well formed, so the flow id check returns early
    window.location.search = `?${URL_RUN_IDS_PARAM_NAME}=${encodeURIComponent(
      'other-flow|#|exec1',
    )}_1&${URL_CLAIM_TOKEN_PARAM_NAME}=${CLAIM_TOKEN}`;
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startInput()).toEqual(
      expect.objectContaining({ [CLAIM_TOKEN_INPUT]: CLAIM_TOKEN }),
    );
    expect(window.location.search).not.toContain(URL_CLAIM_TOKEN_PARAM_NAME);
  });

  it('leaves a customer param named claimToken alone', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';

    window.location.search = '?claimToken=customer-value';
    document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(startInput()).not.toHaveProperty([CLAIM_TOKEN_INPUT]);
    expect(window.location.search).toBe('?claimToken=customer-value');
  });
});
