import { compose } from './enhancers/helpers';
import { withAnalytics } from './enhancers/withAnalytics';
import { withAutoRefresh } from './enhancers/withAutoRefresh';
import { withCustomStorage } from './enhancers/withCustomStorage';
import { withFingerprint } from './enhancers/withFingerprint';
import { withFlowNonce } from './enhancers/withFlowNonce';
import { withLastLoggedInUser } from './enhancers/withLastLoggedInUser';
import { withLoggedInIndicator } from './enhancers/withLoggedInIndicator';
import { withNotifications } from './enhancers/withNotifications';
import withPersistTokens from './enhancers/withPersistTokens';
import createSdk from './sdk';

const decoratedCreateSdk = compose(
  withCustomStorage, // must be first
  withFingerprint,
  withAnalytics,
  withNotifications,
  withFlowNonce,
  withLoggedInIndicator,
  // The following two enhancers must remain immediately before withPersistTokens due to TS type inference limitations
  withAutoRefresh,
  withLastLoggedInUser,
  withPersistTokens, // must be last due to TS known limitation https://github.com/microsoft/TypeScript/issues/30727
)(createSdk);

export type { UserResponse, OidcConfig, CustomStorage } from './types';

// Note: make sure to update ./test/umd.test.ts when adding new constants
export {
  REFRESH_TOKEN_KEY,
  SESSION_TOKEN_KEY,
} from './enhancers/withPersistTokens/constants';

export {
  ensureFingerprintIds,
  clearFingerprintData,
} from './enhancers/withFingerprint/helpers';

export {
  getSessionToken,
  getRefreshToken,
  beforeRequest,
} from './enhancers/withPersistTokens/helpers';

export { hasOidcParamsInUrl } from './sdk/oidc/helpers';

export type {
  JWTResponse,
  LogoutOptions,
  LogoutResponse,
  FlowStartOptions,
  FlowNextOptions,
  UserFamily,
  WalletStartResponse,
  WalletFinishResponse,
  WalletRequestedClaim,
} from '@descope/core-js-sdk';
export type { OneTapConfig } from './sdk/fedcm';
// the build inlines these from oidc-client-ts (a dev dependency); exporting
// them lets SDKs built on this one name them in their own types
export type {
  CreateSigninRequestArgs,
  CreateSignoutRequestArgs,
  IdTokenClaims,
  SigninResponse,
  SignoutRequestArgs,
} from 'oidc-client-ts';
export type { CookieConfig } from './enhancers/withPersistTokens/types';
export type { FlowNonceOptions } from './enhancers/withFlowNonce/types';
export type { AutoRefreshConfig } from './enhancers/withAutoRefresh/types';
export default decoratedCreateSdk;
export { decoratedCreateSdk as createSdk };
