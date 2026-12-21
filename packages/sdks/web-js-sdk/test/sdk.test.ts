import createSdk, { REFRESH_TOKEN_KEY, SESSION_TOKEN_KEY } from '../src/index';
import { setCustomStorage } from '../src/enhancers/helpers';
import { flowResponse } from './mocks';
import { createMockReturnValue, getFutureSessionToken } from './testUtils';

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

describe('refresh serialization', () => {
  // minimal Web Locks mock: requests on the same name run one after the other
  const mockLocks = () => {
    const queues = new Map<string, Promise<unknown>>();
    const locks = {
      request: jest.fn((name: string, cb: () => unknown) => {
        const run = (queues.get(name) || Promise.resolve()).then(() => cb());
        queues.set(
          name,
          run.catch(() => {}),
        );
        return run;
      }),
    };
    Object.defineProperty(navigator, 'locks', {
      value: locks,
      configurable: true,
    });
    return locks;
  };

  const refreshResponse = (refreshJwt: string) =>
    createMockReturnValue({ sessionJwt: getFutureSessionToken(), refreshJwt });

  const sentToken = (call: any[]) => call[1].headers.get('Authorization');

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    delete (navigator as any).locks;
  });

  it('sends one request for concurrent refresh calls in the same tab', async () => {
    let resolveFetch: (value: unknown) => void;
    const mockFetch = jest.fn().mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid', persistTokens: true });

    const first = sdk.refresh('r1');
    const second = sdk.refresh('r1');
    resolveFetch(refreshResponse('r2'));

    expect(await first).toEqual(await second);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // a later refresh sends a new request
    mockFetch.mockReturnValue(refreshResponse('r3'));
    await sdk.refresh('r2');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('does not share an in-flight refresh with a call that has other arguments', async () => {
    const mockFetch = jest.fn().mockReturnValue(refreshResponse('r2'));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid', persistTokens: true });

    await Promise.all([sdk.refresh('token-a'), sdk.refresh('token-b')]);

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(sentToken(mockFetch.mock.calls[0])).toBe('Bearer pid:token-a');
    expect(sentToken(mockFetch.mock.calls[1])).toBe('Bearer pid:token-b');
  });

  it('serializes refreshes across tabs and sends the token rotated by the other tab', async () => {
    const locks = mockLocks();
    localStorage.setItem(`app.${REFRESH_TOKEN_KEY}`, 'r1');
    const mockFetch = jest
      .fn()
      .mockReturnValueOnce(refreshResponse('r2'))
      .mockReturnValueOnce(refreshResponse('r3'));
    global.fetch = mockFetch;
    // two sdk instances sharing storage stand in for two tabs
    const config = {
      projectId: 'pid',
      persistTokens: true,
      storagePrefix: 'app.',
    } as const;
    const tabA = createSdk(config);
    const tabB = createSdk(config);

    // both tabs read the same persisted token before refreshing
    await Promise.all([tabA.refresh('r1'), tabB.refresh('r1')]);

    expect(locks.request).toHaveBeenCalledWith(
      'descope-refresh-pid',
      expect.any(Function),
    );
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(sentToken(mockFetch.mock.calls[0])).toBe('Bearer pid:r1');
    expect(sentToken(mockFetch.mock.calls[1])).toBe('Bearer pid:r2');
    expect(localStorage.getItem(`app.${REFRESH_TOKEN_KEY}`)).toBe('r3');
  });

  it('lets waiting tabs through one at a time when a refresh hangs', async () => {
    jest.useFakeTimers();
    try {
      mockLocks();
      localStorage.setItem(`app.${REFRESH_TOKEN_KEY}`, 'r1');
      let resolveSecond: (value: unknown) => void;
      const mockFetch = jest
        .fn()
        // the first tab's refresh never returns
        .mockReturnValueOnce(new Promise(() => {}))
        .mockReturnValueOnce(
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
        )
        .mockReturnValueOnce(refreshResponse('r3'));
      global.fetch = mockFetch;
      const config = {
        projectId: 'pid',
        persistTokens: true,
        autoRefresh: false,
        storagePrefix: 'app.',
      } as const;
      const [tabA, tabB, tabC] = [
        createSdk(config),
        createSdk(config),
        createSdk(config),
      ];

      tabA.refresh('r1');
      tabB.refresh('r1');
      const third = tabC.refresh('r1');

      // waiting tabs do not give up on their own
      await jest.advanceTimersByTimeAsync(7 * 60 * 1000 - 1000);
      expect(mockFetch).toHaveBeenCalledTimes(1);

      // the stuck tab releases the lock and only the next tab goes through
      await jest.advanceTimersByTimeAsync(1000);
      expect(mockFetch).toHaveBeenCalledTimes(2);

      // the last tab waits for the second one and sends the token it rotated
      resolveSecond(refreshResponse('r2'));
      await third;
      expect(mockFetch).toHaveBeenCalledTimes(3);
      expect(sentToken(mockFetch.mock.calls[2])).toBe('Bearer pid:r2');
    } finally {
      jest.useRealTimers();
    }
  });

  it('waits for the rotated token when another tab rotated it but localStorage is not updated yet', async () => {
    const locks = mockLocks();
    // minimal IndexedDB mock: one store, requests and transactions complete on the next tick
    const rotations = new Map<string, unknown>();
    const request = (result?: unknown) => {
      const req: any = { result };
      setTimeout(() => req.onsuccess?.());
      return req;
    };
    const db = {
      createObjectStore: jest.fn(),
      close: jest.fn(),
      transaction: () => {
        const tx: any = {
          objectStore: () => ({
            get: (key: string) => request(rotations.get(key)),
            put: (value: unknown, key: string) => {
              rotations.set(key, value);
              return request();
            },
          }),
        };
        setTimeout(() => setTimeout(() => tx.oncomplete?.()));
        return tx;
      },
    };
    (global as any).indexedDB = { open: () => request(db) };
    try {
      localStorage.setItem(`app.${REFRESH_TOKEN_KEY}`, 'r1');
      const mockFetch = jest.fn().mockReturnValue(refreshResponse('r3'));
      global.fetch = mockFetch;
      const sdk = createSdk({
        projectId: 'pid',
        persistTokens: true,
        autoRefresh: false,
        storagePrefix: 'app.',
      });

      // another tab holds the lock while this tab asks to refresh
      let release: () => void;
      locks.request(
        'descope-refresh-pid',
        () => new Promise<void>((resolve) => (release = resolve)),
      );
      // let the other tab's lock callback run so it holds the lock
      await Promise.resolve();
      const refresh = sdk.refresh('r1');

      // the other tab rotated the token, but its localStorage write has not reached this tab yet
      const otherTabRotatedAt = Date.now() + 1;
      rotations.set('descope-refresh-pid', otherTabRotatedAt);
      release();
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(mockFetch).not.toHaveBeenCalled();

      // the write arrives
      localStorage.setItem(`app.${REFRESH_TOKEN_KEY}`, 'r2');
      window.dispatchEvent(new StorageEvent('storage'));
      await refresh;

      expect(sentToken(mockFetch.mock.calls[0])).toBe('Bearer pid:r2');
      // this tab marks its own rotation for the tabs behind it
      expect(rotations.get('descope-refresh-pid')).toBeGreaterThan(
        otherTabRotatedAt,
      );
    } finally {
      delete (global as any).indexedDB;
    }
  });

  it('refreshes when IndexedDB never settles', async () => {
    mockLocks();
    // an open request that never fires
    (global as any).indexedDB = { open: () => ({}) };
    try {
      localStorage.setItem(REFRESH_TOKEN_KEY, 'r1');
      const mockFetch = jest.fn().mockReturnValue(refreshResponse('r2'));
      global.fetch = mockFetch;
      const sdk = createSdk({
        projectId: 'pid',
        persistTokens: true,
        autoRefresh: false,
      });

      const res = await sdk.refresh('r1');

      expect(res.ok).toBe(true);
      expect(sentToken(mockFetch.mock.calls[0])).toBe('Bearer pid:r1');
    } finally {
      delete (global as any).indexedDB;
    }
  });

  it('keeps an explicit token that is not the persisted one', async () => {
    mockLocks();
    localStorage.setItem(REFRESH_TOKEN_KEY, 'r1');
    const mockFetch = jest.fn().mockReturnValue(refreshResponse('r2'));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid', persistTokens: true });

    await sdk.refresh('other-token');

    expect(sentToken(mockFetch.mock.calls[0])).toBe('Bearer pid:other-token');
  });

  it('refreshes without the lock when the lock cannot be acquired', async () => {
    Object.defineProperty(navigator, 'locks', {
      value: { request: jest.fn().mockRejectedValue(new Error('no lock')) },
      configurable: true,
    });
    const mockFetch = jest.fn().mockReturnValue(refreshResponse('r2'));
    global.fetch = mockFetch;
    const sdk = createSdk({ projectId: 'pid', persistTokens: true });

    const res = await sdk.refresh('r1');

    expect(res.ok).toBe(true);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
