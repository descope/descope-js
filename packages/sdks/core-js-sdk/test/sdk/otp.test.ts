// @ts-nocheck
import { apiPaths } from '../../src/constants';
import createSdk from '../../src/sdk';
import { mockHttpClient } from '../utils';

const sdk = createSdk(mockHttpClient);

describe('otp', () => {
  afterEach(() => {
    jest.clearAllMocks();
    mockHttpClient.reset();
  });
  describe('signUp', () => {
    it('should throw an error when loginId is not a string', () => {
      expect(sdk.otp.signUp.email).toThrow('"loginId" must be a string');
    });

    it('should throw an error when loginId is empty', () => {
      expect(() => sdk.otp.signUp.email('')).toThrow(
        '"loginId" must not be empty',
      );
    });

    it('should throw an error when loginId is empty for im as well', () => {
      expect(() => sdk.otp.signUp.im('')).toThrow(
        '"loginId" must not be empty',
      );
    });

    it('should send the correct request', () => {
      sdk.otp.signUp.email('loginId', { name: 'John Doe' });
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.signUp + '/email',
        {
          loginId: 'loginId',
          loginOptions: {},
          providerId: undefined,
          user: { name: 'John Doe' },
        },
      );
    });

    it('should send the correct request with sign up options', () => {
      sdk.otp.signUp.email(
        'loginId',
        { name: 'John Doe' },
        {
          templateOptions: {
            ble: 'blue',
          },
          providerId: 'some-provider',
        },
      );
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.signUp + '/email',
        {
          loginId: 'loginId',
          user: { name: 'John Doe' },
          providerId: 'some-provider',
          loginOptions: {
            templateOptions: {
              ble: 'blue',
            },
          },
        },
      );
    });

    it('should return the correct response', async () => {
      const maskedEmail = 'mm**@m.com';
      const httpRespJson = { key: 'val', maskedEmail: maskedEmail };
      const httpResponse = {
        ok: true,
        json: () => httpRespJson,
        clone: () => ({
          json: () => Promise.resolve(httpRespJson),
        }),
        status: 200,
      };
      mockHttpClient.post.mockResolvedValue(httpResponse);
      const resp = await sdk.otp.signUp.email('loginId', { name: 'John Doe' });
      expect(resp.data.maskedEmail).toEqual(maskedEmail);
      expect(resp).toEqual({
        code: 200,
        data: httpRespJson,
        ok: true,
        response: httpResponse,
      });
    });
  });
  describe('signIn', () => {
    it('should throw an error when loginId is not a string', () => {
      expect(sdk.otp.signUp.email).toThrow('"loginId" must be a string');
    });

    it('should throw an error when loginId is empty', () => {
      expect(() => sdk.otp.signUp.email('')).toThrow(
        '"loginId" must not be empty',
      );
    });

    it('should send the correct request', () => {
      sdk.otp.signIn.email('loginId');
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.signIn + '/email',
        {
          loginId: 'loginId',
          loginOptions: {},
        },
        { token: undefined },
      );
    });

    it('should send the correct request with login options', () => {
      sdk.otp.signIn.email(
        'loginId',
        {
          stepup: true,
          customClaims: { k1: 'v1' },
          providerId: 'some-provider',
        },
        'token',
      );
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.signIn + '/email',
        {
          loginId: 'loginId',
          loginOptions: { stepup: true, customClaims: { k1: 'v1' } },
          providerId: 'some-provider',
        },
        { token: 'token' },
      );
    });

    it('should send tenantId inside loginOptions', () => {
      sdk.otp.signIn.email(
        'loginId',
        { tenantId: 'tenant1', stepup: true },
        'token',
      );
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.signIn + '/email',
        {
          loginId: 'loginId',
          loginOptions: { tenantId: 'tenant1', stepup: true },
        },
        { token: 'token' },
      );
    });

    it('should send ssoAppId inside loginOptions', () => {
      sdk.otp.signIn.email('loginId', { ssoAppId: 'app1' });
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.signIn + '/email',
        {
          loginId: 'loginId',
          loginOptions: { ssoAppId: 'app1' },
        },
        { token: undefined },
      );
    });

    it('should return the correct response', async () => {
      const httpRespJson = { key: 'val', maskedEmail: 'a' };
      const httpResponse = {
        ok: true,
        json: () => httpRespJson,
        clone: () => ({
          json: () => Promise.resolve(httpRespJson),
        }),
        status: 200,
      };
      mockHttpClient.post.mockResolvedValue(httpResponse);
      const resp = await sdk.otp.signIn.email('loginId');
      expect(resp.data.maskedEmail).toEqual('a');
      expect(resp).toEqual({
        code: 200,
        data: httpRespJson,
        ok: true,
        response: httpResponse,
      });
    });
  });

  describe('signUpOrIn', () => {
    it('should throw an error when loginId is not a string', () => {
      expect(sdk.otp.signUpOrIn.email).toThrow('"loginId" must be a string');
    });

    it('should throw an error when loginId is empty', () => {
      expect(() => sdk.otp.signUpOrIn.email('')).toThrow(
        '"loginId" must not be empty',
      );
    });

    it('should send the correct request', () => {
      sdk.otp.signUpOrIn.email('loginId');
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.signUpOrIn + '/email',
        {
          loginId: 'loginId',
          loginOptions: {},
          providerId: undefined,
        },
      );
    });

    it('should send ssoAppId inside loginOptions', () => {
      sdk.otp.signUpOrIn.email('loginId', { ssoAppId: 'app1' });
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.signUpOrIn + '/email',
        {
          loginId: 'loginId',
          loginOptions: { ssoAppId: 'app1' },
          providerId: undefined,
        },
      );
    });

    it('should send the correct request with sign up options', () => {
      sdk.otp.signUpOrIn.email('loginId', {
        templateId: 'foo',
        revokeOtherSessions: true,
        providerId: 'some-provider',
        templateOptions: {
          ble: 'blue',
        },
      });
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.signUpOrIn + '/email',
        {
          loginId: 'loginId',
          providerId: 'some-provider',
          loginOptions: {
            templateId: 'foo',
            revokeOtherSessions: true,
            templateOptions: {
              ble: 'blue',
            },
          },
        },
      );
    });

    it('should return the correct response', async () => {
      const httpRespJson = { key: 'val' };
      const httpResponse = {
        ok: true,
        json: () => httpRespJson,
        clone: () => ({
          json: () => Promise.resolve(httpRespJson),
        }),
        status: 200,
      };
      mockHttpClient.post.mockResolvedValue(httpResponse);
      const resp = await sdk.otp.signUpOrIn.email('loginId');

      expect(resp).toEqual({
        code: 200,
        data: httpRespJson,
        ok: true,
        response: httpResponse,
      });
    });
  });

  describe('verify', () => {
    it('should throw an error when loginId is not a string', () => {
      expect(() => sdk.otp.verify.email(1, '123456')).toThrow(
        '"loginId" must be a string',
      );
    });

    it('should throw an error when loginId is empty', () => {
      expect(() => sdk.otp.verify.email('', '123456')).toThrow(
        '"loginId" must not be empty',
      );
    });

    it('should throw an error when code is not a string', () => {
      expect(() => sdk.otp.verify.email('loginId', 1)).toThrow(
        '"code" must be a string',
      );
    });

    it('should throw an error when code is empty', () => {
      expect(() => sdk.otp.verify.email('loginId', '')).toThrow(
        '"code" must not be empty',
      );
    });

    it('should send the correct request', () => {
      sdk.otp.verify.email('loginId', '123456');
      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.otp.verify + '/email',
        {
          code: '123456',
          loginId: 'loginId',
        },
      );
    });

    it('should return the correct response', async () => {
      const httpRespJson = { response: 'response' };
      const httpResponse = {
        ok: true,
        json: () => httpRespJson,
        clone: () => ({
          json: () => Promise.resolve(httpRespJson),
        }),
        status: 200,
      };
      mockHttpClient.post.mockResolvedValue(httpResponse);
      const resp = await sdk.otp.verify.email('123456', 'loginId');

      expect(resp).toEqual({
        code: 200,
        data: httpRespJson,
        ok: true,
        response: httpResponse,
      });
    });
  });

  describe('update', () => {
    describe('email', () => {
      it('should throw an error when loginId is not a string', () => {
        expect(() => sdk.otp.update.email(1, '123456')).toThrow(
          '"loginId" must be a string',
        );
      });

      it('should throw an error when loginId is empty', () => {
        expect(() => sdk.otp.update.email('', '123456')).toThrow(
          '"loginId" must not be empty',
        );
      });

      it('should throw an error when email is not a string', () => {
        expect(() => sdk.otp.update.email('loginId', 1)).toThrow(
          '"email" must be a string',
        );
      });

      it('should throw an error when email is not in emil format', () => {
        expect(() => sdk.otp.update.email('loginId', 'nonEmail')).toThrow(
          '"nonEmail" is not a valid email',
        );
      });

      it('should send the correct request', () => {
        const httpRespJson = { response: 'response' };
        const httpResponse = {
          ok: true,
          json: () => httpRespJson,
          clone: () => ({
            json: () => Promise.resolve(httpRespJson),
          }),
          status: 200,
        };
        mockHttpClient.post.mockResolvedValue(httpResponse);
        sdk.otp.update.email('loginId', 'new@email.com', 'token', {
          providerId: 'some-provider',
        });
        expect(mockHttpClient.post).toHaveBeenCalledWith(
          apiPaths.otp.update.email,
          {
            email: 'new@email.com',
            loginId: 'loginId',
            providerId: 'some-provider',
          },
          { token: 'token' },
        );
      });

      it('should send the correct request with template options', () => {
        const httpRespJson = { response: 'response' };
        const httpResponse = {
          ok: true,
          json: () => httpRespJson,
          clone: () => ({
            json: () => Promise.resolve(httpRespJson),
          }),
          status: 200,
        };
        mockHttpClient.post.mockResolvedValue(httpResponse);
        sdk.otp.update.email('loginId', 'new@email.com', 'token', {
          templateOptions: {
            ble: 'blue',
          },
        });
        expect(mockHttpClient.post).toHaveBeenCalledWith(
          apiPaths.otp.update.email,
          {
            email: 'new@email.com',
            loginId: 'loginId',
            templateOptions: {
              ble: 'blue',
            },
          },
          { token: 'token' },
        );
      });

      it('should send the correct request with mfa', () => {
        const httpRespJson = { response: 'response' };
        const httpResponse = {
          ok: true,
          json: () => httpRespJson,
          clone: () => ({
            json: () => Promise.resolve(httpRespJson),
          }),
          status: 200,
        };
        mockHttpClient.post.mockResolvedValue(httpResponse);
        sdk.otp.update.email('loginId', 'new@email.com', 'token', {
          mfa: true,
        });
        expect(mockHttpClient.post).toHaveBeenCalledWith(
          apiPaths.otp.update.email,
          {
            email: 'new@email.com',
            loginId: 'loginId',
            mfa: true,
          },
          { token: 'token' },
        );
      });

      it('should return the correct response', async () => {
        const httpRespJson = { response: 'response' };
        const httpResponse = {
          ok: true,
          json: () => httpRespJson,
          clone: () => ({
            json: () => Promise.resolve(httpRespJson),
          }),
          status: 200,
        };
        mockHttpClient.post.mockResolvedValue(httpResponse);
        const resp = await sdk.otp.update.email('loginId', 'new@email.com');

        expect(resp).toEqual({
          code: 200,
          data: httpRespJson,
          ok: true,
          response: httpResponse,
        });
      });
    });

    describe('phone sms', () => {
      it('should throw an error when loginId is not a string', () => {
        expect(() => sdk.otp.update.phone.sms(1, '123456')).toThrow(
          '"loginId" must be a string',
        );
      });

      it('should throw an error when loginId is empty', () => {
        expect(() => sdk.otp.update.phone.sms('', '123456')).toThrow(
          '"loginId" must not be empty',
        );
      });

      it('should throw an error when email is not a string', () => {
        expect(() => sdk.otp.update.phone.sms('loginId', 1)).toThrow(
          '"phone" must be a string',
        );
      });

      it('should throw an error when email is not in emil format', () => {
        expect(() => sdk.otp.update.phone.sms('loginId', 'nonPhone')).toThrow(
          '"nonPhone" is not a valid phone number',
        );
      });

      it('should send the correct request', async () => {
        const httpRespJson = { response: 'response', maskedPhone: '**99' };
        const httpResponse = {
          ok: true,
          json: () => httpRespJson,
          clone: () => ({
            json: () => Promise.resolve(httpRespJson),
          }),
          status: 200,
        };
        mockHttpClient.post.mockResolvedValue(httpResponse);
        const resp = await sdk.otp.update.phone.sms(
          'loginId',
          '+9720000000',
          'token',
          {
            providerId: 'some-provider',
          },
        );
        expect(resp.data.maskedPhone).toEqual('**99');
        expect(mockHttpClient.post).toHaveBeenCalledWith(
          apiPaths.otp.update.phone + '/sms',
          {
            phone: '+9720000000',
            loginId: 'loginId',
            providerId: 'some-provider',
          },
          { token: 'token' },
        );
      });

      it('should send the correct request with mfa', async () => {
        const httpRespJson = { response: 'response', maskedPhone: '**99' };
        const httpResponse = {
          ok: true,
          json: () => httpRespJson,
          clone: () => ({
            json: () => Promise.resolve(httpRespJson),
          }),
          status: 200,
        };
        mockHttpClient.post.mockResolvedValue(httpResponse);
        await sdk.otp.update.phone.sms('loginId', '+9720000000', 'token', {
          mfa: true,
        });
        expect(mockHttpClient.post).toHaveBeenCalledWith(
          apiPaths.otp.update.phone + '/sms',
          {
            phone: '+9720000000',
            loginId: 'loginId',
            mfa: true,
          },
          { token: 'token' },
        );
      });

      it('should return the correct response', async () => {
        const httpRespJson = { response: 'response' };
        const httpResponse = {
          ok: true,
          json: () => httpRespJson,
          clone: () => ({
            json: () => Promise.resolve(httpRespJson),
          }),
          status: 200,
        };
        mockHttpClient.post.mockResolvedValue(httpResponse);
        const resp = await sdk.otp.update.phone.sms('loginId', '+9720000000');

        expect(resp).toEqual({
          code: 200,
          data: httpRespJson,
          ok: true,
          response: httpResponse,
        });
      });
    });

    describe('phone voice', () => {
      it('should throw an error when loginId is not a string', () => {
        expect(() => sdk.otp.update.phone.voice(1, '123456')).toThrow(
          '"loginId" must be a string',
        );
      });

      it('should throw an error when loginId is empty', () => {
        expect(() => sdk.otp.update.phone.voice('', '123456')).toThrow(
          '"loginId" must not be empty',
        );
      });

      it('should throw an error when email is not a string', () => {
        expect(() => sdk.otp.update.phone.voice('loginId', 1)).toThrow(
          '"phone" must be a string',
        );
      });

      it('should throw an error when email is not in emil format', () => {
        expect(() => sdk.otp.update.phone.voice('loginId', 'nonPhone')).toThrow(
          '"nonPhone" is not a valid phone number',
        );
      });

      it('should send the correct request', async () => {
        const httpRespJson = { response: 'response', maskedPhone: '**99' };
        const httpResponse = {
          ok: true,
          json: () => httpRespJson,
          clone: () => ({
            json: () => Promise.resolve(httpRespJson),
          }),
          status: 200,
        };
        mockHttpClient.post.mockResolvedValue(httpResponse);
        const resp = await sdk.otp.update.phone.voice(
          'loginId',
          '+9720000000',
          'token',
          {
            providerId: 'some-provider',
          },
        );
        expect(resp.data.maskedPhone).toEqual('**99');
        expect(mockHttpClient.post).toHaveBeenCalledWith(
          apiPaths.otp.update.phone + '/voice',
          {
            phone: '+9720000000',
            loginId: 'loginId',
            providerId: 'some-provider',
          },
          { token: 'token' },
        );
      });

      it('should return the correct response', async () => {
        const httpRespJson = { response: 'response' };
        const httpResponse = {
          ok: true,
          json: () => httpRespJson,
          clone: () => ({
            json: () => Promise.resolve(httpRespJson),
          }),
          status: 200,
        };
        mockHttpClient.post.mockResolvedValue(httpResponse);
        const resp = await sdk.otp.update.phone.voice('loginId', '+9720000000');

        expect(resp).toEqual({
          code: 200,
          data: httpRespJson,
          ok: true,
          response: httpResponse,
        });
      });
    });
  });
});
