import createSdk from '../src/index';
import { authInfo } from './mocks';
import { createMockReturnValue, getFutureSessionToken } from './testUtils';
import logger from '../src/enhancers/helpers/logger';
import { MAX_TIMEOUT, REFRESH_THRESHOLD } from '../src/constants';
import { jwtDecode } from 'jwt-decode';

jest.mock('../src/enhancers/helpers/logger', () => ({
  debug: jest.fn(),
  warn: jest.fn(),
}));

jest.mock('jwt-decode', () => {
  return {
    jwtDecode: jest.fn(),
  };
});

const mockFetch = jest.fn().mockReturnValueOnce(new Promise(() => {}));
global.fetch = mockFetch;

describe('autoRefresh', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (jwtDecode as jest.Mock).mockImplementation(
      jest.requireActual('jwt-decode').jwtDecode,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should refresh with the prefixed persisted token when storagePrefix is set', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes from now
    global.fetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionJwt: undefined,
        sessionExpiration,
      }),
    );

    const sdk = createSdk({
      projectId: 'pid',
      autoRefresh: true,
      persistTokens: true,
      storagePrefix: 'app.',
    });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');
    await new Promise(process.nextTick);

    // another tab rotated the persisted refresh token
    localStorage.setItem('app.DSR', 'rotated-by-other-tab');
    const timeoutFn = setTimeoutSpy.mock.calls.at(-1)[0];
    timeoutFn();

    expect(refreshSpy).toHaveBeenCalledWith('rotated-by-other-tab');
    localStorage.clear();
  });

  it('should refresh through the cross-tab lock', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const locks = {
      request: jest.fn((_name: string, cb: () => unknown) =>
        Promise.resolve().then(cb),
      ),
    };
    Object.defineProperty(navigator, 'locks', {
      value: locks,
      configurable: true,
    });
    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes from now
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionJwt: undefined,
        sessionExpiration,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({
      projectId: 'pid',
      autoRefresh: true,
      persistTokens: true,
    });
    await sdk.httpClient.get('1/2/3');
    await new Promise(process.nextTick);
    mockFetch.mockClear();

    const timeoutFn = setTimeoutSpy.mock.calls.at(-1)[0];
    timeoutFn();
    await new Promise(process.nextTick);

    expect(locks.request).toHaveBeenCalledWith(
      'descope-refresh-pid',
      expect.any(Function),
    );
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/v1/auth/refresh'),
      expect.anything(),
    );
    delete (navigator as any).locks;
    localStorage.clear();
  });

  it('should refresh token after interval when only session expiration was returned', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes from now
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionJwt: undefined,
        sessionExpiration,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    // ensure logger called
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching(/^Setting refresh timer for/),
    );
    loggerDebugMock.mockClear();

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    const timeoutFn = setTimeoutSpy.mock.calls[0][0];
    const timeoutTimer = setTimeoutSpy.mock.calls[0][1];

    // ensure refresh called with refresh token
    timeoutFn();
    expect(refreshSpy).toHaveBeenCalledWith(authInfo.refreshJwt);

    // check refresh called around 20 seconds before session token expiration
    const expectedTimer =
      (sessionExpiration - 20) * 1000 - new Date().getTime();
    expect(timeoutTimer).toBeGreaterThan(expectedTimer - 1000);
    expect(timeoutTimer).toBeLessThan(expectedTimer + 1000);

    // apply another mock and ensure timeout is being triggered
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(clearTimeoutSpy).toHaveBeenCalled();

    expect(loggerDebugMock).toHaveBeenCalledTimes(2);
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching('Refreshing session'),
    );
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching(/^Setting refresh timer for/),
    );
  });

  it('should refresh token when the session expires if the session expiration is too close', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');

    const sessionExpiration = Math.floor(Date.now() / 1000) + 30; // 30 seconds from now
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionJwt: undefined,
        sessionExpiration,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');
    await new Promise(process.nextTick);

    // refresh is scheduled for the session expiration itself, not 20 seconds before it
    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    const [timeoutFn, timeoutTimer] = setTimeoutSpy.mock.calls[0];
    expect(timeoutTimer).toBeGreaterThan(29 * 1000);
    expect(timeoutTimer).toBeLessThanOrEqual(30 * 1000);
    timeoutFn();
    expect(refreshSpy).toHaveBeenCalledWith(authInfo.refreshJwt);

    // a session that is already expired (e.g. client clock is ahead of the server) is still
    // refreshed no sooner than the threshold, so the same response cannot cause a tight loop
    mockFetch.mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionJwt: undefined,
        sessionExpiration: Math.floor(Date.now() / 1000) - 10,
      }),
    );
    await sdk.httpClient.get('1/2/3');
    await new Promise(process.nextTick);
    expect(setTimeoutSpy).toHaveBeenCalledTimes(2);
    expect(setTimeoutSpy.mock.calls[1][1]).toBe(REFRESH_THRESHOLD);

    // invalidate this sdk so its visibilitychange listener (expired session) does not interfere with later tests
    const unauthMock = {
      clone: () => unauthMock,
      ok: false,
      status: 401,
      text: () => Promise.resolve('{}'),
      url: new URL('http://example.com'),
      headers: new Headers(),
    };
    mockFetch.mockReturnValue(unauthMock);
    await sdk.httpClient.get('/v1/auth/refresh');
  });

  it('should refresh token after interval if only sessionToken was returned', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes from now
    const sessionJwt = getFutureSessionToken(10 * 60);
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration: undefined,
        sessionJwt,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    // ensure logger called
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching(/^Setting refresh timer for/),
    );
    loggerDebugMock.mockClear();

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    const timeoutFn = setTimeoutSpy.mock.calls[0][0];
    const timeoutTimer = setTimeoutSpy.mock.calls[0][1];

    // ensure refresh called with refresh token
    timeoutFn();
    expect(refreshSpy).toHaveBeenCalledWith(authInfo.refreshJwt);

    // check refresh called around 20 seconds before session token expiration
    const expectedTimer =
      (sessionExpiration - 20) * 1000 - new Date().getTime();
    expect(timeoutTimer).toBeGreaterThan(expectedTimer - 1000);
    expect(timeoutTimer).toBeLessThan(expectedTimer + 1000);

    // apply another mock and ensure timeout is being triggered
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(clearTimeoutSpy).toHaveBeenCalled();

    expect(loggerDebugMock).toHaveBeenCalledTimes(3);
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching('Refreshing session'),
    );
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching(/^Setting refresh timer for/),
    );
  });

  it('should refresh token with token from storage', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes from now

    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({
      projectId: 'pid',
      autoRefresh: true,
      persistTokens: true,
    });
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    const timeoutFn = setTimeoutSpy.mock.calls[0][0];

    // set localStorage to a certain DSR (refresh token) value
    localStorage.setItem('DSR', 'refresh-token-1');

    // ensure refresh called with refresh token from storage
    timeoutFn();

    // get last call and ensure it has the correct Authorization header
    const lastCall = mockFetch.mock.calls[mockFetch.mock.calls.length - 1];
    expect(lastCall).toBeTruthy();

    const lastCallOptions = lastCall[1];
    expect(lastCallOptions).toBeTruthy();

    const headers = lastCallOptions.headers;
    expect(headers).toBeTruthy();

    const authorization = headers.get('Authorization');
    expect(authorization).toBe('Bearer pid:refresh-token-1');
  });

  it('should clear all timers when logout is called', async () => {
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    clearTimeoutSpy.mockClear();
    loggerDebugMock.mockClear();

    await sdk.logout();

    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(loggerDebugMock).toHaveBeenCalledWith('Clearing all timers');
  });

  it('should clear timer when receive 401', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const unauthMock = {
      clone: () => unauthMock,
      status: 401,
      text: () => Promise.resolve(JSON.stringify(unauthMock)),
      url: new URL('http://example.com'),
      headers: new Headers(),
    };

    const mockFetch = jest.fn().mockReturnValue(unauthMock);
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    // Use an auth route that should trigger unauthenticated behavior
    await sdk.httpClient.get('/v1/auth/refresh');

    expect(setTimeoutSpy).not.toHaveBeenCalled();
    // ensure logger
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching('Session invalidated, canceling all timers'),
    );
  });

  it('should clear timer when /refresh call fails', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
    const failedMock = {
      clone: () => failedMock,
      ok: false,
      status: 400,
      text: () => Promise.resolve(JSON.stringify({})),
      url: new URL('http://example.com'),
      headers: new Headers(),
    };

    const mockFetch = jest
      .fn()
      .mockReturnValueOnce(
        createMockReturnValue({ ...authInfo, sessionExpiration }),
      )
      .mockReturnValueOnce(failedMock);
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);
    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    loggerDebugMock.mockClear();

    // Failed /refresh call should clear timers
    await sdk.httpClient.get('/v1/auth/refresh');

    expect(clearTimeoutSpy).toHaveBeenCalled();
    expect(loggerDebugMock).toHaveBeenCalledWith(
      'Session invalidated, canceling all timers',
    );
  });

  it('should NOT clear timer when other routes fail (e.g., OTP verify)', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
    const failedOtpMock = {
      clone: () => failedOtpMock,
      ok: false,
      status: 401,
      text: () => Promise.resolve(JSON.stringify({ error: 'Invalid OTP' })),
      url: new URL('http://example.com'),
      headers: new Headers(),
    };

    const mockFetch = jest
      .fn()
      .mockReturnValueOnce(
        createMockReturnValue({ ...authInfo, sessionExpiration }),
      )
      .mockReturnValueOnce(failedOtpMock);
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);
    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    clearTimeoutSpy.mockClear();
    loggerDebugMock.mockClear();

    // Failed OTP verify call should NOT clear timers
    await sdk.httpClient.get('/v1/auth/otp/verify');

    expect(clearTimeoutSpy).not.toHaveBeenCalled();
    expect(loggerDebugMock).not.toHaveBeenCalledWith(
      'Session invalidated, canceling all timers',
    );
  });

  it('should NOT clear timer when 5xx server error occurs on session validation route', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
    const serverErrorMock = {
      clone: () => serverErrorMock,
      ok: false,
      status: 500,
      text: () =>
        Promise.resolve(JSON.stringify({ error: 'Internal Server Error' })),
      url: new URL('http://example.com'),
      headers: new Headers(),
    };

    const mockFetch = jest
      .fn()
      .mockReturnValueOnce(
        createMockReturnValue({ ...authInfo, sessionExpiration }),
      )
      .mockReturnValueOnce(serverErrorMock);
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);
    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    clearTimeoutSpy.mockClear();
    loggerDebugMock.mockClear();

    // 500 error on /refresh should NOT clear timers (only 4xx should)
    await sdk.httpClient.get('/v1/auth/refresh');

    expect(clearTimeoutSpy).not.toHaveBeenCalled();
    expect(loggerDebugMock).not.toHaveBeenCalledWith(
      'Session invalidated, canceling all timers',
    );
  });

  it('should not auto refresh when disabled (default value)', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(authInfo));
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid' });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).not.toHaveBeenCalled();
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(loggerDebugMock).not.toHaveBeenCalled();
  });

  it('markUserActive should log warning when autoRefresh is disabled', async () => {
    const loggerWarnMock = logger.warn as jest.Mock;

    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(authInfo));
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid' });

    expect(() => (sdk as any).markUserActive()).not.toThrow();
    expect(loggerWarnMock).toHaveBeenCalledWith(
      'markUserActive() called but has no effect',
    );
  });

  it('should not auto refresh when descopeBridge is set on window', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;
    const origWindow = window;

    // mock window object
    Object.defineProperty(global, 'window', {
      writable: true,
      configurable: true,
      value: {
        descopeBridge: {},
      },
    });

    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(authInfo));
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    global.window = origWindow;
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).not.toHaveBeenCalled();
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(loggerDebugMock).not.toHaveBeenCalled();
  });

  it('should not refresh token when visibilitychange event and there is no session', async () => {
    const loggerDebugMock = logger.debug as jest.Mock;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));

    await new Promise(process.nextTick);

    // trigger visibilitychange event and ensure refresh called
    const event = new Event('visibilitychange');
    document.dispatchEvent(event);
    expect(refreshSpy).not.toHaveBeenCalled();

    expect(loggerDebugMock).not.toHaveBeenCalledWith(
      'Expiration time passed, refreshing session',
    );
  });

  it('should refresh token when visibilitychange event and session expired', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) - 10 * 60; // 10 minutes ago now
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    // trigger visibilitychange event and ensure refresh called
    const event = new Event('visibilitychange');
    document.dispatchEvent(event);
    expect(refreshSpy).toHaveBeenCalledWith(authInfo.refreshJwt);

    expect(loggerDebugMock).toHaveBeenCalledWith(
      'Expiration time passed, refreshing session',
    );
    loggerDebugMock.mockClear();
  });

  it('should not refresh token on visibilitychange after refresh failed', async () => {
    const sessionExpiration = Math.floor(Date.now() / 1000) - 10 * 60; // 10 minutes ago now
    const unauthMock = {
      clone: () => unauthMock,
      ok: false,
      status: 401,
      text: () => Promise.resolve(JSON.stringify({})),
      url: new URL('http://example.com'),
      headers: new Headers(),
    };
    const mockFetch = jest
      .fn()
      .mockReturnValueOnce(
        createMockReturnValue({
          ...authInfo,
          sessionExpiration,
        }),
      )
      .mockReturnValue(unauthMock);
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');
    // refresh token is no longer valid, refresh fails
    await sdk.httpClient.get('/v1/auth/refresh');

    await new Promise(process.nextTick);

    document.dispatchEvent(new Event('visibilitychange'));
    document.dispatchEvent(new Event('visibilitychange'));
    expect(refreshSpy).not.toHaveBeenCalled();
  });

  it('should handle a case where jwt decoding fail', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const mockFetch = jest
      .fn()
      .mockReturnValue(
        createMockReturnValue({ ...authInfo, sessionExpiration: undefined }),
      );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));

    // mock 'jwt-decode' to throw an error
    (jwtDecode as jest.Mock).mockImplementationOnce(() => {
      throw new Error('Invalid token');
    });

    await sdk.httpClient.get('1/2/3');

    // ensure logger called
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /^Could not extract expiration time from session token/,
      ),
    );
    // ensure refresh not called
    expect(refreshSpy).not.toBeCalled();

    // ensure setTimeout is not called
    expect(setTimeoutSpy).not.toBeCalled();
  });

  it('should refresh token when visibilitychange event and session is not expired', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');

    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration: undefined,
        sessionJwt: getFutureSessionToken(),
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);

    // trigger visibilitychange event and ensure refresh called
    const event = new Event('visibilitychange');
    document.dispatchEvent(event);
    expect(refreshSpy).not.toBeCalled();
  });

  it('should refresh token with max timeout if session token is too large', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const authInfoWith1MonthExpiration = {
      ...authInfo,
      sessionExpiration: undefined,
      sessionJwt: getFutureSessionToken(30 * 24 * 60 * 60 * 1000),
    };
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(authInfoWith1MonthExpiration));
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    await sdk.httpClient.get('1/2/3');

    const timeoutTimer = setTimeoutSpy.mock.calls[0][1];
    expect(timeoutTimer).toBe(MAX_TIMEOUT);
    // ensure logger called
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching(/^Timeout is too large/),
    );
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching(/^Setting refresh timer for/),
    );
    loggerDebugMock.mockClear();
  });

  it('should use nextRefreshSeconds from server response when provided', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes from now
    const nextRefreshSeconds = 120; // Server says refresh in 2 minutes
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration,
        nextRefreshSeconds,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    const timeoutTimer = setTimeoutSpy.mock.calls[0][1];

    // Should use nextRefreshSeconds (120s = 120000ms) instead of session expiration
    expect(timeoutTimer).toBe(nextRefreshSeconds * 1000);

    // Ensure logger indicates server-provided value was used
    expect(loggerDebugMock).toHaveBeenCalledWith(
      `Using provided nextRefreshSeconds: ${nextRefreshSeconds}s`,
    );
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching(/^Setting refresh timer for/),
    );
  });

  it('should fallback to session expiration when nextRefreshSeconds is not provided', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes from now
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration,
        // nextRefreshSeconds not provided
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    const timeoutTimer = setTimeoutSpy.mock.calls[0][1];

    // Should use session expiration minus threshold (20 seconds)
    const expectedTimer =
      (sessionExpiration - 20) * 1000 - new Date().getTime();
    expect(timeoutTimer).toBeGreaterThan(expectedTimer - 1000);
    expect(timeoutTimer).toBeLessThan(expectedTimer + 1000);

    // Ensure logger does not mention server-provided value
    expect(loggerDebugMock).not.toHaveBeenCalledWith(
      expect.stringMatching(/^Using provided nextRefreshSeconds/),
    );
  });

  it('should cap nextRefreshSeconds to MAX_TIMEOUT if too large', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
    const nextRefreshSeconds = 30 * 24 * 60 * 60; // 30 days in seconds (way too large)
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration,
        nextRefreshSeconds,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    const timeoutTimer = setTimeoutSpy.mock.calls[0][1];

    // Should be capped to MAX_TIMEOUT
    expect(timeoutTimer).toBe(MAX_TIMEOUT);

    // Ensure logger indicates timeout was capped
    expect(loggerDebugMock).toHaveBeenCalledWith(
      expect.stringMatching(/^Timeout is too large/),
    );
  });

  describe('customActivityTracking mode', () => {
    beforeEach(() => {
      localStorage.clear();
    });

    it('should log activity-based refresh enabled when customActivityTracking is true', () => {
      const loggerDebugMock = logger.debug as jest.Mock;
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      createSdk({
        projectId: 'pid',
        autoRefresh: { customActivityTracking: true },
      });

      expect(loggerDebugMock).toHaveBeenCalledWith(
        'Activity-based refresh enabled',
      );
    });

    it('should skip refresh when user is idle when timer fires and nextRefreshSeconds is present', async () => {
      const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
      const loggerDebugMock = logger.debug as jest.Mock;

      const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
      const nextRefreshSeconds = 120;
      const mockFetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          ...authInfo,
          sessionExpiration,
          nextRefreshSeconds,
        }),
      );
      global.fetch = mockFetch;

      const sdk = createSdk({
        projectId: 'pid',
        autoRefresh: { customActivityTracking: true },
      });
      const refreshSpy = jest
        .spyOn(sdk, 'refresh')
        .mockReturnValue(new Promise(() => {}));
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
      const timeoutFn = setTimeoutSpy.mock.calls[0][0];

      // Timer fires but user has been idle (activity was reset when session was received)
      timeoutFn();

      expect(refreshSpy).not.toHaveBeenCalled();
      expect(loggerDebugMock).toHaveBeenCalledWith(
        'Skipping refresh due to timer - user is idle',
      );
    });

    it('should refresh unconditionally when customActivityTracking is set but nextRefreshSeconds is absent', async () => {
      const setTimeoutSpy = jest.spyOn(global, 'setTimeout');

      const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
      const mockFetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          ...authInfo,
          sessionExpiration,
          // no nextRefreshSeconds
        }),
      );
      global.fetch = mockFetch;

      const sdk = createSdk({
        projectId: 'pid',
        autoRefresh: { customActivityTracking: true },
      });
      const refreshSpy = jest
        .spyOn(sdk, 'refresh')
        .mockReturnValue(new Promise(() => {}));
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
      const timeoutFn = setTimeoutSpy.mock.calls[0][0];

      // Timer fires — activity check is skipped because no nextRefreshSeconds
      timeoutFn();

      expect(refreshSpy).toHaveBeenCalledWith(authInfo.refreshJwt);
    });

    it('should trigger refresh when markUserActive is called after idle skip', async () => {
      const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
      const loggerDebugMock = logger.debug as jest.Mock;

      const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
      const nextRefreshSeconds = 120;
      const mockFetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          ...authInfo,
          sessionExpiration,
          nextRefreshSeconds,
        }),
      );
      global.fetch = mockFetch;

      const sdk = createSdk({
        projectId: 'pid',
        autoRefresh: { customActivityTracking: true },
      });
      const refreshSpy = jest
        .spyOn(sdk, 'refresh')
        .mockReturnValue(new Promise(() => {}));
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      const timeoutFn = setTimeoutSpy.mock.calls[0][0];

      // Timer fires - user is idle, refresh skipped
      timeoutFn();
      expect(refreshSpy).not.toHaveBeenCalled();

      // User becomes active
      (sdk as any).markUserActive();

      // Catch-up refresh should be triggered
      expect(refreshSpy).toHaveBeenCalledWith(authInfo.refreshJwt);
      expect(loggerDebugMock).toHaveBeenCalledWith(
        'User became active after skipped refresh, triggering refresh',
      );
    });

    it('should NOT trigger catch-up refresh when markUserActive is called without prior skip', async () => {
      const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
      const nextRefreshSeconds = 120;
      const mockFetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          ...authInfo,
          sessionExpiration,
          nextRefreshSeconds,
        }),
      );
      global.fetch = mockFetch;

      const sdk = createSdk({
        projectId: 'pid',
        autoRefresh: { customActivityTracking: true },
      });
      const refreshSpy = jest
        .spyOn(sdk, 'refresh')
        .mockReturnValue(new Promise(() => {}));
      await sdk.httpClient.get('1/2/3');

      // Mark active before timer fires (user is active during the session period)
      (sdk as any).markUserActive();

      // No catch-up refresh should be triggered since no refresh was skipped
      expect(refreshSpy).not.toHaveBeenCalled();
    });

    it('should proceed with refresh when timer fires after user marked active', async () => {
      const setTimeoutSpy = jest.spyOn(global, 'setTimeout');

      const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
      const nextRefreshSeconds = 120;
      const mockFetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          ...authInfo,
          sessionExpiration,
          nextRefreshSeconds,
        }),
      );
      global.fetch = mockFetch;

      const sdk = createSdk({
        projectId: 'pid',
        autoRefresh: { customActivityTracking: true },
      });
      const refreshSpy = jest
        .spyOn(sdk, 'refresh')
        .mockReturnValue(new Promise(() => {}));
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      const timeoutFn = setTimeoutSpy.mock.calls[0][0];

      // User marks active before timer fires
      (sdk as any).markUserActive();

      // Timer fires - user was active, refresh should proceed
      timeoutFn();

      expect(refreshSpy).toHaveBeenCalledWith(authInfo.refreshJwt);
    });

    it('markUserActive should log warning when customActivityTracking is not set', async () => {
      const loggerWarnMock = logger.warn as jest.Mock;
      const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
      const mockFetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          ...authInfo,
          sessionExpiration,
        }),
      );
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
      const refreshSpy = jest
        .spyOn(sdk, 'refresh')
        .mockReturnValue(new Promise(() => {}));
      await sdk.httpClient.get('1/2/3');

      // markUserActive should log a warning and not trigger any refresh
      expect(() => (sdk as any).markUserActive()).not.toThrow();
      expect(loggerWarnMock).toHaveBeenCalledWith(
        'markUserActive() called but customActivityTracking is not enabled — this call has no effect',
      );
      expect(refreshSpy).not.toHaveBeenCalled();
    });

    it('should catch the catch-up refresh rejection without retrying on every activity', async () => {
      const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
      const loggerWarnMock = logger.warn as jest.Mock;

      const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
      global.fetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          ...authInfo,
          sessionExpiration,
          nextRefreshSeconds: 120,
        }),
      );

      const sdk = createSdk({
        projectId: 'pid',
        autoRefresh: { customActivityTracking: true },
      });
      const error = new TypeError('Failed to fetch');
      const refreshSpy = jest.spyOn(sdk, 'refresh').mockRejectedValue(error);
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      // timer fires while the user is idle - refresh is skipped
      const timeoutFn = setTimeoutSpy.mock.calls[0][0];
      timeoutFn();
      expect(refreshSpy).not.toHaveBeenCalled();

      // user becomes active, the catch-up refresh is attempted and fails offline
      (sdk as any).markUserActive();
      await new Promise(process.nextTick);

      expect(refreshSpy).toHaveBeenCalledTimes(1);
      expect(loggerWarnMock).toHaveBeenCalledWith(
        'Automatic session refresh failed',
        error,
      );

      // markUserActive is wired to every keystroke, so a failure must not re-trigger refreshes
      (sdk as any).markUserActive();
      (sdk as any).markUserActive();
      await new Promise(process.nextTick);

      expect(refreshSpy).toHaveBeenCalledTimes(1);
    });

    it('markUserActive should log debug when hasInactivityTimeout is false', async () => {
      const loggerDebugMock = logger.debug as jest.Mock;

      const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60;
      const mockFetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          ...authInfo,
          sessionExpiration,
          // no nextRefreshSeconds — hasInactivityTimeout will be false
        }),
      );
      global.fetch = mockFetch;

      const sdk = createSdk({
        projectId: 'pid',
        autoRefresh: { customActivityTracking: true },
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);
      loggerDebugMock.mockClear();

      // markUserActive called when server did not return nextRefreshSeconds
      (sdk as any).markUserActive();

      expect(loggerDebugMock).toHaveBeenCalledWith('markUserActive() called');
      expect(loggerDebugMock).toHaveBeenCalledWith(
        'markUserActive() called but server does not have inactivity timeout configured (no nextRefreshSeconds)',
      );
    });
  });

  it('should not refresh when timer fires and document is hidden', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerDebugMock = logger.debug as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes from now
    const mockFetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration,
      }),
    );
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
    const timeoutFn = setTimeoutSpy.mock.calls[0][0];

    // Mock document.visibilityState to be hidden
    Object.defineProperty(document, 'visibilityState', {
      value: 'hidden',
      writable: true,
      configurable: true,
    });

    // Trigger the timeout callback
    timeoutFn();

    // Ensure refresh was NOT called because document is hidden
    expect(refreshSpy).not.toHaveBeenCalled();
    expect(loggerDebugMock).toHaveBeenCalledWith(
      'Skipping refresh due to timer - document is hidden',
    );

    // Restore visibilityState
    Object.defineProperty(document, 'visibilityState', {
      value: 'visible',
      writable: true,
      configurable: true,
    });
  });

  it('should catch refresh rejection when the timer fires while offline', async () => {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    const loggerWarnMock = logger.warn as jest.Mock;

    const sessionExpiration = Math.floor(Date.now() / 1000) + 10 * 60; // 10 minutes from now
    global.fetch = jest.fn().mockReturnValue(
      createMockReturnValue({
        ...authInfo,
        sessionExpiration,
      }),
    );

    const sdk = createSdk({ projectId: 'pid', autoRefresh: true });
    const error = new TypeError('Failed to fetch');
    jest.spyOn(sdk, 'refresh').mockRejectedValue(error);
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    const timeoutFn = setTimeoutSpy.mock.calls[0][0];
    timeoutFn();

    await new Promise(process.nextTick);

    expect(loggerWarnMock).toHaveBeenCalledWith(
      'Automatic session refresh failed',
      error,
    );
  });
});
