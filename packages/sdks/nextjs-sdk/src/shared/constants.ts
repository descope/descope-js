// Replaced in build time
declare const BUILD_VERSION: string;

export const baseHeaders = {
	'x-descope-sdk-name': 'nextjs',
	'x-descope-sdk-version': BUILD_VERSION
};

// keep in sync with src/server/constants.ts
export const RETURN_TO_COOKIE = 'descope-return-to';
