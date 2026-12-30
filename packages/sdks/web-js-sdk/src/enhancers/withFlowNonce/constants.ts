export const FLOW_NONCE_PREFIX = 'descopeFlowNonce';
export const FLOW_NONCE_HEADER = 'X-Descope-Flow-Nonce';

export const FLOW_START_PATH = '/v1/flow/start';
export const FLOW_NEXT_PATH = '/v1/flow/next';
// read-only: sends the nonce, never stores one from its response
export const FLOW_SCREEN_CONDITIONS_PATH = '/v1/flow/screen/condition/evaluate';
// data source endpoints (see @descope/components-data-sources) bind requests to the rendered
// screen with the flow nonce
export const FLOW_DATA_SOURCE_PATH_PREFIX = '/v1/flow/ds/';

export const FLOW_NEXT_TTL = 3 * 60 * 60; // 3 hours in seconds
export const FLOW_START_TTL = 2 * 24 * 60 * 60; // 2 days in seconds
