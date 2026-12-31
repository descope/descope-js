export * from './general';
export * from './content';
export * from './uiComponents';

export const URL_RUN_IDS_PARAM_NAME = 'descope-login-flow';
export const URL_TOKEN_PARAM_NAME = 't';
export const URL_CODE_PARAM_NAME = 'code';
export const URL_REDIRECT_MODE_PARAM_NAME = 'redirect_mode';
export const URL_ERR_PARAM_NAME = 'err';
export const URL_POPUP_OPENER_ORIGIN_PARAM_NAME = 'popup_opener_origin';
export const URL_REDIRECT_AUTH_CHALLENGE_PARAM_NAME = 'ra-challenge';
export const URL_REDIRECT_AUTH_CALLBACK_PARAM_NAME = 'ra-callback';
export const URL_REDIRECT_AUTH_BACKUP_CALLBACK_PARAM_NAME =
  'ra-backup-callback';
export const URL_REDIRECT_AUTH_INITIATOR_PARAM_NAME = 'ra-initiator';
export const DESCOPE_ATTRIBUTE_PREFIX = 'data-descope-';
export const DESCOPE_ATTRIBUTE_EXCLUDE_FIELD = 'data-exclude-field';
export const DESCOPE_ATTRIBUTE_EXCLUDE_NEXT_BUTTON = 'data-exclude-next';
// the buttons that submit the screen when clicked
export const NEXT_BUTTON_SELECTOR = `descope-button:not([${DESCOPE_ATTRIBUTE_EXCLUDE_NEXT_BUTTON}]), [data-type="button"]:not([${DESCOPE_ATTRIBUTE_EXCLUDE_NEXT_BUTTON}])`;
export const DESCOPE_CLICK_CONDITIONS_SESSION_STORAGE_KEY_PREFIX =
  'dls_click_conditions';
export const DESCOPE_LAST_AUTH_LOCAL_STORAGE_KEY = 'dls_last_auth';
export const DESCOPE_LAST_SUBMITTED_LOGIN_ID_SESSION_STORAGE_KEY =
  'dls_last_submitted_login_id';
// prefix only, the project and flow are appended so two flows on one page do
// not overwrite each other
export const DESCOPE_SSO_QUERY_PARAMS_SESSION_STORAGE_KEY_PREFIX =
  'dls_sso_query_params';
// matches the server side state lifetime
export const SSO_QUERY_PARAMS_MAX_AGE_MS = 10 * 60 * 1000;
// an OIDC context that carries the app's error redirect is still worth
// restoring after the state expired: the server then sends the user back to the
// app with "session expired" instead of leaving them on the login page
export const SSO_QUERY_PARAMS_WITH_ERROR_REDIRECT_MAX_AGE_MS =
  24 * 60 * 60 * 1000;
// prefix only, the id part of the execution id is appended. Shared by all tabs
// of the origin, so a page opened from a magic link can find the OIDC context
// of the run it continues
export const DESCOPE_SSO_RUN_STORAGE_KEY_PREFIX = 'dls_sso_run_';
export const DESCOPE_ATTRIBUTE_OPT_IN_LAST_USED = 'data-opt-in-last-used-auth';

// SSO query params
export const OIDC_IDP_STATE_ID_PARAM_NAME = 'state_id';
export const SAML_IDP_STATE_ID_PARAM_NAME = 'saml_idp_state_id';
export const WSFED_IDP_STATE_ID_PARAM_NAME = 'wsfed_idp_state_id';
export const SAML_IDP_USERNAME_PARAM_NAME = 'saml_idp_username';
export const DESCOPE_IDP_INITIATED_PARAM_NAME = 'descope_idp_initiated';
export const SSO_APP_ID_PARAM_NAME = 'sso_app_id';
export const CUSTOM_APP_ID_PARAM_NAME = 'custom_app_id';
export const THIRD_PARTY_APP_ID_PARAM_NAME = 'third_party_app_id';
export const THIRD_PARTY_APP_STATE_ID_PARAM_NAME = 'third_party_app_state_id';
export const OIDC_LOGIN_HINT_PARAM_NAME = 'oidc_login_hint';
export const OIDC_PROMPT_PARAM_NAME = 'oidc_prompt';
export const OIDC_RESOURCE_PARAM_NAME = 'oidc_resource';
export const OIDC_ERROR_REDIRECT_URI_PARAM_NAME = 'oidc_error_redirect_uri';
export const APPLICATION_SCOPES_PARAM_NAME = 'application_scopes';

export const ELEMENT_TYPE_ATTRIBUTE = 'data-type';

export const SDK_SCRIPT_RESULTS_KEY = 'sdkScriptsResults';

// unlocks the submitter when a full-page redirect never leaves the page
export const REDIRECT_UNLOCK_TIMEOUT_MS = 10 * 1000;

export const RESPONSE_ACTIONS = {
  redirect: 'redirect',
  poll: 'poll',
  webauthnCreate: 'webauthnCreate',
  webauthnGet: 'webauthnGet',
  walletGet: 'walletGet',
  nativeBridge: 'nativeBridge',
  loadForm: 'loadForm',
};

export const CUSTOM_INTERACTIONS = {
  submit: 'submit',
  polling: 'polling',
};

export const HAS_DYNAMIC_VALUES_ATTR_NAME = 'data-has-dynamic-attr-values';

export const ELEMENTS_TO_IGNORE_ENTER_KEY_ON = [
  'descope-multi-select-combo-box',
  'descope-text-area',
];

export const SDK_SCRIPTS_LOAD_TIMEOUT = 5000;

// The script id of the client-signals connector (content repo,
// connectors/templates/client-signals/metadata.json). Not loaded in preview.
export const CLIENT_SIGNALS_SCRIPT_ID = 'clientSignals';

// Password manager extensions can leave navigator.credentials.get/create
// pending for minutes after their prompt is dismissed, with no signal we can
// observe. Long on purpose, so a slow but genuine passkey is not cut off.
export const WEBAUTHN_TIMEOUT = 90000;

export const DESCOPE_LAST_AUTH_BADGE_COMPONENT =
  'descope-attachment[data-type="last-auth-badge"]';

export const DESCOPE_LAST_AUTH_IN_FLIGHT_LOCAL_STORAGE_KEY =
  'dls_last_auth_in_flight';
