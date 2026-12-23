type DeviceInfo = {
  webAuthnSupport?: boolean;
  walletSupport?: boolean;
};

type LastAuth = {
  authMethod?: AuthMethod;
  oauthProvider?: string;
  name?: string;
  loginId?: string;
};

type RedirectAuth = {
  callbackUrl: string;
  codeChallenge: string;
};

/** Sent in a flow start request when running as a native flow component via a mobile SDK */
type NativeOptions = {
  /** What mobile platform we're running on, used to decide between different behaviors on the backend */
  platform: 'ios' | 'android';

  /** The name of an OAuth provider that will use native OAuth (Sign in with Apple/Google) instead of web OAuth when running in a mobile app */
  oauthProvider?: string;

  /** An override for web OAuth that sets the address to redirect to after authentication succeeds at the OAuth provider website */
  oauthRedirect?: string;

  /** An override for external authentication that sets the address to redirect to after authentication succeeds at the external auth provider */
  externalAuthRedirect?: string;
};

type AuthMethod =
  | 'magiclink'
  | 'enchantedlink'
  | 'otp'
  | 'totp'
  | 'oauth'
  | 'sso'
  | 'saml'
  | 'webauthn';

export type SdkFn = (...args: any[]) => Promise<SdkResponse<ResponseData>>;

export type MaskedPhone = {
  maskedPhone: string;
};

export type MaskedEmail = {
  maskedEmail: string;
};

/** User base details from Descope API */
export type User = {
  email?: string;
  name?: string;
  givenName?: string;
  middleName?: string;
  familyName?: string;
  phone?: string;
};

/** User extended details from Descope API */
export type UserResponse = User & {
  loginIds: string[];
  userId: string;
  verifiedEmail?: boolean;
  verifiedPhone?: boolean;
  picture?: string;
  roleNames?: string[];
  userTenants?: UserTenant[];
  userFamilies?: UserFamily[];
  dependent?: boolean;
  createdTime: number;
  TOTP: boolean;
  SAML: boolean;
  SCIM: boolean;
  /** The tenant whose SCIM connection provisioned the user. Omitted when none or ambiguous. */
  scimTenantId?: string;
  /** The tenant whose SAML SSO created the user or merged the user's login into it. Omitted when none or ambiguous. */
  samlTenantId?: string;
  /** The tenant whose OIDC SSO created the user or merged the user's login into it. Omitted when none or ambiguous. */
  oidcTenantId?: string;
  password: boolean;
  OAuth?: Record<string, boolean>;
  customAttributes?: Record<string, any>;
  status: string;
  test: boolean;
  lockReason?: string;
  tempLockExpiration?: number;
};

export type Tenant = {
  id: string;
  name: string;
  customAttributes?: Record<string, any>;
};

export type TenantsResponse = {
  tenants: Tenant[];
};

export type UserHistoryResponse = {
  userId: string;
  loginTime: number;
  city: string;
  country: string;
  ip: string;
};

/** A tenant association mapping  */
export type UserTenant = {
  tenantId: string;
  roleNames?: string[];
  permissions?: string[];
  tenantName: string;
  /** The user's status in this tenant: "disabled" when the user is disabled in it, empty otherwise */
  status?: string;
};

/** A family association mapping */
export type UserFamily = {
  familyId: string;
  roleNames?: string[];
  permissions?: string[];
  familyScopedAttributes?: Record<string, any>;
};

export type TemplateOptions = Record<string, string>; // for providing messaging template options (templates that are being sent via email / text message)

/** Login options to be added to the different authentication methods */
export type LoginOptions = {
  stepup?: boolean;
  mfa?: boolean;
  revokeOtherSessions?: boolean;
  customClaims?: Record<string, any>;
  templateId?: string;
  templateOptions?: TemplateOptions;
  tenantId?: string;
  /**
   * The ID of the federated application the user signs in to. When the project restores
   * the last selected tenant, the session gets the tenant the user last selected in that application.
   */
  ssoAppId?: string;
};

