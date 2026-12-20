// Replaced in build time
declare const BUILD_VERSION: string;

export const baseHeaders = {
	'x-descope-sdk-name': 'nextjs',
	'x-descope-sdk-version': BUILD_VERSION
};

// the page authMiddleware redirected from when it sent the user to sign-in
export const REDIRECTED_FROM_COOKIE = 'descope-redirected-from';

// the cookie goes out on every request, so longer paths are not stored
export const MAX_REDIRECTED_FROM_LENGTH = 1024;
