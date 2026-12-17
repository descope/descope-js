/** @jest-environment node */
import { NextRequest } from 'next/server';
import authMiddleware from '../../src/server/authMiddleware';
import {
	MAX_RETURN_TO_LENGTH,
	RETURN_TO_COOKIE
} from '../../src/server/constants';

const mockValidateJwt = jest.fn();
jest.mock('@descope/node-sdk', () => {
	const res = jest.fn(() => ({
		validateJwt: (...args: unknown[]) => mockValidateJwt(...args)
	}));
	(res as any).SessionTokenCookieName = 'DS';
	return res;
});

const request = (path: string, headers: Record<string, string> = {}) =>
	new NextRequest(`https://app.example.com${path}`, { headers });

describe('return to requested page', () => {
	beforeEach(() => {
		process.env.DESCOPE_PROJECT_ID = 'project1';
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
	});

	it('remembers the requested page on a full page load by default', async () => {
		const res = await authMiddleware()(
			request('/admin?tab=users', { 'sec-fetch-dest': 'document' })
		);
		expect(res.headers.get('location')).toContain('/sign-in');
		expect(res.cookies.get(RETURN_TO_COOKIE)).toMatchObject({
			value: '/admin?tab=users',
			httpOnly: false,
			secure: true,
			sameSite: 'lax',
			path: '/sign-in'
		});
	});

	it('does not set the cookie for fetches or when turned off', async () => {
		const fetched = await authMiddleware()(
			request('/admin', { 'sec-fetch-dest': 'empty' })
		);
		const off = await authMiddleware({ rememberReturnTo: false })(
			request('/admin', { 'sec-fetch-dest': 'document' })
		);
		expect(fetched.cookies.get(RETURN_TO_COOKIE)).toBeUndefined();
		expect(off.cookies.get(RETURN_TO_COOKIE)).toMatchObject({
			value: '',
			path: '/sign-in'
		});
	});

	it('scopes the cookie to the sign-in URL the browser loads, with basePath', async () => {
		const req = new NextRequest('https://app.example.com/app/admin', {
			headers: { 'sec-fetch-dest': 'document' },
			nextConfig: { basePath: '/app' }
		});
		const res = await authMiddleware()(req);
		expect(res.headers.get('location')).toBe(
			'https://app.example.com/app/sign-in'
		);
		expect(res.cookies.get(RETURN_TO_COOKIE)?.path).toBe('/app/sign-in');
	});

	it('scopes the cookie to a custom sign-in route', async () => {
		const res = await authMiddleware({ redirectUrl: '/login?x=1' })(
			request('/admin', { 'sec-fetch-dest': 'document' })
		);
		expect(res.cookies.get(RETURN_TO_COOKIE)?.path).toBe('/login');
	});

	it('remembers a path at the length limit', async () => {
		const path = `/${'a'.repeat(MAX_RETURN_TO_LENGTH - 1)}`;
		const res = await authMiddleware()(
			request(path, { 'sec-fetch-dest': 'document' })
		);
		expect(res.cookies.get(RETURN_TO_COOKIE)?.value).toBe(path);
	});

	it('skips a longer path and removes an older value', async () => {
		const res = await authMiddleware()(
			request(`/${'a'.repeat(MAX_RETURN_TO_LENGTH)}`, {
				'sec-fetch-dest': 'document',
				cookie: `${RETURN_TO_COOKIE}=%2Fold`
			})
		);
		expect(res.headers.get('location')).toContain('/sign-in');
		expect(res.cookies.get(RETURN_TO_COOKIE)?.value).toBe('');
	});
});
