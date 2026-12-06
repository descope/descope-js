/* eslint-disable import/order */
// @ts-nocheck

import {
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  nextMock,
  walletGetMock,
  fixtures,
  generateSdkResponse,
  WAIT_TIMEOUT,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { waitFor, fireEvent } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';

import '../src/lib/descope-wc';

import { CUSTOM_INTERACTIONS, RESPONSE_ACTIONS } from '../src/lib/constants';

const WALLET_SCREEN = `
  <span>Test Page</span>
  <descope-button id="wallet">Verify with wallet</descope-button>
`;

const REQUESTS = [{ protocol: 'org-iso-mdoc', data: { deviceRequest: 'abc' } }];
const WALLET_REPLY_CALL = 1;
const NEXT_PAYLOAD_ARG = 5;
const walletReplyPayload = () =>
  nextMock.mock.calls[WALLET_REPLY_CALL]?.[NEXT_PAYLOAD_ARG];

const showWalletScreen = async () => {
  startMock.mockReturnValue(generateSdkResponse());
  fixtures.pageContent = WALLET_SCREEN;
  document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;
  await waitFor(() => screen.getByShadowText('Test Page'), {
    timeout: WAIT_TIMEOUT,
  });
};

const runWalletStep = async (outcome) => {
  await showWalletScreen();

  const walletResponse = generateSdkResponse({ action: 'walletGet' });
  walletResponse.data.wallet = { transactionId: 'tx-1', requests: REQUESTS };
  nextMock.mockReturnValueOnce(walletResponse);
  nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));
  walletGetMock.mockResolvedValue(outcome);

  fireEvent.click(screen.getByShadowText('Verify with wallet'));
  await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(2), {
    timeout: WAIT_TIMEOUT,
  });
};

describe('wallet request', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  it('sends the requests to the wallet and posts the response', async () => {
    await runWalletStep({
      walletProtocol: 'org-iso-mdoc',
      response: '{"response":"xyz"}',
    });
    expect(walletGetMock).toHaveBeenCalledWith(REQUESTS);
    expect(walletReplyPayload()).toEqual({
      transactionId: 'tx-1',
      walletProtocol: 'org-iso-mdoc',
      response: '{"response":"xyz"}',
    });
  });

  it('posts a failure with its reason and message', async () => {
    await runWalletStep({
      failure: 'WalletNoPresentation',
      failureReason: 'NotAllowedError',
      failureMessage: 'Request is cancelled.',
    });
    expect(walletReplyPayload()).toEqual({
      transactionId: 'tx-1',
      failure: 'WalletNoPresentation',
      failureReason: 'NotAllowedError',
      failureMessage: 'Request is cancelled.',
    });
  });

  it('logs and posts a failed wallet request', async () => {
    const warnSpy = jest.spyOn(console, 'warn');
    await runWalletStep({
      failure: 'WalletFailed',
      failureReason: 'NetworkError',
      failureMessage: 'Error retrieving a token.',
    });
    expect(warnSpy).toHaveBeenCalledWith(
      '[Descope]',
      'Wallet request failed',
      'Error retrieving a token.',
    );
    expect(walletReplyPayload()).toEqual({
      transactionId: 'tx-1',
      failure: 'WalletFailed',
      failureReason: 'NetworkError',
      failureMessage: 'Error retrieving a token.',
    });
  });

  it('posts an unsupported result', async () => {
    await runWalletStep({
      failure: 'WalletUnsupported',
      failureReason: 'no_api',
    });
    expect(walletReplyPayload()).toEqual({
      transactionId: 'tx-1',
      failure: 'WalletUnsupported',
      failureReason: 'no_api',
    });
  });

  it('does not call the wallet without requests', async () => {
    await showWalletScreen();
    const walletResponse = generateSdkResponse({ action: 'walletGet' });
    walletResponse.data.wallet = { transactionId: 'tx-1', requests: [] };
    nextMock.mockReturnValueOnce(walletResponse);
    const errorSpy = jest.spyOn(console, 'error');

    fireEvent.click(screen.getByShadowText('Verify with wallet'));
    await waitFor(
      () =>
        expect(errorSpy).toHaveBeenCalledWith(
          '[Descope]',
          'Did not get wallet transaction id or requests',
          '',
          expect.any(Error),
        ),
      { timeout: WAIT_TIMEOUT },
    );
    expect(walletGetMock).not.toHaveBeenCalled();
    expect(nextMock).toHaveBeenCalledTimes(1);
  });

  it('does not call the wallet without a transaction id', async () => {
    await showWalletScreen();
    const walletResponse = generateSdkResponse({ action: 'walletGet' });
    walletResponse.data.wallet = { requests: REQUESTS };
    nextMock.mockReturnValueOnce(walletResponse);
    const errorSpy = jest.spyOn(console, 'error');

    fireEvent.click(screen.getByShadowText('Verify with wallet'));
    await waitFor(
      () =>
        expect(errorSpy).toHaveBeenCalledWith(
          '[Descope]',
          'Did not get wallet transaction id or requests',
          '',
          expect.any(Error),
        ),
      { timeout: WAIT_TIMEOUT },
    );
    expect(walletGetMock).not.toHaveBeenCalled();
    expect(nextMock).toHaveBeenCalledTimes(1);
  });
});

describe('wallet request in a native app', () => {
  const payload = {
    transactionId: 'tx-1',
    requests: [...REQUESTS, ...REQUESTS],
  };

  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  const runNativeWalletStep = async (type, reply) => {
    startMock.mockReturnValueOnce(
      generateSdkResponse({
        action: RESPONSE_ACTIONS.nativeBridge,
        nativeResponseType: 'walletGet',
        nativeResponsePayload: payload,
      }),
    );
    nextMock.mockReturnValueOnce(generateSdkResponse({ status: 'completed' }));
    fixtures.pageContent = '<span>It works!</span>';
    document.body.innerHTML = `<descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;
    const wcEle = document.getElementsByTagName('descope-wc')[0];
    const onBridge = jest.fn();
    wcEle.addEventListener('bridge', onBridge);

    await waitFor(
      () =>
        expect(onBridge).toHaveBeenCalledWith(
          expect.objectContaining({ detail: { type: 'walletGet', payload } }),
        ),
      { timeout: WAIT_TIMEOUT },
    );
    await wcEle.nativeResume(type, JSON.stringify(reply));
    await waitFor(
      () =>
        expect(nextMock).toHaveBeenCalledWith(
          '0',
          '0',
          CUSTOM_INTERACTIONS.submit,
          1,
          '1.2.3',
          reply,
        ),
      { timeout: WAIT_TIMEOUT },
    );
    expect(walletGetMock).not.toHaveBeenCalled();
  };

  it('passes the wallet requests to the app and posts its response', async () => {
    await runNativeWalletStep('walletGet', {
      transactionId: 'tx-1',
      walletProtocol: 'apple-native',
      response: 'ZW5jcnlwdGVk',
    });
  });

  it('posts the app failure with its reason', async () => {
    await runNativeWalletStep('failure', {
      failure: 'WalletNoPresentation',
      failureReason: 'cancelled',
      failureMessage: 'Cancelled by user',
    });
  });
});
