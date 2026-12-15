import { apiPaths } from '../constants';
import { HttpClient } from '../httpClient';
import { transformResponse } from './helpers';
import {
  SdkResponse,
  LoginOptions,
  JWTResponse,
  WalletRequestedClaim,
  WalletStartResponse,
  WalletFinishResponse,
} from './types';
import {
  isStringOrUndefinedValidator,
  string,
  stringNonEmpty,
  withValidations,
} from './validations';

const originValidations = string('origin');

const withSignInStartValidations = withValidations(
  string('loginId'),
  originValidations,
);
const withEnrollStartValidations = withValidations(
  originValidations,
  isStringOrUndefinedValidator('token'),
);
const withVerifyStartValidations = withValidations(originValidations);
const withFinishValidations = withValidations(
  stringNonEmpty('transactionId'),
  stringNonEmpty('protocol'),
  stringNonEmpty('response'),
);

const withWallet = (httpClient: HttpClient) => ({
  signIn: {
    start: withSignInStartValidations(
      (
        loginId: string,
        origin: string,
        loginOptions?: LoginOptions,
        token?: string,
      ): Promise<SdkResponse<WalletStartResponse>> =>
        transformResponse(
          httpClient.post(
            apiPaths.wallet.signIn.start,
            { loginId, origin, loginOptions },
            { token },
          ),
        ),
    ),

    finish: withFinishValidations(
      (
        transactionId: string,
        protocol: string,
        response: string,
      ): Promise<SdkResponse<JWTResponse>> =>
        transformResponse(
          httpClient.post(apiPaths.wallet.signIn.finish, {
            transactionId,
            protocol,
            response,
          }),
        ),
    ),
  },

  enroll: {
    start: withEnrollStartValidations(
      (
        origin: string,
        token?: string,
        claims?: WalletRequestedClaim[],
      ): Promise<SdkResponse<WalletStartResponse>> =>
        transformResponse(
          httpClient.post(
            apiPaths.wallet.enroll.start,
            { origin, claims },
            { token },
          ),
        ),
    ),

    finish: withFinishValidations(
      (
        transactionId: string,
        protocol: string,
        response: string,
      ): Promise<SdkResponse<WalletFinishResponse>> =>
        transformResponse(
          httpClient.post(apiPaths.wallet.enroll.finish, {
            transactionId,
            protocol,
            response,
          }),
        ),
    ),
  },

  verify: {
    start: withVerifyStartValidations(
      (
        origin: string,
        claims?: WalletRequestedClaim[],
      ): Promise<SdkResponse<WalletStartResponse>> =>
        transformResponse(
          httpClient.post(apiPaths.wallet.verify.start, { origin, claims }),
        ),
    ),

    finish: withFinishValidations(
      (
        transactionId: string,
        protocol: string,
        response: string,
      ): Promise<SdkResponse<WalletFinishResponse>> =>
        transformResponse(
          httpClient.post(apiPaths.wallet.verify.finish, {
            transactionId,
            protocol,
            response,
          }),
        ),
    ),
  },
});

export default withWallet;
