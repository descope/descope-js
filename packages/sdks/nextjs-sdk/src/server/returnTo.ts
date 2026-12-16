import { cookies } from 'next/headers';
import { RETURN_TO_COOKIE } from './constants';

// The cookie comes from the browser, so make sure it can't send users to another site.
// Parse instead of string checks: browsers strip tabs and newlines from URLs, so
// "/\t/evil.com" passes a startsWith('/') check and still leaves the site.
const toSafePath = (value: string): string | undefined => {
	try {
		const base = 'http://app.invalid'; // placeholder origin, only used for parsing
		const url = new URL(value, base);
		if (url.origin !== base || url.pathname.startsWith('//')) {
			return undefined;
		}
		return url.pathname + url.search + url.hash;
	} catch {
		return undefined;
	}
};

// returns the page the user asked for before authMiddleware redirected to sign-in,
// or the fallback if there isn't one
// requires authMiddleware({ rememberReturnTo: true })
// In Pages Router, pass the request from getServerSideProps - next/headers cookies() is not available there
export const getReturnTo = async (
	fallback = '/',
	req?: { cookies: Partial<Record<string, string>> }
): Promise<string> => {
	const value = req
		? req.cookies[RETURN_TO_COOKIE]
		: (await cookies()).get(RETURN_TO_COOKIE)?.value;
	return (value && toSafePath(value)) || fallback;
};
