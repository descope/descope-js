import createWallet from '../src/sdk/wallet';

const requests = [
  { protocol: 'openid4vp-v1-signed', data: { request: 'abc' } },
];
const origin = window.location.origin;

describe('wallet', () => {
  beforeEach(() => {
    // @ts-ignore
    window.DigitalCredential = class {};
    // @ts-ignore
    global.navigator.credentials = mockCredentials;
    mockCredentials.get.mockResolvedValue({
      protocol: 'openid4vp-v1-signed',
      data: { vp_token: 'xyz' },
    });
  });

  afterEach(() => {
    // @ts-ignore
    delete window.DigitalCredential;
    jest.clearAllMocks();
  });

  it('should complete sign in', async () => {
    const mockSdk = createMockSdk();
    const wallet = createWallet(mockSdk);
    const startSpy = jest.spyOn(mockSdk.wallet.signIn, 'start');
    const finishSpy = jest.spyOn(mockSdk.wallet.signIn, 'finish');

    const response = await wallet.signIn('foo', { mfa: true }, 'token');

    expect(startSpy).toHaveBeenCalledWith(
      'foo',
      origin,
      { mfa: true },
      'token',
    );
    expect(mockCredentials.get).toHaveBeenCalledWith({ digital: { requests } });
    expect(finishSpy).toHaveBeenCalledWith(
      'tx',
      'openid4vp-v1-signed',
      JSON.stringify({ vp_token: 'xyz' }),
    );
    expect(response).toEqual({ ok: true, data: { done: true } });
  });

  it('should complete enroll', async () => {
    const mockSdk = createMockSdk();
    const wallet = createWallet(mockSdk);
    const startSpy = jest.spyOn(mockSdk.wallet.enroll, 'start');
    const finishSpy = jest.spyOn(mockSdk.wallet.enroll, 'finish');
    const claims = [{ path: ['org.iso.18013.5.1', 'given_name'] }];

    await wallet.enroll('token', claims);

    expect(startSpy).toHaveBeenCalledWith(origin, 'token', claims);
    expect(finishSpy).toHaveBeenCalledWith(
      'tx',
      'openid4vp-v1-signed',
      JSON.stringify({ vp_token: 'xyz' }),
    );
  });

  it('should complete verify', async () => {
    const mockSdk = createMockSdk();
    const wallet = createWallet(mockSdk);
    const startSpy = jest.spyOn(mockSdk.wallet.verify, 'start');
    const finishSpy = jest.spyOn(mockSdk.wallet.verify, 'finish');

    const response = await wallet.verify();

    expect(startSpy).toHaveBeenCalledWith(origin, undefined);
    expect(finishSpy).toHaveBeenCalled();
    expect(response).toEqual({ ok: true, data: { done: true } });
  });

  it('should bail if start fails', async () => {
    const mockSdk = createMockSdk();
    const wallet = createWallet(mockSdk);
    mockSdk.wallet.verify.start = () => ({ ok: false, data: {} });

    const response = await wallet.verify();

    expect(mockCredentials.get).not.toHaveBeenCalled();
    expect(response).toEqual({ ok: false, data: {} });
  });

  it('should return the wallet failure without finishing', async () => {
    const mockSdk = createMockSdk();
    const wallet = createWallet(mockSdk);
    const finishSpy = jest.spyOn(mockSdk.wallet.signIn, 'finish');
    mockCredentials.get.mockRejectedValue(
      Object.assign(new Error('Request is cancelled.'), {
        name: 'NotAllowedError',
      }),
    );

    const response = await wallet.signIn('foo');

    expect(finishSpy).not.toHaveBeenCalled();
    expect(response).toEqual({
      ok: false,
      error: {
        errorCode: 'WalletNoPresentation',
        errorDescription: 'Wallet request cancelled',
        errorMessage: 'Request is cancelled.',
      },
    });
  });

  it('should return unsupported without calling the wallet', async () => {
    // @ts-ignore
    delete window.DigitalCredential;
    const wallet = createWallet(createMockSdk());

    const response = await wallet.enroll('token');

    expect(mockCredentials.get).not.toHaveBeenCalled();
    expect(response.ok).toBe(false);
    expect(response.error.errorCode).toEqual('WalletUnsupported');
    expect(wallet.helpers.isSupported()).toBe(false);
  });

  it('should return no presentation when the credential has no data', async () => {
    const mockSdk = createMockSdk();
    const wallet = createWallet(mockSdk);
    const finishSpy = jest.spyOn(mockSdk.wallet.verify, 'finish');
    mockCredentials.get.mockResolvedValue({ protocol: 'openid4vp-v1-signed' });

    const response = await wallet.verify();

    expect(finishSpy).not.toHaveBeenCalled();
    expect(response).toEqual({
      ok: false,
      error: {
        errorCode: 'WalletNoPresentation',
        errorDescription: 'Wallet request cancelled',
        errorMessage: 'no_data',
      },
    });
  });

  it('should ignore the native bridge flag when the browser has no wallet API', async () => {
    // @ts-ignore
    delete window.DigitalCredential;
    (window as any).descopeBridge = { hostInfo: { wallet: true } };
    const wallet = createWallet(createMockSdk());

    const response = await wallet.verify();

    delete (window as any).descopeBridge;
    expect(mockCredentials.get).not.toHaveBeenCalled();
    expect(response.error.errorCode).toEqual('WalletUnsupported');
    expect(wallet.helpers.isSupported()).toBe(false);
  });

  it('should expose the core functions', () => {
    const mockSdk = createMockSdk();
    const wallet = createWallet(mockSdk);

    expect(wallet.signIn.start).toBe(mockSdk.wallet.signIn.start);
    expect(wallet.enroll.finish).toBe(mockSdk.wallet.enroll.finish);
    expect(wallet.verify.start).toBe(mockSdk.wallet.verify.start);
  });
});

function createMockSdk(): any {
  const start = () => ({ ok: true, data: { transactionId: 'tx', requests } });
  const finish = () => ({ ok: true, data: { done: true } });
  return {
    wallet: {
      signIn: { start, finish },
      enroll: { start, finish },
      verify: { start, finish },
    },
  };
}

const mockCredentials = {
  get: jest.fn(),
};
