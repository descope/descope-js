import createSdk, { REFRESH_TOKEN_KEY, SESSION_TOKEN_KEY } from '../src/index';
import { setCustomStorage } from '../src/enhancers/helpers';
import { flowResponse } from './mocks';
import { createMockReturnValue } from './testUtils';

const mockFetch = jest.fn().mockReturnValueOnce(new Promise(() => {}));
global.fetch = mockFetch;
Object.defineProperty(global, 'PublicKeyCredential', { value: class {} });

describe('sdk', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    delete (window as any).DigitalCredential;
    delete (navigator as any).credentials;
    delete (window as any).descopeBridge;
  });
  it('should send start option on start call', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid' });
    await sdk.flow.start('id');
    expect(mockFetch).toBeCalledWith(
      'https://api.descope.com/v1/flow/start',
      expect.any(Object),
    );
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toMatchObject({
      options: {
        location: 'http://localhost/',
        deviceInfo: { webAuthnSupport: false, walletSupport: false },
      },
      flowId: 'id',
    });
  });

  it('should send wallet support when the Digital Credentials API exists', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    Object.defineProperty(window, 'DigitalCredential', {
      value: class {},
      configurable: true,
    });
    Object.defineProperty(navigator, 'credentials', {
      value: { get: jest.fn() },
      configurable: true,
    });
    const sdk = createSdk({ projectId: 'pid' });
    await sdk.flow.start('id');
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toMatchObject({
      options: { deviceInfo: { walletSupport: true } },
    });
  });

  it.each([
    [true, true],
    [false, false],
    [undefined, false],
  ])(
    'should send the native app wallet flag %p as wallet support %p',
    async (hostWallet, expected) => {
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(flowResponse));
      global.fetch = mockFetch;
      Object.defineProperty(window, 'DigitalCredential', {
        value: class {},
        configurable: true,
      });
      Object.defineProperty(navigator, 'credentials', {
        value: { get: jest.fn() },
        configurable: true,
      });
      (window as any).descopeBridge = { hostInfo: { wallet: hostWallet } };
      const sdk = createSdk({ projectId: 'pid' });
      await sdk.flow.start('id');
      expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toMatchObject({
        options: { deviceInfo: { walletSupport: expected } },
      });
    },
  );

  it('should send custom redirectUrl on start call if provided', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid' });
    await sdk.flow.start('id', { redirectUrl: 'http://custom.redirect' });

    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toMatchObject({
      options: {
        redirectUrl: 'http://custom.redirect',
        startOptionsVersion: 1,
      },
      flowId: 'id',
    });
  });

  it('should send tenant in start option if provided', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid' });
    await sdk.flow.start('id', { tenant: 'yo', preview: true });
    expect(mockFetch).toBeCalledWith(
      'https://api.descope.com/v1/flow/start',
      expect.any(Object),
    );
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toMatchObject({
      options: {
        tenant: 'yo',
        preview: true,
      },
    });
  });

  it('should send oidcResource in start option if provided', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid' });
    await sdk.flow.start('id', { oidcResource: 'https://api.example.com' });
    expect(mockFetch).toBeCalledWith(
      'https://api.descope.com/v1/flow/start',
      expect.any(Object),
    );
    expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toMatchObject({
      options: {
        oidcResource: 'https://api.example.com',
        startOptionsVersion: 1,
      },
    });
  });

  it('should set dcs and dcr query params to false on refresh when the refresh and session token do not exist', async () => {
    localStorage.removeItem('DS'); // no session token
    localStorage.removeItem('DSR'); // no refresh token

    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid' });
    await sdk.refresh('token');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.descope.com/v1/auth/refresh?dcs=f&dcr=f',
      expect.any(Object),
    );
  });

  it('should set dcs query param to true on refresh when the refresh and session token exist', async () => {
    localStorage.setItem('DS', 'session-token-1'); // with session token
    localStorage.setItem('DSR', 'refresh-token-1'); // with refresh token

    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid' });
    await sdk.refresh('token');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.descope.com/v1/auth/refresh?dcs=t&dcr=t',
      expect.any(Object),
    );
  });

  it('should set dcs query param to true on refresh when the refresh and session token exist', async () => {
    localStorage.setItem('DS', 'session-token-1'); // with session token
    localStorage.removeItem('DSR'); // no refresh token

    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid' });
    await sdk.refresh('token');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.descope.com/v1/auth/refresh?dcs=t&dcr=f',
      expect.any(Object),
    );
  });

  it('should send external token when getExternalToken is passed', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    const getExternalTokenMock = jest.fn().mockResolvedValue('external-token');

    const sdk = createSdk({
      projectId: 'pid',
      getExternalToken: getExternalTokenMock,
    });
    await sdk.refresh('token');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.descope.com/v1/auth/refresh?dcs=f&dcr=f',
      expect.objectContaining({
        body: JSON.stringify({ externalToken: 'external-token' }),
      }),
    );
  });

  it('should not fail token when getExternalToken throws error', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(flowResponse));
    global.fetch = mockFetch;
    const getExternalTokenMock = jest
      .fn()
      .mockRejectedValue(new Error('error'));

    const sdk = createSdk({
      projectId: 'pid',
      getExternalToken: getExternalTokenMock,
    });
    await sdk.refresh('token');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.descope.com/v1/auth/refresh?dcs=f&dcr=f',
      expect.any(Object),
    );
  });

  it('should export constants', () => {
    expect(SESSION_TOKEN_KEY).toBeDefined();
    expect(REFRESH_TOKEN_KEY).toBeDefined();
  });

  describe('tryRefresh skip optimization', () => {
    const DSLI_KEY = 'DSLI';
    const LAST_USER_KEY = 'dls_last_user_login_id';

    beforeEach(() => {
      localStorage.removeItem(DSLI_KEY);
      localStorage.removeItem(LAST_USER_KEY);
    });

    afterEach(() => {
      setCustomStorage(undefined);
    });

    it('skips fetch and returns ok when neither DSLI nor lastUser is set', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(flowResponse));
      global.fetch = mockFetch;
      const sdk = createSdk({ projectId: 'pid' });
      const result = await sdk.refresh(undefined, true);
      expect(mockFetch).not.toHaveBeenCalled();
      expect(result).toEqual({ ok: true });
    });

    it('calls fetch when DSLI is set', async () => {
      localStorage.setItem(DSLI_KEY, '1');
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(flowResponse));
      global.fetch = mockFetch;
      const sdk = createSdk({ projectId: 'pid' });
      await sdk.refresh(undefined, true);
      expect(mockFetch).toHaveBeenCalled();
    });

    // A login on a sibling subdomain leaves no DSLI in this origin's
    // localStorage, only the backend's DSLI cookie on the shared domain
    it('calls fetch when only the DSLI marker cookie is set', async () => {
      document.cookie = 'DSLI=1';
      try {
        const mockFetch = jest
          .fn()
          .mockReturnValue(createMockReturnValue(flowResponse));
        global.fetch = mockFetch;
        const sdk = createSdk({ projectId: 'pid' });
        await sdk.refresh(undefined, true);
        expect(mockFetch).toHaveBeenCalled();
      } finally {
        document.cookie = 'DSLI=; max-age=0';
      }
    });

    it('calls fetch when only a readable refresh cookie is set', async () => {
      document.cookie = 'DSR=refresh-token';
      try {
        const mockFetch = jest
          .fn()
          .mockReturnValue(createMockReturnValue(flowResponse));
        global.fetch = mockFetch;
        const sdk = createSdk({ projectId: 'pid' });
        await sdk.refresh(undefined, true);
        expect(mockFetch).toHaveBeenCalled();
      } finally {
        document.cookie = 'DSR=; max-age=0';
      }
    });

    it('calls fetch when only the lastUser bootstrap key is set (DSLI absent)', async () => {
      localStorage.setItem(LAST_USER_KEY, 'someone@example.com');
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(flowResponse));
      global.fetch = mockFetch;
      const sdk = createSdk({ projectId: 'pid' });
      await sdk.refresh(undefined, true);
      expect(mockFetch).toHaveBeenCalled();
    });

    it('does not skip a regular refresh (tryRefresh=false) even with no indicator', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(flowResponse));
      global.fetch = mockFetch;
      const sdk = createSdk({ projectId: 'pid' });
      await sdk.refresh(undefined, false);
      expect(mockFetch).toHaveBeenCalled();
    });

    it('does not skip when tryRefresh is omitted (default behavior preserved)', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(flowResponse));
      global.fetch = mockFetch;
      const sdk = createSdk({ projectId: 'pid' });
      await sdk.refresh('token');
      expect(mockFetch).toHaveBeenCalled();
    });

    // Core customStorage regression: DSLI lives in real localStorage, so a
    // returning user is recognized (try-refresh runs) even though their
    // customStorage bag is empty on a fresh session — no wrong skip.
    it('calls fetch when DSLI is in real localStorage even with customStorage set', async () => {
      const bag = {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      };
      localStorage.setItem(DSLI_KEY, '1');
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(flowResponse));
      global.fetch = mockFetch;
      const sdk = createSdk({ projectId: 'pid', customStorage: bag });
      await sdk.refresh(undefined, true);
      expect(mockFetch).toHaveBeenCalled();
    });
  });
});
