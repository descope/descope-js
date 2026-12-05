import {
  JWTResponse,
  LoginOptions,
  SdkResponse,
  WalletFinishResponse,
  WalletRequestedClaim,
  WalletStartResponse,
} from '@descope/core-js-sdk';
import { IS_BROWSER } from '../constants';
import { CoreSdk } from '../types';
import { isDescopeBridge } from '../enhancers/helpers';

const WALLET_NO_PRESENTATION = 'WalletNoPresentation';
const WALLET_UNSUPPORTED = 'WalletUnsupported';
const WALLET_FAILED = 'WalletFailed';

const errorDescriptions: Record<string, string> = {
  [WALLET_NO_PRESENTATION]: 'Wallet request cancelled',
  [WALLET_UNSUPPORTED]: 'Wallet requests not supported',
  [WALLET_FAILED]: 'Wallet request failed',
};

type WalletRequestOutcome = {
  walletProtocol?: string;
  response?: string;
  failure?: string;
  failureReason?: string;
  failureMessage?: string;
};

type CreateWallet = typeof createWallet;

const withCoreFns =
  <I extends Parameters<CreateWallet>, O extends ReturnType<CreateWallet>>(
    creator: (...args: I) => O,
  ) =>
  (...args: I) => {
    const obj = creator(...args);

    Object.assign(obj.signIn, args[0].wallet.signIn);
    Object.assign(obj.enroll, args[0].wallet.enroll);
    Object.assign(obj.verify, args[0].wallet.verify);

    return obj as {
      [K in keyof O]: K extends keyof I[0]['wallet']
        ? O[K] & I[0]['wallet'][K]
        : O[K];
    };
  };

/** Constructs a higher level Wallet API that wraps the functions from core-js-sdk */
const createWallet = (sdk: CoreSdk) => ({
  /** Authenticates an existing user by prompting for an ID they previously enrolled. */
  async signIn(
    identifier: string,
    loginOptions?: LoginOptions,
    token?: string,
  ) {
    const startResponse = await sdk.wallet.signIn.start(
      identifier,
      window.location.origin,
      loginOptions,
      token,
    );
    if (!startResponse.ok) {
      return startResponse as unknown as SdkResponse<JWTResponse>;
    }
    return finish(startResponse.data, sdk.wallet.signIn.finish);
  },

  /** Updates an existing user by enrolling an ID from their digital wallet as an authentication method. */
  async enroll(token?: string, claims?: WalletRequestedClaim[]) {
    const startResponse = await sdk.wallet.enroll.start(
      window.location.origin,
      token,
      claims,
    );
    if (!startResponse.ok) {
      return startResponse as unknown as SdkResponse<WalletFinishResponse>;
    }
    return finish(startResponse.data, sdk.wallet.enroll.finish);
  },

  /**
   * Verifies an ID from the user's digital wallet without authenticating them.
   *
   * The returned claims aren't signed, so your backend shouldn't accept them from the app as proof.
   */
  async verify(claims?: WalletRequestedClaim[]) {
    const startResponse = await sdk.wallet.verify.start(
      window.location.origin,
      claims,
    );
    if (!startResponse.ok) {
      return startResponse as unknown as SdkResponse<WalletFinishResponse>;
    }
    return finish(startResponse.data, sdk.wallet.verify.finish);
  },

  /** Helper functions for working with the Digital Credentials API */
  helpers: {
    /** Checks if wallet requests can be presented */
    isSupported: isWalletSupported,
    /** Wraps the navigator.credentials.get call for wallet requests */
    get: getWalletPresentation,
  },
});

// Helpers functions

async function finish<T>(
  start: WalletStartResponse,
  finishFn: (
    transactionId: string,
    protocol: string,
    response: string,
  ) => Promise<SdkResponse<T>>,
): Promise<SdkResponse<T>> {
  const outcome = await getWalletPresentation(start.requests);
  if (outcome.failure) {
    return {
      ok: false,
      error: {
        errorCode: outcome.failure,
        errorDescription: errorDescriptions[outcome.failure],
        errorMessage: outcome.failureMessage || outcome.failureReason,
      },
    };
  }
  return finishFn(
    start.transactionId,
    outcome.walletProtocol,
    outcome.response,
  );
}

function isWalletSupported(): boolean {
  return (
    IS_BROWSER &&
    'DigitalCredential' in window &&
    typeof navigator?.credentials?.get === 'function'
  );
}

// In an app only the native SDK's flag counts, since an SDK too old to set it can't handle walletGet
function isFlowWalletSupported(): boolean {
  if (isDescopeBridge()) {
    return (window as any).descopeBridge?.hostInfo?.wallet === true;
  }
  return isWalletSupported();
}

async function getWalletPresentation(
  requests: WalletStartResponse['requests'],
): Promise<WalletRequestOutcome> {
  if (!isWalletSupported()) {
    return {
      failure: WALLET_UNSUPPORTED,
      failureMessage: 'Digital Credentials API is not available',
    };
  }
  const activationActive = navigator.userActivation?.isActive;
  try {
    const credential: any = await navigator.credentials.get({
      digital: { requests },
    } as CredentialRequestOptions);
    if (!credential?.data) {
      return { failure: WALLET_NO_PRESENTATION, failureReason: 'no_data' };
    }
    return {
      walletProtocol: credential.protocol,
      response:
        typeof credential.data === 'string'
          ? credential.data
          : JSON.stringify(credential.data),
    };
  } catch (e) {
    // Chrome rejects a cancel or no match with NotAllowedError, iOS Safari with OperationError; neither tells them apart
    if (e?.name === 'NotAllowedError' || e?.name === 'OperationError') {
      // Safari also uses NotAllowedError when the tap's activation expired, which is reported as the reason but still treated as a cancel
      const activationExpired =
        e?.name === 'NotAllowedError' && activationActive === false;
      return {
        failure: WALLET_NO_PRESENTATION,
        failureReason: activationExpired ? 'user_activation_expired' : e.name,
        failureMessage: e?.message,
      };
    }
    return {
      failure: WALLET_FAILED,
      failureReason: e?.name || 'UnknownError',
      failureMessage: e?.message,
    };
  }
}

export { isFlowWalletSupported };

export default withCoreFns(createWallet);