/** Access key login options to be added to the different authentication methods */
export type AccessKeyLoginOptions = {
  customClaims?: Record<string, any>;
  selectedTenant?: string;
  /**
   * Optional. One of the URIs of the resource the access key is bound to. It must match one of the
   * resource's concrete URIs exactly (a wildcard URI never matches), or the exchange fails. The token
   * is scoped by the key's resource either way: its audience is the resource's concrete URIs whether
   * or not this is passed. For a key that isn't bound to a resource it is ignored.
   */
  resource?: string;
};

/** Sign Up options to be added to the different authentication methods */
export type SignUpOptions = {
  customClaims?: Record<string, any>;
  templateId?: string;
  templateOptions?: TemplateOptions;
  tenantId?: string;
  /**
   * The ID of the federated application the user signs in to. When the project restores
   * the last selected tenant, the session gets the tenant the user last selected in that application.
   */
  ssoAppId?: string;
};

export type Claims = Record<string, any>;

/** Authentication info result from the various JWT validations  */
export type JWTResponse = {
  sessionJwt: string;
  refreshJwt?: string;
  cookieDomain?: string;
  cookiePath?: string;
  cookieMaxAge?: number;
  cookieExpiration?: number;
  cookieName?: string;
  user?: UserResponse;
  firstSeen?: boolean;
  externalPasskey?: boolean;
  sessionExpiration: number;
  claims: Claims;
  trustedDeviceJwt?: string;
  knownDeviceJwt?: string;
  nextRefreshSeconds?: number;
  externalToken?: string;
};

/** Options for logout and logoutAll */
export type LogoutOptions = {
  /**
   * Also log the user out of the SSO identity provider, when the session signed in
   * through an SSO configuration that has single logout turned on.
   * The response then has `ssoLogoutUrl`.
   */
  ssoLogout?: boolean;
  /**
   * Where to send the browser after the identity provider logs the user out.
   * Must be in the project's approved domains. Defaults to the SSO configuration's redirect URL.
   */
  redirectUrl?: string;
};

/** Options for selectTenant */
export type SelectTenantOptions = {
  /**
   * The ID of the application the tenant selection is for. When the project restores
   * the last selected tenant, the selection is remembered for this application and
   * selected again at the user's next sign-in to it. Defaults to the application the
   * session signed in to. Apps that share one session should pass it.
   */
  ssoAppId?: string;
};

/** Result of logout and logoutAll */
export type LogoutResponse = {
  /**
   * Set only when `ssoLogout` was requested and there is a logout to do at the identity provider.
   * Send the browser to this URL to finish it. The Descope session has already ended.
   */
  ssoLogoutUrl?: string;
};

/** Authentication info result from exchanging access keys for a session */
export type ExchangeAccessKeyResponse = {
  keyId: string;
  sessionJwt: string;
  expiration: number;
};

/** Options for fine-grained passkey (WebAuthn) control */
export type PasskeyOptions = {
  // attestation only (sign up)
  authenticatorSelection?: WebauthnAuthenticatorSelectionCriteria;
  attestation?: 'none' | 'indirect' | 'direct';
  // assertion only (sign in)
  userVerification?: 'preferred' | 'required' | 'discouraged';
  // shared
  extensionsJSON?: string;
};

/** Part of the passkey options that apply when performing attestation (sign up) */
export type WebauthnAuthenticatorSelectionCriteria = {
  authenticatorAttachment?: 'any' | 'platform' | 'crossplatform';
  residentKey?: 'discouraged' | 'preferred' | 'required';
  userVerification?: 'preferred' | 'required' | 'discouraged';
};

/** The response returned from the various start webauthn functions */
export type WebAuthnStartResponse = {
  transactionId: string;
  options: string;
  create: boolean;
};

/** A data element to request from a wallet document, as its namespace and element identifier */
export type WalletRequestedClaim = {
  path: string[];
  intentToRetain?: boolean;
};

/** Wallet start response */
export type WalletStartResponse = {
  transactionId: string;
  requests: { protocol: string; data: Record<string, any> }[];
};

/** Wallet finish response, walletId is only set when enrolling */
export type WalletFinishResponse = {
  walletId?: string;
  docType: string;
  jurisdiction: string;
  claims: Record<string, any>;
  missing?: { path: string[] }[];
};

