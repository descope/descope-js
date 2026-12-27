// Replaced in build time
declare const BUILD_VERSION: string;

export const DESCOPE_SESSION_HEADER = 'x-descope-session';

export const baseHeaders = {
	'x-descope-sdk-name': 'nextjs',
	'x-descope-sdk-version': BUILD_VERSION
};

export const DEFAULT_PUBLIC_ROUTES = {
	signIn: process.env.SIGN_IN_ROUTE || '/sign-in',
	signUp: process.env.SIGN_UP_ROUTE || '/sign-up'
};

// the page authMiddleware redirected from when it sent the user to sign-in
// duplicated from src/shared/constants.ts: a runtime import from outside src/server
// moves the server build output away from the path package.json exports
export const REDIRECTED_FROM_COOKIE = 'descope-redirected-from';

// the cookie goes out on every request, so longer paths are not stored
export const MAX_REDIRECTED_FROM_LENGTH = 1024;
