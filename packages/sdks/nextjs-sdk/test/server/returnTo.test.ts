/** @jest-environment node */
import { NextRequest } from 'next/server';
import authMiddleware from '../../src/server/authMiddleware';
import { getReturnTo } from '../../src/server/returnTo';
import { RETURN_TO_COOKIE } from '../../src/server/constants';

const mockValidateJwt = jest.fn();
jest.mock('@descope/node-sdk', () => {
	const res = jest.fn(() => ({
		validateJwt: (...args: unknown[]) => mockValidateJwt(...args)
	}));
	(res as any).SessionTokenCookieName = 'DS';
	return res;
});

const mockCookieGet = jest.fn();
jest.mock('next/headers', () => ({
	cookies: async () => ({ get: mockCookieGet })
}));

const request = (headers: Record<string, string> = {}) =>
	new NextRequest('https://app.example.com/admin?tab=users', { headers });

describe('return to requested page', () => {
	beforeEach(() => {
		process.env.DESCOPE_PROJECT_ID = 'project1';
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
	});

	it('remembers the requested page on a full page load', async () => {
		const res = await authMiddleware({ rememberReturnTo: true })(
			request({ 'sec-fetch-dest': 'document' })
		);
		expect(res.headers.get('location')).toContain('/sign-in');
		expect(res.cookies.get(RETURN_TO_COOKIE)).toMatchObject({
			value: '/admin?tab=users',
			httpOnly: true,
			secure: true,
			sameSite: 'lax'
		});
	});

	it('does not set the cookie for fetches or when not opted in', async () => {
		const fetched = await authMiddleware({ rememberReturnTo: true })(
			request({ 'sec-fetch-dest': 'empty' })
		);
		const optedOut = await authMiddleware()(
			request({ 'sec-fetch-dest': 'document' })
		);
		expect(fetched.cookies.get(RETURN_TO_COOKIE)).toBeUndefined();
		expect(optedOut.cookies.get(RETURN_TO_COOKIE)).toBeUndefined();
	});

	it('clears the cookie once the user is signed in', async () => {
		mockValidateJwt.mockResolvedValue({});
		const res = await authMiddleware({ rememberReturnTo: true })(
			request({ cookie: `${RETURN_TO_COOKIE}=/admin` })
		);
		expect(res.cookies.get(RETURN_TO_COOKIE)?.value).toBe('');
	});

	it.each([
		['/admin?tab=users', '/admin?tab=users'],
		[undefined, '/home'],
		['https://evil.com', '/home'],
		['//evil.com', '/home'],
		['/\\evil.com', '/home'],
		['/\t/evil.com', '/home'],
		['/.//evil.com', '/home'],
		['data:text/html,x', '/home']
	])('getReturnTo resolves %j to %s', async (value, expected) => {
		mockCookieGet.mockReturnValue(value && { value });
		expect(await getReturnTo('/home')).toBe(expected);

		// Pages Router: reads from the request, without next/headers
		mockCookieGet.mockClear();
		const req = { cookies: { [RETURN_TO_COOKIE]: value } };
		expect(await getReturnTo('/home', req)).toBe(expected);
		expect(mockCookieGet).not.toHaveBeenCalled();
	});
});
