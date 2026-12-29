// Replaced in build time
declare const BUILD_VERSION: string;

export const baseHeaders = {
	'x-descope-sdk-name': 'nextjs',
	'x-descope-sdk-version': BUILD_VERSION
};

// the page authMiddleware redirected from when it sent the user to sign-in
// keep in sync with src/server/constants.ts
export const REDIRECTED_FROM_COOKIE = 'descope-redirected-from';