/** Enchanted link response */
export type EnchantedLinkResponse = {
  /** Pending reference URL to poll while waiting for user to click magic link */
  pendingRef: string;
  /** Link id, on which link the user should click */
  linkId: string;
  /** Email to which the link was sent to */
  maskedEmail: string;
};

/** Enchanted link response for the SMS delivery routes */
export type PhoneEnchantedLinkResponse = {
  /** Pending reference URL to poll while waiting for user to click the link */
  pendingRef: string;
  /** Link id, printed at the start of the text message so the user can confirm it */
  linkId: string;
  /** Phone to which the link was sent to */
  maskedPhone: string;
};

/** URL response to redirect user in case of OAuth or SSO */
export type URLResponse = {
  url: string;
};

/** TOTP response with the TOTP details */
export type TOTPResponse = {
  provisioningURL: string;
  image: string;
  key: string;
};

/** Browser email verification start response */
export type EmailVerificationStartResponse = {
  nonce: string;
};

/** Password reset response with details according to response method */
export type PasswordResetResponse = {
  resetMethod: string;
  pendingRef?: string;
  linkId?: string;
  maskedEmail: string;
};

/** A subset of the password policy that can be checked on the client side for better UX */
export type PasswordPolicyResponse = {
  minLength: number;
  lowercase: boolean;
  uppercase: boolean;
  number: boolean;
  nonAlphanumeric: boolean;
};

export type ClientIdResponse = {
  clientId: string;
};

export type VerifyOneTapIDTokenResponse = {
  code: string;
};

/** Phone delivery methods which are currently supported */
export enum DeliveryPhone {
  sms = 'sms',
  voice = 'voice',
  whatsapp = 'whatsapp',
  im = 'im',
}

export enum DeliveryEmail {
  email = 'email',
}

/** All delivery methods currently supported */
export type DeliveryMethods = DeliveryPhone | DeliveryEmail;

export const DeliveryMethods = {
  ...DeliveryPhone,
  ...DeliveryEmail,
} as const;

/** All flow execution statuses
 *  - waiting - flow execution is waiting for user interaction
 *  - running - flow execution is currently running
 *  - completed - flow execution completed successfully
 *  - failed - flow execution failed
 */
export enum FlowStatus {
  waiting = 'waiting',
  running = 'running',
  completed = 'completed',
  failed = 'failed',
}

/** All flow response action
 *  - screen - next action is to render  screen
 *  - poll - next action is poll for next after timeout
 *  - redirect - next action is to redirect (redirection details in 'redirect' attribute)
 *  - webauthnCreate/webauthnGet - next action is to prompt webauthn (details in 'webauthn' attribute)
 *  - walletGet - next action is to request an ID from a digital wallet (details in 'wallet' attribute)
 *  - nativeBridge - the next action needs to be sent via the native bridge to the native layer
 *  - none - no next action
 */
export type FlowAction =
  | 'screen'
  | 'poll'
  | 'redirect'
  | 'webauthnCreate'
  | 'webauthnGet'
  | 'walletGet'
  | 'nativeBridge'
  | 'none';

export type ComponentsConfig = Record<string, any>;

