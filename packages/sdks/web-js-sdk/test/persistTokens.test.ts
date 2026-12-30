import Cookies from 'js-cookie';
import {
  getIdToken,
  getSessionToken,
  getRefreshToken,
} from '../src/enhancers/withPersistTokens/helpers';
import createSdk from '../src/index';
import { authInfo, oidcAuthInfo } from './mocks';
import { createMockReturnValue } from './testUtils';

globalThis.Headers = class Headers {
  constructor(obj: object) {
    return Object.assign({}, obj);
  }
} as any;

const descopeHeaders = {
  'x-descope-sdk-name': 'web-js',
  'x-descope-sdk-version': global.BUILD_VERSION,
  'x-descope-sdk-session-id': expect.any(String),
  'x-descope-project-id': 'pid',
  'x-descope-protocol-version': '2',
};

const mockFetch = jest.fn().mockReturnValueOnce(new Promise(() => {}));
global.fetch = mockFetch;

jest.mock('js-cookie', () => ({
  set: jest.fn(),
  get: jest.fn(),
  remove: jest.fn(),
}));

describe('persistTokens', () => {
  afterEach(() => {
    localStorage.setItem('DSR', '');
  });
  it('should get refresh token from local storage', () => {
    const sdk = createSdk({ projectId: 'pid', persistTokens: true });
    localStorage.setItem('DSR', authInfo.refreshJwt);
    sdk.httpClient.get('1/2/3');

    expect(mockFetch).toHaveBeenCalledWith(`https://api.descope.com/1/2/3`, {
      body: undefined,
      headers: new Headers({
        Authorization: `Bearer pid:${authInfo.refreshJwt}`,
        ...descopeHeaders,
      }),
      method: 'GET',
      credentials: 'include',
    });

    expect(sdk.getRefreshToken()).toEqual(authInfo.refreshJwt);
  });

  it('warns once when a refresh token is persisted to localStorage by default', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    global.fetch = jest.fn().mockReturnValue(createMockReturnValue(authInfo));

    const sdk = createSdk({ projectId: 'pid', persistTokens: true });
    await sdk.httpClient.get('1/2/3');
    await sdk.httpClient.get('1/2/3');

    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledWith(
      'Refresh tokens stored in localStorage are accessible to JavaScript and can be stolen by an XSS attack. Configure your Descope project to issue HttpOnly refresh cookies to protect them.',
    );
    expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    warnSpy.mockRestore();
  });

  it('does not warn when a refresh token is persisted to a cookie', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    global.fetch = jest.fn().mockReturnValue(createMockReturnValue(authInfo));

    const sdk = createSdk({
      projectId: 'pid',
      persistTokens: true,
      refreshTokenViaCookie: true,
    });
    await sdk.httpClient.get('1/2/3');

    expect(warnSpy).not.toHaveBeenCalledWith(
      expect.stringContaining('Refresh tokens stored in localStorage'),
    );
    warnSpy.mockRestore();
  });

  describe('set session token via cookie', () => {
    beforeEach(() => {
      delete window.location;
    });

    it('should warn when session cookie secure=true but protocol is HTTP', async () => {
      window.location = {
        hostname: authInfo.cookieDomain,
        protocol: 'http:',
      } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(warnSpy).toHaveBeenCalledWith(
        "Session token cookie is configured with secure=true but the page is not using HTTPS. The cookie will not be set. To fix this, pass sessionTokenViaCookie: { secure: process.env['NODE_ENV'] !== 'development' }",
      );

      warnSpy.mockRestore();
    });

    it('should not warn when session cookie secure=true and protocol is HTTPS', async () => {
      window.location = {
        hostname: authInfo.cookieDomain,
        protocol: 'https:',
      } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(warnSpy).not.toHaveBeenCalledWith(
        expect.stringContaining('Session token cookie'),
      );

      warnSpy.mockRestore();
    });

    it('should not warn when session cookie secure=false and protocol is HTTP', async () => {
      window.location = {
        hostname: authInfo.cookieDomain,
        protocol: 'http:',
      } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: { secure: false },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(warnSpy).not.toHaveBeenCalledWith(
        expect.stringContaining('Session token cookie'),
      );

      warnSpy.mockRestore();
    });

    it('should set cookie domain when it is the same as current domain', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DS', authInfo.sessionJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
      expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    });

    it('should set cookie SameSite Lax when it is configured', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: { sameSite: 'Lax' },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DS', authInfo.sessionJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Lax',
        secure: true,
      });
      expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    });

    it('should set cookie secure as false it is configured to', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: { secure: false },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DS', authInfo.sessionJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: false,
      });
      expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    });

    it('should set cookie to both SameSite Lax and secure as false when they are configured', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: { sameSite: 'Lax', secure: false },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DS', authInfo.sessionJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Lax',
        secure: false,
      });
      expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    });

    it('should set cookie domain when it is the a parent of cookie domain', async () => {
      window.location = { hostname: `app.${authInfo.cookieDomain}` } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DS', authInfo.sessionJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
    });

    it('should not set cookie domain when it does not match parent of cookie domain', async () => {
      window.location = { hostname: `another.com` } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DS', authInfo.sessionJwt, {
        path: authInfo.cookiePath,
        // domain is undefined
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
    });

    it('should set cookie with custom cookieName when configured', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: { cookieName: 'CUSTOM_DS' },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('CUSTOM_DS', authInfo.sessionJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
      expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    });

    it('should set cookie with custom domain when configured', async () => {
      window.location = { hostname: 'app.custom.example.com' } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: { domain: 'custom.example.com' },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DS', authInfo.sessionJwt, {
        path: authInfo.cookiePath,
        domain: 'custom.example.com',
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
      expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    });

    it('should keep an ML-DSA session token in local storage instead of a cookie', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;
      const b64url = (s: string) =>
        btoa(s).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
      // ML-DSA-44 tokens are ~3.5 KB, mostly signature
      const mlDsaJwt = [
        b64url(JSON.stringify({ alg: 'ML-DSA-44', kid: 'k', typ: 'JWT' })),
        authInfo.sessionJwt.split('.')[1],
        'A'.repeat(3227),
      ].join('.');
      const mlDsaAuthInfo = { ...authInfo, sessionJwt: mlDsaJwt };

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(mlDsaAuthInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');
      const removeMock = jest.spyOn(Cookies, 'remove');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).not.toHaveBeenCalledWith(
        'DS',
        mlDsaJwt,
        expect.anything(),
      );
      expect(removeMock).toHaveBeenCalledWith('DS', {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
      });
      expect(localStorage.getItem('DS')).toEqual(mlDsaJwt);
      expect(sdk.getSessionToken()).toEqual(mlDsaJwt);
      expect(sdk.getSessionToken()).toHaveLength(mlDsaJwt.length);

      // refresh keeps using the refresh token
      await sdk.refresh();
      expect(mockFetch).toHaveBeenLastCalledWith(
        expect.stringContaining('/v1/auth/refresh'),
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: `Bearer pid:${authInfo.refreshJwt}`,
          }),
        }),
      );

      localStorage.removeItem('DS');
    });

    it('should clear a session token left in local storage when storing a classical one in a cookie', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;
      localStorage.setItem('DS', 'stale');

      global.fetch = jest.fn().mockReturnValue(createMockReturnValue(authInfo));

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(localStorage.getItem('DS')).toBeNull();
    });
  });

  describe('set refresh token via cookie', () => {
    beforeEach(() => {
      delete window.location;
    });

    it('should warn when refresh cookie secure=true but protocol is HTTP', async () => {
      window.location = {
        hostname: authInfo.cookieDomain,
        protocol: 'http:',
      } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(warnSpy).toHaveBeenCalledWith(
        "Refresh token cookie is configured with secure=true but the page is not using HTTPS. The cookie will not be set. To fix this, pass refreshTokenViaCookie: { secure: process.env['NODE_ENV'] !== 'development' }",
      );

      warnSpy.mockRestore();
    });

    it('should not warn when refresh cookie secure=true and protocol is HTTPS', async () => {
      window.location = {
        hostname: authInfo.cookieDomain,
        protocol: 'https:',
      } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(warnSpy).not.toHaveBeenCalled();

      warnSpy.mockRestore();
    });

    it('should not warn when refresh cookie secure=false and protocol is HTTP', async () => {
      window.location = {
        hostname: authInfo.cookieDomain,
        protocol: 'http:',
      } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: { secure: false },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(warnSpy).not.toHaveBeenCalled();

      warnSpy.mockRestore();
    });

    it('should set refresh token cookie when refreshTokenViaCookie is true', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
      expect(localStorage.getItem('DSR')).toBeFalsy();
      expect(localStorage.getItem('DS')).toEqual(authInfo.sessionJwt);
    });

    it('should set refresh cookie SameSite Lax when configured', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: { sameSite: 'Lax' },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Lax',
        secure: true,
      });
      expect(localStorage.getItem('DSR')).toBeFalsy();
    });

    it('should set refresh cookie secure as false when configured', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: { secure: false },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: false,
      });
      expect(localStorage.getItem('DSR')).toBeFalsy();
    });

    it('should set refresh cookie to both SameSite Lax and secure as false when configured', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: { sameSite: 'Lax', secure: false },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Lax',
        secure: false,
      });
      expect(localStorage.getItem('DSR')).toBeFalsy();
    });

    it('should set refresh cookie domain when it is a parent of cookie domain', async () => {
      window.location = { hostname: `app.${authInfo.cookieDomain}` } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
    });

    it('should not set refresh cookie domain when it does not match parent of cookie domain', async () => {
      window.location = { hostname: `another.com` } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: undefined,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
    });

    it('should set refresh cookie with custom cookieName when configured', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: { cookieName: 'CUSTOM_DSR' },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('CUSTOM_DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
      expect(localStorage.getItem('DSR')).toBeFalsy();
    });

    it('should set refresh cookie with custom domain when configured', async () => {
      window.location = { hostname: 'app.custom.example.com' } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: { domain: 'custom.example.com' },
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: 'custom.example.com',
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
      expect(localStorage.getItem('DSR')).toBeFalsy();
    });

    it('should work with both session and refresh tokens via cookie', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        sessionTokenViaCookie: true,
        refreshTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DS', authInfo.sessionJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
      expect(setMock).toHaveBeenCalledWith('DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
      // Verify refresh token is not in localStorage
      expect(localStorage.getItem('DSR')).toBeFalsy();
      // Note: Session token cleanup from localStorage when switching to cookie
      // is not implemented, so we don't check it here
    });

    it('should clear localStorage refresh token when switching to cookie', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      // First set refresh token in localStorage
      localStorage.setItem('DSR', 'old-refresh-token');

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: true,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).toHaveBeenCalledWith('DSR', authInfo.refreshJwt, {
        path: authInfo.cookiePath,
        domain: authInfo.cookieDomain,
        expires: new Date(authInfo.cookieExpiration * 1000),
        sameSite: 'Strict',
        secure: true,
      });
      // Verify localStorage was cleared
      expect(localStorage.getItem('DSR')).toBeFalsy();
    });

    it('should remove refresh cookie when refreshTokenViaCookie is false', async () => {
      window.location = { hostname: authInfo.cookieDomain } as any;

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const removeMock = jest.spyOn(Cookies, 'remove');

      const sdk = createSdk({
        projectId: 'pid',
        refreshTokenViaCookie: false,
        persistTokens: true,
      });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(removeMock).toHaveBeenCalledWith('DSR');
      expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    });
  });

  it('should not set refresh if persistTokens is configured to false', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(authInfo));
    global.fetch = mockFetch;

    const sdk = createSdk({
      projectId: 'pid',
      autoRefresh: false,
      persistTokens: true,
    });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(localStorage.getItem('DSR')).toBeTruthy();
    expect(refreshSpy).not.toHaveBeenCalled();
  });

  it('should not set refresh if persistTokens is configured to false with prefix', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(authInfo));
    global.fetch = mockFetch;

    const sdk = createSdk({
      projectId: 'pid',
      autoRefresh: false,
      persistTokens: true,
      storagePrefix: 'test.',
    });
    const refreshSpy = jest
      .spyOn(sdk, 'refresh')
      .mockReturnValue(new Promise(() => {}));
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(localStorage.getItem('test.DSR')).toBeTruthy();
    expect(refreshSpy).not.toHaveBeenCalled();
  });

  it('should not set storage if persistTokens is configured to false', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(authInfo));
    global.fetch = mockFetch;

    const sdk = createSdk({ projectId: 'pid', persistTokens: false });
    await sdk.httpClient.get('1/2/3');

    const setMock = Cookies.set as jest.Mock;
    expect(setMock).not.toHaveBeenCalled();
  });

  it('should set cookie domain when it is the same as current domain', async () => {
    const mockFetch = jest
      .fn()
      .mockReturnValue(createMockReturnValue(oidcAuthInfo));
    global.fetch = mockFetch;

    const sdk = createSdk({
      projectId: 'pid',
      persistTokens: true,
    });
    await sdk.httpClient.get('1/2/3');

    await new Promise(process.nextTick);

    expect(localStorage.getItem('DSI')).toEqual(oidcAuthInfo.id_token);
  });

  it('should clear tokens when /refresh call fails', async () => {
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
      .mockReturnValueOnce(createMockReturnValue(authInfo))
      .mockReturnValueOnce(failedMock);
    global.fetch = mockFetch;

    const sdk = createSdk({
      projectId: 'pid',
      persistTokens: true,
    });

    // First call sets tokens
    await sdk.httpClient.get('1/2/3');
    await new Promise(process.nextTick);

    expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    expect(localStorage.getItem('DS')).toEqual(authInfo.sessionJwt);

    // Failed /refresh call should clear tokens
    await sdk.httpClient.get('/v1/auth/refresh');
    await new Promise(process.nextTick);

    expect(localStorage.getItem('DSR')).toBeFalsy();
    expect(localStorage.getItem('DS')).toBeFalsy();
  });

  it('should NOT clear tokens when other routes fail (e.g., OTP verify)', async () => {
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
      .mockReturnValueOnce(createMockReturnValue(authInfo))
      .mockReturnValueOnce(failedOtpMock);
    global.fetch = mockFetch;

    const sdk = createSdk({
      projectId: 'pid',
      persistTokens: true,
    });

    // First call sets tokens
    await sdk.httpClient.get('1/2/3');
    await new Promise(process.nextTick);

    expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    expect(localStorage.getItem('DS')).toEqual(authInfo.sessionJwt);

    // Failed OTP verify call should NOT clear tokens
    await sdk.httpClient.get('/v1/auth/otp/verify');
    await new Promise(process.nextTick);

    // Tokens should still be present
    expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    expect(localStorage.getItem('DS')).toEqual(authInfo.sessionJwt);
  });

  it('should NOT clear tokens when 5xx server error occurs on session validation route', async () => {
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
      .mockReturnValueOnce(createMockReturnValue(authInfo))
      .mockReturnValueOnce(serverErrorMock);
    global.fetch = mockFetch;

    const sdk = createSdk({
      projectId: 'pid',
      persistTokens: true,
    });

    // First call sets tokens
    await sdk.httpClient.get('1/2/3');
    await new Promise(process.nextTick);

    expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    expect(localStorage.getItem('DS')).toEqual(authInfo.sessionJwt);

    // 500 error on /refresh should NOT clear tokens (only 4xx should)
    await sdk.httpClient.get('/v1/auth/refresh');
    await new Promise(process.nextTick);

    // Tokens should still be present
    expect(localStorage.getItem('DSR')).toEqual(authInfo.refreshJwt);
    expect(localStorage.getItem('DS')).toEqual(authInfo.sessionJwt);
  });

  describe('getSessionToken', () => {
    it('should get session from from cookie', async () => {
      const getMock = Cookies.get as jest.Mock;
      getMock.mockReturnValue('session-1');
      expect(getSessionToken('test')).toEqual('session-1');
      expect(getMock).toHaveBeenCalledWith('DS');
    });

    it('should get session with custom cookie name from from cookie', async () => {
      const getMock = Cookies.get as jest.Mock;
      getMock.mockReturnValue('session-1');
      expect(getSessionToken('test', { cookieName: 'example' })).toEqual(
        'session-1',
      );
      expect(getMock).toHaveBeenCalledWith('example');
    });

    it('should get session from from local storage', async () => {
      const getMock = Cookies.get as jest.Mock;
      getMock.mockReturnValue('');
      localStorage.setItem('test.DS', 'session-1');

      expect(getSessionToken('test.')).toEqual('session-1');
    });

    it('afterRequest - should not set session token as cookie and refresh token to local storage when managing session token via cookie', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const setMock = jest.spyOn(Cookies, 'set');

      const sdk = createSdk({ projectId: 'pid', sessionTokenViaCookie: true });
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      expect(setMock).not.toHaveBeenCalled();
      expect(localStorage.getItem('DSR')).not.toEqual(authInfo.refreshJwt);
    });

    it('should clear tokens on on logout', async () => {
      localStorage.setItem('DSR', authInfo.refreshJwt);
      localStorage.setItem('DSI', 'id-token-1');
      // mock one response with auth info, and another one for logout
      const mockFetch = jest
        .fn()
        .mockReturnValueOnce(createMockReturnValue(authInfo))
        .mockReturnValue(createMockReturnValue({}));
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });

      // Call something to simulate auth info
      await sdk.httpClient.get('1/2/3');

      await sdk.logout(authInfo.refreshJwt);

      expect(localStorage.getItem('DSR')).toBeFalsy();
      expect(localStorage.getItem('DSI')).toBeFalsy();
      const removeMock = Cookies.remove as jest.Mock;
      expect(removeMock).toHaveBeenCalledWith('DS', undefined);
      expect(removeMock).toHaveBeenCalledWith('DSR', undefined);
    });

    it('should clear tokens on logout with custom domain when configured', async () => {
      window.location = { hostname: 'app.custom.example.com' } as any;
      const mockFetch = jest
        .fn()
        .mockReturnValueOnce(createMockReturnValue(authInfo))
        .mockReturnValue(createMockReturnValue({}));
      global.fetch = mockFetch;

      const sdk = createSdk({
        projectId: 'pid',
        persistTokens: true,
        sessionTokenViaCookie: { domain: 'custom.example.com' },
      });

      // Call something to simulate auth info
      await sdk.httpClient.get('1/2/3');

      await sdk.logout(authInfo.refreshJwt);

      expect(localStorage.getItem('DSR')).toBeFalsy();
      expect(localStorage.getItem('DSI')).toBeFalsy();
      const removeMock = Cookies.remove as jest.Mock;
      // Should be called with the exact same options that were used to set the cookie
      expect(removeMock).toHaveBeenCalledWith('DS', {
        path: authInfo.cookiePath,
        domain: 'custom.example.com',
      });
    });

    it('should clear tokens on logout even when not passing refresh token', async () => {
      localStorage.setItem('DSR', authInfo.refreshJwt);
      const mockFetch = jest.fn().mockReturnValue(createMockReturnValue({}));
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });
      await sdk.logout();

      expect(localStorage.getItem('DSR')).toBeFalsy();
      const removeMock = Cookies.remove as jest.Mock;
      expect(removeMock).toHaveBeenCalledWith('DS', undefined);
      expect(removeMock).toHaveBeenCalledWith('DSR', undefined);
    });

    it('should clear tokens on logoutAll even when not passing refresh token', async () => {
      localStorage.setItem('DSR', authInfo.refreshJwt);
      const mockFetch = jest.fn().mockReturnValue(createMockReturnValue({}));
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });
      await sdk.logoutAll();

      expect(localStorage.getItem('DSR')).toBeFalsy();
      const removeMock = Cookies.remove as jest.Mock;
      expect(removeMock).toHaveBeenCalledWith('DS', undefined);
      expect(removeMock).toHaveBeenCalledWith('DSR', undefined);
    });

    it.each(['logout', 'logoutAll'] as const)(
      'should send sso logout options, return the sso logout url and clear tokens on %s',
      async (method) => {
        localStorage.setItem('DSR', authInfo.refreshJwt);
        const mockFetch = jest.fn().mockReturnValue(
          createMockReturnValue({
            ssoLogoutUrl: 'https://idp.example.com/slo',
          }),
        );
        global.fetch = mockFetch;

        const sdk = createSdk({ projectId: 'pid', persistTokens: true });
        const res = await sdk[method](authInfo.refreshJwt, {
          ssoLogout: true,
          redirectUrl: 'https://app.example.com/signed-out',
        });

        expect(JSON.parse(mockFetch.mock.calls[0][1].body)).toEqual({
          ssoLogout: true,
          redirectUrl: 'https://app.example.com/signed-out',
        });
        expect(res.data?.ssoLogoutUrl).toBe('https://idp.example.com/slo');
        expect(localStorage.getItem('DSR')).toBeFalsy();
        const removeMock = Cookies.remove as jest.Mock;
        expect(removeMock).toHaveBeenCalledWith('DSR', undefined);
      },
    );

    it('should clear refresh token cookie on logout', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValueOnce(createMockReturnValue(authInfo))
        .mockReturnValue(createMockReturnValue({}));
      global.fetch = mockFetch;

      const removeMock = jest.spyOn(Cookies, 'remove');

      const sdk = createSdk({
        projectId: 'pid',
        persistTokens: true,
        refreshTokenViaCookie: true,
      });

      // Call something to simulate auth info
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      await sdk.logout();

      expect(removeMock).toHaveBeenCalledWith('DSR', {
        domain: undefined,
        path: authInfo.cookiePath,
      });
    });

    it('should clear custom refresh token cookie on logout', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValueOnce(createMockReturnValue(authInfo))
        .mockReturnValue(createMockReturnValue({}));
      global.fetch = mockFetch;

      const removeMock = jest.spyOn(Cookies, 'remove');

      const sdk = createSdk({
        projectId: 'pid',
        persistTokens: true,
        refreshTokenViaCookie: { cookieName: 'CUSTOM_REFRESH' },
      });

      // Call something to simulate auth info
      await sdk.httpClient.get('1/2/3');

      await new Promise(process.nextTick);

      await sdk.logout();

      expect(removeMock).toHaveBeenCalledWith('CUSTOM_REFRESH', {
        domain: undefined,
        path: authInfo.cookiePath,
      });
    });

    it('should not log a warning when not running in the browser', () => {
      const warnSpy = jest.spyOn(console, 'warn');

      const origWindow = window;
      Object.defineProperty(global, 'window', {
        value: undefined,
        writable: true,
        configurable: true,
      });

      jest.resetModules();

      const createSdk = require('../src').default;

      createSdk({ projectId: 'pid', persistTokens: true });

      global.window = origWindow;

      jest.resetModules();

      expect(warnSpy).not.toHaveBeenCalled();
    });
  });

  describe('getRefreshToken', () => {
    it('should get refresh token from cookie', async () => {
      const getMock = Cookies.get as jest.Mock;
      getMock.mockReturnValue('refresh-1');
      expect(getRefreshToken('test')).toEqual('refresh-1');
      expect(getMock).toHaveBeenCalledWith('DSR');
    });

    it('should get refresh token with custom cookie name from cookie', async () => {
      const getMock = Cookies.get as jest.Mock;
      getMock.mockReturnValue('refresh-1');
      expect(getRefreshToken('test', { cookieName: 'CUSTOM_DSR' })).toEqual(
        'refresh-1',
      );
      expect(getMock).toHaveBeenCalledWith('CUSTOM_DSR');
    });

    it('should get refresh token from local storage when not in cookie', async () => {
      const getMock = Cookies.get as jest.Mock;
      getMock.mockReturnValue('');
      localStorage.setItem('test.DSR', 'refresh-1');

      expect(getRefreshToken('test.')).toEqual('refresh-1');
    });

    it('should prioritize cookie over localStorage', async () => {
      const getMock = Cookies.get as jest.Mock;
      getMock.mockReturnValue('refresh-from-cookie');
      localStorage.setItem('DSR', 'refresh-from-storage');

      expect(getRefreshToken()).toEqual('refresh-from-cookie');
    });
  });

  describe('getIdToken', () => {
    it('should get session from from local storage', async () => {
      localStorage.setItem('DSI', 'id-token-1');

      expect(getIdToken()).toEqual('id-token-1');
    });
  });

  describe('server-returned refresh cookie name (DSRCN)', () => {
    beforeEach(() => {
      localStorage.clear();
      jest.clearAllMocks();
    });

    it('should persist cookieName from authInfo to localStorage', async () => {
      const mockFetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          ...authInfo,
          cookieName: 'MY_SERVER_COOKIE',
        }),
      );
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });
      await sdk.httpClient.get('1/2/3');
      await new Promise(process.nextTick);

      expect(localStorage.getItem('DSRCN')).toEqual('MY_SERVER_COOKIE');
    });

    it('should persist cookieName from flow response authInfo to localStorage', async () => {
      const mockFetch = jest.fn().mockReturnValue(
        createMockReturnValue({
          authInfo: { ...authInfo, cookieName: 'FLOW_COOKIE' },
          status: 'completed',
        }),
      );
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });
      await sdk.httpClient.get('1/2/3');
      await new Promise(process.nextTick);

      expect(localStorage.getItem('DSRCN')).toEqual('FLOW_COOKIE');
    });

    it('should NOT persist DSRCN when cookieName is absent from authInfo', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue(authInfo));
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });
      await sdk.httpClient.get('1/2/3');
      await new Promise(process.nextTick);

      expect(localStorage.getItem('DSRCN')).toBeNull();
    });

    it('should NOT persist DSRCN when cookieName is an empty string', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValue(
          createMockReturnValue({ ...authInfo, cookieName: '' }),
        );
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });
      await sdk.httpClient.get('1/2/3');
      await new Promise(process.nextTick);

      expect(localStorage.getItem('DSRCN')).toBeNull();
    });

    it('should respect storagePrefix when persisting DSRCN', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValue(
          createMockReturnValue({ ...authInfo, cookieName: 'PREFIXED_COOKIE' }),
        );
      global.fetch = mockFetch;

      const sdk = createSdk({
        projectId: 'pid',
        persistTokens: true,
        storagePrefix: 'myapp.',
      });
      await sdk.httpClient.get('1/2/3');
      await new Promise(process.nextTick);

      expect(localStorage.getItem('myapp.DSRCN')).toEqual('PREFIXED_COOKIE');
      expect(localStorage.getItem('DSRCN')).toBeNull();
    });

    it('should send x-descope-refresh-cookie-name header on subsequent request using stored DSRCN', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValueOnce(
          createMockReturnValue({
            ...authInfo,
            cookieName: 'MY_SERVER_COOKIE',
          }),
        )
        .mockReturnValueOnce(new Promise(() => {}));
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });

      // First request: server returns cookieName
      await sdk.httpClient.get('1/2/3');
      await new Promise(process.nextTick);

      // Second request: should include x-descope-refresh-cookie-name header
      sdk.httpClient.get('4/5/6');

      expect(mockFetch).toHaveBeenNthCalledWith(
        2,
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'x-descope-refresh-cookie-name': 'MY_SERVER_COOKIE',
          }),
        }),
      );
    });

    it('should NOT send x-descope-refresh-cookie-name header from localStorage when SDK config refreshCookieName is set', async () => {
      // Pre-populate localStorage with a server-returned cookie name
      localStorage.setItem('DSRCN', 'SERVER_COOKIE');

      const mockFetch = jest.fn().mockReturnValue(new Promise(() => {}));
      global.fetch = mockFetch;

      const sdk = createSdk({
        projectId: 'pid',
        persistTokens: true,
        refreshCookieName: 'SDK_CONFIG_COOKIE',
      });

      sdk.httpClient.get('1/2/3');

      // SDK config value is set by createDescopeHeaders (core-sdk), not by the beforeRequest hook.
      // The hook should NOT override it with the localStorage value.
      const callHeaders = (mockFetch.mock.calls[0][1] as any).headers;
      expect(callHeaders['x-descope-refresh-cookie-name']).toEqual(
        'SDK_CONFIG_COOKIE',
      );
    });

    it('should clear DSRCN from localStorage on logout', async () => {
      localStorage.setItem('DSRCN', 'MY_SERVER_COOKIE');
      localStorage.setItem('DSR', authInfo.refreshJwt);

      const mockFetch = jest.fn().mockReturnValue(createMockReturnValue({}));
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });
      await sdk.logout();

      expect(localStorage.getItem('DSRCN')).toBeNull();
    });

    it('should clear DSRCN when a subsequent auth response has no cookieName', async () => {
      const mockFetch = jest
        .fn()
        .mockReturnValueOnce(
          createMockReturnValue({
            ...authInfo,
            cookieName: 'MY_SERVER_COOKIE',
          }),
        )
        .mockReturnValueOnce(
          createMockReturnValue(authInfo), // no cookieName
        );
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });

      // First call: sets DSRCN
      await sdk.httpClient.get('1/2/3');
      await new Promise(process.nextTick);
      expect(localStorage.getItem('DSRCN')).toEqual('MY_SERVER_COOKIE');

      // Second call: auth response without cookieName → should clear DSRCN
      await sdk.httpClient.get('4/5/6');
      await new Promise(process.nextTick);
      expect(localStorage.getItem('DSRCN')).toBeNull();
    });

    it('should NOT clear DSRCN for non-auth responses (no refreshJwt)', async () => {
      localStorage.setItem('DSRCN', 'MY_SERVER_COOKIE');

      const mockFetch = jest
        .fn()
        .mockReturnValue(createMockReturnValue({ someField: 'value' })); // no JWT fields
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });
      await sdk.httpClient.get('1/2/3');
      await new Promise(process.nextTick);

      expect(localStorage.getItem('DSRCN')).toEqual('MY_SERVER_COOKIE');
    });

    it('should clear DSRCN when session is invalidated (e.g. /refresh returns 4xx)', async () => {
      const failedMock = {
        clone: () => failedMock,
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
            cookieName: 'MY_SERVER_COOKIE',
          }),
        )
        .mockReturnValueOnce(failedMock);
      global.fetch = mockFetch;

      const sdk = createSdk({ projectId: 'pid', persistTokens: true });

      // First call: sets DSRCN
      await sdk.httpClient.get('1/2/3');
      await new Promise(process.nextTick);
      expect(localStorage.getItem('DSRCN')).toEqual('MY_SERVER_COOKIE');

      // Failed /refresh: should clear DSRCN
      await sdk.httpClient.get('/v1/auth/refresh');
      await new Promise(process.nextTick);
      expect(localStorage.getItem('DSRCN')).toBeNull();
    });
  });
});
