// @ts-nocheck
import { apiPaths } from '../../src/constants';
import createSdk from '../../src/sdk';
import { mockHttpClient } from '../utils';

const sdk = createSdk(mockHttpClient);

const mockResponse = (json) => {
  mockHttpClient.post.mockResolvedValue({
    ok: true,
    json: () => json,
    clone: () => ({
      json: () => Promise.resolve(json),
    }),
    status: 200,
  });
};

const finishCases = [
  ['signIn', apiPaths.wallet.signIn.finish],
  ['enroll', apiPaths.wallet.enroll.finish],
  ['verify', apiPaths.wallet.verify.finish],
];

describe('wallet', () => {
  afterEach(() => {
    jest.clearAllMocks();
    mockHttpClient.reset();
  });

  describe('signIn', () => {
    describe('start', () => {
      it('should not throw an error when loginId is empty', () => {
        expect(() => sdk.wallet.signIn.start('', 'origin')).not.toThrow();
      });

      it('should throw an error when origin is not a string', () => {
        expect(() => sdk.wallet.signIn.start('loginId')).toThrow(
          '"origin" must be a string',
        );
      });

      it('should send the correct request', () => {
        mockResponse({ transactionId: 'tx' });

        sdk.wallet.signIn.start('loginId', 'origin', { mfa: true }, 'token');

        expect(mockHttpClient.post).toHaveBeenCalledWith(
          apiPaths.wallet.signIn.start,
          { loginId: 'loginId', origin: 'origin', loginOptions: { mfa: true } },
          { token: 'token' },
        );
      });
    });
  });

  describe('enroll', () => {
    describe('start', () => {
      it('should not throw when token is undefined', () => {
        expect(() => sdk.wallet.enroll.start('origin')).not.toThrow();
      });

      it('should throw an error when token is not a string', () => {
        expect(() => sdk.wallet.enroll.start('origin', 1 as any)).toThrow(
          '"token" must be string or undefined',
        );
      });

      it('should send the correct request', () => {
        mockResponse({ transactionId: 'tx' });
        const claims = [
          { path: ['org.iso.18013.5.1', 'given_name'], intentToRetain: true },
        ];

        sdk.wallet.enroll.start('origin', 'token', claims);

        expect(mockHttpClient.post).toHaveBeenCalledWith(
          apiPaths.wallet.enroll.start,
          { origin: 'origin', claims },
          { token: 'token' },
        );
      });
    });
  });

  describe('verify', () => {
    describe('start', () => {
      it('should throw an error when origin is not a string', () => {
        expect(() => sdk.wallet.verify.start()).toThrow(
          '"origin" must be a string',
        );
      });

      it('should send the correct request', async () => {
        const httpRespJson = { transactionId: 'tx', requests: [] };
        mockResponse(httpRespJson);
        const claims = [{ path: ['org.iso.18013.5.1', 'age_over_21'] }];

        const resp = await sdk.wallet.verify.start('origin', claims);

        expect(mockHttpClient.post).toHaveBeenCalledWith(
          apiPaths.wallet.verify.start,
          { origin: 'origin', claims },
        );
        expect(resp).toEqual({
          code: 200,
          data: httpRespJson,
          ok: true,
          response: expect.any(Object),
        });
      });
    });
  });

  describe.each(finishCases)('%s finish', (method, path) => {
    it('should throw an error when transactionId is empty', () => {
      expect(() => sdk.wallet[method].finish('', 'p', 'r')).toThrow(
        '"transactionId" must not be empty',
      );
    });

    it('should throw an error when protocol is empty', () => {
      expect(() => sdk.wallet[method].finish('tx', '', 'r')).toThrow(
        '"protocol" must not be empty',
      );
    });

    it('should throw an error when response is empty', () => {
      expect(() => sdk.wallet[method].finish('tx', 'p', '')).toThrow(
        '"response" must not be empty',
      );
    });

    it('should send the correct request', () => {
      mockResponse({});

      sdk.wallet[method].finish('tx', 'openid4vp-v1-signed', 'response');

      expect(mockHttpClient.post).toHaveBeenCalledWith(path, {
        transactionId: 'tx',
        protocol: 'openid4vp-v1-signed',
        response: 'response',
      });
    });
  });
});