/** Flow response with flow execution details */
export type FlowResponse = {
  // current execution identifier
  executionId: string;
  // current step identifier
  stepId: string;
  // current step name
  stepName: string;
  // flow execution status
  status: FlowStatus;
  // the next required action
  action: FlowAction;
  // screen data - if action is 'screen'
  screen?: {
    // screen identifier
    id: string;
    // extra dynamic state required for rendering screen
    state: Record<string, any>;
    componentsConfig: ComponentsConfig;
  };
  // redirect data - if action is 'redirect'
  redirect?: {
    url: string;
    isPopup?: boolean;
  };
  // SAML IDP response (this will be used to build the html form response goes from the IDP through the end user browser to the SP)
  samlIdpResponse?: {
    url: string;
    samlResponse: string;
    relayState: string;
  };
  // WS-Fed IDP response (this will be used to build the html form response goes from the IDP through the end user browser to the RP)
  wsFedIdpResponse?: {
    url: string;
    wresult: string;
    wctx: string;
  };
  // a URL to open in a new tab
  openInNewTabUrl?: string;
  // webauthn data - if action is one of 'webauthnCreate', 'webauthnGet'
  webauthn?: {
    transactionId: string;
    options: string;
    create: boolean;
  };
  // digital credentials request - if action is 'walletGet'
  wallet?: WalletStartResponse;
  // set if the action is 'nativeBridge'
  nativeResponse?: {
    type:
      | 'oauthNative'
      | 'oauthWeb'
      | 'webauthnGet'
      | 'webauthnCreate'
      | 'walletGet';
    payload: Record<string, any>;
  };
  // an error that occurred during flow execution, used for debugging / integrating
  error?: {
    code: string;
    description: string;
    message: string;
  };
  // authentication information response, if response is authenticated
  authInfo?: JWTResponse;
  lastAuth?: Pick<LastAuth, 'authMethod' | 'oauthProvider'>;
  runnerLogs?: {
    title?: string;
    log: string;
    level?: 'info' | 'debug' | 'warn' | 'error';
  }[];
  // general output configured inside the flow's end step
  output?: Record<string, any>;
};

export type Options = {
  redirectUrl?: string;
  // current session JWT, exposing its validated claims to the flow via the sessionJwtClaims context key
  sessionJwt?: string;
  location?: string;
  tenant?: string;
  deviceInfo?: DeviceInfo;
  lastAuth?: LastAuth;
  redirectAuth?: RedirectAuth;
  oidcIdpStateId?: string;
  preview?: boolean;
  samlIdpStateId?: string;
  wsfedIdpStateId?: string;
  samlIdpUsername?: string;
  ssoAppId?: string;
  customAppId?: string;
  thirdPartyAppId?: string;
  oidcLoginHint?: string;
  abTestingKey?: number;
  startOptionsVersion?: number;
  client?: Record<string, any>;
  locale?: string;
  oidcPrompt?: string;
  oidcErrorRedirectUri?: string;
  oidcResource?: string;
  nativeOptions?: NativeOptions;
  thirdPartyAppStateId?: string;
  applicationScopes?: string; // Relevant for sso application and third party application
  outboundAppId?: string;
  outboundAppScopes?: string[];
};

export type ResponseData = Record<string, any>;

/**
 * Response from our SDK calls which includes the result (ok, code, error).
 * The relevant data is provided in the more specific interfaces extending SdkResponse.
 */
export type SdkResponse<T extends ResponseData> = {
  code?: number;
  ok: boolean;
  response?: Response;
  error?: {
    errorCode: string;
    errorDescription: string;
    errorMessage?: string;
    retryAfter?: string;
    traceId?: string;
  };
  data?: T;
};

/** Different delivery method */
export type Deliveries<T extends Record<DeliveryMethods, SdkFn>> = {
  [S in DeliveryMethods]: T[S];
};

export type DeliveriesPhone<T extends Record<DeliveryPhone, SdkFn> | SdkFn> = {
  [S in DeliveryPhone]: T extends Record<DeliveryPhone, SdkFn> ? T[S] : T;
};

/** Map different functions to email vs phone (sms, whatsapp, voice) */
export type DeliveriesMap<EmailFn extends SdkFn, PhoneFn extends SdkFn> = {
  [S in DeliveryMethods]: S extends 'email' ? EmailFn : PhoneFn;
};

/** Logger type that supports the given levels (debug, log, error) */
export type Logger = Pick<Console, 'debug' | 'log' | 'error' | 'warn'>;

/** Polling configuration for session waiting */
export type WaitForSessionConfig = {
  pollingIntervalMs: number;
  timeoutMs: number;
};

export type UpdateOptions<T extends boolean> = {
  addToLoginIDs?: T;
  onMergeUseExisting?: T extends true ? boolean : never;
  templateOptions?: TemplateOptions;
  templateId?: string;
  providerId?: string;
  /**
   * When true, preserves the auth methods already on the refresh token and adds the
   * updated factor to them (so the resulting `amr` keeps the previously-passed factors)
   * instead of replacing it with a single factor. Requires a valid refresh token.
   * Currently applies to the OTP update phone / email flows.
   */
  mfa?: boolean;
};
