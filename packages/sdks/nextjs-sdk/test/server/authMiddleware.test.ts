import { NextRequest, NextResponse } from 'next/server';
import authMiddleware from '../../src/server/authMiddleware';
import { DEFAULT_PUBLIC_ROUTES } from '../../src/server/constants';

const mockValidateJwt = jest.fn();
jest.mock('@descope/node-sdk', () => {
	const res = jest.fn(() => ({
		validateJwt: mockValidateJwt
	}));
	(res as any).SessionTokenCookieName = 'DS';
	return res;
});

jest.mock('next/server', () => ({
	NextResponse: {
		redirect: jest.fn(),
		next: jest.fn()
	}
}));

// Utility function to create a mock NextRequest
const createMockNextRequest = (
	options: {
		headers?: Record<string, string>;
		cookies?: Record<string, string>;
		pathname?: string;
	} = {}
) =>
	({
		headers: new Headers(options.headers),
		cookies: {
			get: (name: string) =>
				options.cookies?.[name] ? { value: options.cookies[name] } : undefined
		},
		nextUrl: {
			pathname: options.pathname || '/',
			clone: jest.fn(() => ({ pathname: options.pathname || '/' }))
		}
	}) as unknown as NextRequest;

describe('authMiddleware', () => {
	beforeEach(() => {
		// Set process.env.DESCOPE_PROJECT_ID to avoid errors
		process.env.DESCOPE_PROJECT_ID = 'project1';
		(NextResponse.redirect as jest.Mock).mockImplementation((url) => url);
		(NextResponse.next as jest.Mock).mockImplementation(() => ({
			headers: { set: jest.fn() },
			request: jest.fn()
		}));
	});

	afterEach(() => {
		jest.resetAllMocks();
		(NextResponse.redirect as jest.Mock).mockReset();
		(NextResponse.next as jest.Mock).mockReset();
		mockValidateJwt?.mockReset();
	});

	it('redirects unauthenticated users for non-public routes', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware();
		const mockReq = createMockNextRequest({ pathname: '/private' });

		const response = await middleware(mockReq);
		expect(NextResponse.redirect).toHaveBeenCalledWith(expect.anything());
		expect(response).toEqual({
			pathname: DEFAULT_PUBLIC_ROUTES.signIn
		});
	});

	it('allows unauthenticated users for public routes and removes unvalidated session headers', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({
			publicRoutes: ['/sign-in', '/sign-up']
		});
		const mockReq = createMockNextRequest({
			pathname: '/sign-in',
			headers: { 'x-descope-session': 'unvalidated-session' }
		});

		await middleware(mockReq);
		// Expect the middleware not to redirect
		expect(NextResponse.redirect).not.toHaveBeenCalled();
		const headersArg = (NextResponse.next as any as jest.Mock).mock.lastCall[0]
			.request.headers;
		expect(headersArg.get('x-descope-session')).toBeNull();
	});

	it('redirects unauthenticated users for private routes', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({
			privateRoutes: ['/private']
		});
		const mockReq = createMockNextRequest({ pathname: '/private' });

		const response = await middleware(mockReq);
		expect(NextResponse.redirect).toHaveBeenCalledWith(expect.anything());
		expect(response).toEqual({
			pathname: DEFAULT_PUBLIC_ROUTES.signIn
		});
	});

	it('allows authenticated users for private routes without adding session headers', async () => {
		// Mock validateJwt to simulate an authenticated user
		const authInfo = {
			jwt: 'validJwt',
			token: { iss: 'project-1', sub: 'user-123' }
		};
		mockValidateJwt.mockImplementation(() => authInfo);

		const middleware = authMiddleware({
			privateRoutes: ['/private']
		});
		const mockReq = createMockNextRequest({
			pathname: '/private',
			headers: {
				Authorization: 'Bearer validJwt',
				'x-descope-session': 'unvalidated-session'
			}
		});

		await middleware(mockReq);
		// Expect no redirect and check if response contains session headers
		expect(NextResponse.redirect).not.toHaveBeenCalled();
		expect(NextResponse.next).toHaveBeenCalled();

		const headersArg = (NextResponse.next as any as jest.Mock).mock.lastCall[0]
			.request.headers;
		expect(headersArg.get('Authorization')).toBe('Bearer validJwt');
		expect(headersArg.get('x-descope-session')).toBeNull();
	});

	it('allows unauthenticated users for public routes when both public and private routes are defined', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({
			publicRoutes: ['/sign-in'],
			privateRoutes: ['/private']
		});
		const mockReq = createMockNextRequest({ pathname: '/sign-in' });

		await middleware(mockReq);
		expect(NextResponse.redirect).not.toHaveBeenCalled();
	});

	it('redirects unauthenticated users for private routes when both public and private routes are defined', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({
			publicRoutes: ['/sign-in'],
			privateRoutes: ['/private']
		});
		const mockReq = createMockNextRequest({ pathname: '/other-route' });

		const response = await middleware(mockReq);
		expect(NextResponse.redirect).toHaveBeenCalledWith(expect.anything());
		expect(response).toEqual({
			pathname: DEFAULT_PUBLIC_ROUTES.signIn
		});
	});

	it('allows authenticated users for non-public routes without adding session headers', async () => {
		// Mock validateJwt to simulate an authenticated user
		const authInfo = {
			jwt: 'validJwt',
			token: { iss: 'project-1', sub: 'user-123' }
		};
		mockValidateJwt.mockImplementation(() => authInfo);

		const middleware = authMiddleware();
		const mockReq = createMockNextRequest({
			pathname: '/private',
			headers: { Authorization: 'Bearer validJwt' }
		});

		await middleware(mockReq);
		// Expect no redirect and check if response contains session headers
		expect(NextResponse.redirect).not.toHaveBeenCalled();
		expect(NextResponse.next).toHaveBeenCalled();

		const headersArg = (NextResponse.next as any as jest.Mock).mock.lastCall[0]
			.request.headers;
		expect(headersArg.get('x-descope-session')).toBeNull();
	});

	it('redirects unauthenticated users for private routes matching wildcard patterns', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));

		const middleware = authMiddleware({
			privateRoutes: ['/private/*']
		});

		// Mock request to a route matching the wildcard pattern
		const mockReq = createMockNextRequest({ pathname: '/private/dashboard' });

		const response = await middleware(mockReq);

		// Expect a redirect since the user is unauthenticated
		expect(NextResponse.redirect).toHaveBeenCalledWith(expect.anything());
		expect(response).toEqual({
			pathname: DEFAULT_PUBLIC_ROUTES.signIn
		});
	});

	it('allows authenticated users for private routes matching wildcard patterns', async () => {
		const authInfo = {
			jwt: 'validJwt',
			token: { iss: 'project-1', sub: 'user-123' }
		};
		mockValidateJwt.mockImplementation(() => authInfo);

		const middleware = authMiddleware({
			privateRoutes: ['/private/*']
		});

		const mockReq = createMockNextRequest({
			pathname: '/private/settings',
			headers: { Authorization: 'Bearer validJwt' }
		});

		await middleware(mockReq);

		// Expect no redirect and that no internal session header is set
		expect(NextResponse.redirect).not.toHaveBeenCalled();
		expect(NextResponse.next).toHaveBeenCalled();

		const headersArg = (NextResponse.next as any as jest.Mock).mock.lastCall[0]
			.request.headers;
		expect(headersArg.get('x-descope-session')).toBeNull();
	});

	it('allows unauthenticated users for public routes matching wildcard patterns', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));

		const middleware = authMiddleware({
			publicRoutes: ['/public/*']
		});

		// Mock request to a route matching the wildcard pattern
		const mockReq = createMockNextRequest({ pathname: '/public/info' });

		await middleware(mockReq);

		// Expect no redirect since it's a public route
		expect(NextResponse.redirect).not.toHaveBeenCalled();
		expect(NextResponse.next).toHaveBeenCalled();
	});

	it('redirects unauthenticated users for nested paths under a private wildcard route', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({ privateRoutes: ['/admin/*'] });

		await middleware(createMockNextRequest({ pathname: '/admin' }));
		await middleware(createMockNextRequest({ pathname: '/admin/' }));
		await middleware(createMockNextRequest({ pathname: '/admin/users/42' }));

		expect(NextResponse.redirect).toHaveBeenCalledTimes(3);
		expect(NextResponse.next).not.toHaveBeenCalled();
	});

	it('covers the base path of a private route ending with a double wildcard', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({ privateRoutes: ['/app/**'] });

		await middleware(createMockNextRequest({ pathname: '/app/' }));
		await middleware(createMockNextRequest({ pathname: '/app/a/b' }));

		expect(NextResponse.redirect).toHaveBeenCalledTimes(2);
		expect(NextResponse.next).not.toHaveBeenCalled();
	});

	it('redirects unauthenticated users for nested paths under an exact private route', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({ privateRoutes: ['/dashboard'] });

		await middleware(createMockNextRequest({ pathname: '/dashboard' }));
		await middleware(
			createMockNextRequest({ pathname: '/dashboard/settings' })
		);
		await middleware(createMockNextRequest({ pathname: '/dashboard/a/b' }));

		expect(NextResponse.redirect).toHaveBeenCalledTimes(3);
		expect(NextResponse.next).not.toHaveBeenCalled();
	});

	it('ignores a trailing slash on a configured private route', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({
			privateRoutes: ['/admin/', '/api/*/']
		});

		await middleware(createMockNextRequest({ pathname: '/admin' }));
		await middleware(createMockNextRequest({ pathname: '/admin/users/42' }));
		await middleware(createMockNextRequest({ pathname: '/api/v1/orders' }));

		expect(NextResponse.redirect).toHaveBeenCalledTimes(3);
		expect(NextResponse.next).not.toHaveBeenCalled();
	});

	it('lets a private wildcard span segments in the middle of a route', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({
			privateRoutes: ['/org/*/settings']
		});

		await middleware(
			createMockNextRequest({ pathname: '/org/acme/team/settings/billing' })
		);
		expect(NextResponse.redirect).toHaveBeenCalledTimes(1);

		await middleware(createMockNextRequest({ pathname: '/org/acme' }));
		expect(NextResponse.next).toHaveBeenCalledTimes(1);
	});

	it('keeps look-alike and unrelated paths public when privateRoutes is set', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({ privateRoutes: ['/admin/*', '/'] });

		await middleware(createMockNextRequest({ pathname: '/administrator' }));
		await middleware(createMockNextRequest({ pathname: '/about' }));
		expect(NextResponse.redirect).not.toHaveBeenCalled();
		expect(NextResponse.next).toHaveBeenCalledTimes(2);

		await middleware(createMockNextRequest({ pathname: '/' }));
		expect(NextResponse.redirect).toHaveBeenCalledTimes(1);
	});

	it('keeps public wildcard routes to a single segment', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const middleware = authMiddleware({ publicRoutes: ['/public/*'] });

		await middleware(createMockNextRequest({ pathname: '/public/a/b' }));

		expect(NextResponse.redirect).toHaveBeenCalledTimes(1);
	});

	it('blocks unauthenticated users and redirects to custom URL', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const customRedirectUrl = '/custom-sign-in';
		const middleware = authMiddleware({ redirectUrl: customRedirectUrl });
		const mockReq = createMockNextRequest({ pathname: '/private' });

		await middleware(mockReq);
		expect(NextResponse.redirect).toHaveBeenCalledWith({
			pathname: customRedirectUrl
		});
	});

	it('support and redirect url with search params', async () => {
		mockValidateJwt.mockRejectedValue(new Error('Invalid JWT'));
		const customRedirectUrl = '/custom-sign-in?redirect=/another-path';
		const middleware = authMiddleware({ redirectUrl: customRedirectUrl });
		const mockReq = createMockNextRequest({ pathname: '/private' });

		await middleware(mockReq);
		expect(NextResponse.redirect).toHaveBeenCalledWith({
			pathname: '/custom-sign-in',
			search: `redirect=${encodeURIComponent('/another-path')}`
		});
	});

	it('uses custom sessionCookieName when provided', async () => {
		const authInfo = {
			jwt: 'validJwt',
			token: { iss: 'project-1', sub: 'user-123' }
		};
		mockValidateJwt.mockImplementation(() => authInfo);

		const customCookieName = 'CUSTOM_SESSION';
		const middleware = authMiddleware({
			sessionCookieName: customCookieName
		});

		const mockReq = createMockNextRequest({
			pathname: '/private',
			cookies: { [customCookieName]: 'validJwt' }
		});

		await middleware(mockReq);

		// Expect no redirect and that no internal session header is set
		expect(NextResponse.redirect).not.toHaveBeenCalled();
		expect(NextResponse.next).toHaveBeenCalled();

		const headersArg = (NextResponse.next as any as jest.Mock).mock.lastCall[0]
			.request.headers;
		expect(headersArg.get('x-descope-session')).toBeNull();
	});

	describe('Refresh token validation', () => {
		it('validates refresh token when session JWT fails', async () => {
			// First call fails (session JWT), second call succeeds (refresh token)
			mockValidateJwt
				.mockRejectedValueOnce(new Error('Session JWT expired'))
				.mockResolvedValueOnce({
					jwt: 'validRefreshJwt',
					token: { iss: 'project-1', sub: 'user-123' }
				});

			const middleware = authMiddleware();
			const mockReq = createMockNextRequest({
				pathname: '/private',
				headers: { 'x-descope-session': 'unvalidated-session' },
				cookies: { DS: 'expiredSessionJwt', DSR: 'validRefreshJwt' }
			});

			await middleware(mockReq);

			// Expect validateJwt to be called twice
			expect(mockValidateJwt).toHaveBeenCalledTimes(2);
			expect(mockValidateJwt).toHaveBeenNthCalledWith(1, 'expiredSessionJwt');
			expect(mockValidateJwt).toHaveBeenNthCalledWith(2, 'validRefreshJwt');

			// Expect no redirect since refresh token is valid
			expect(NextResponse.redirect).not.toHaveBeenCalled();
			expect(NextResponse.next).toHaveBeenCalled();
		});

		it('redirects when both session JWT and refresh token fail', async () => {
			// Both calls fail
			mockValidateJwt
				.mockRejectedValueOnce(new Error('Session JWT expired'))
				.mockRejectedValueOnce(new Error('Refresh token expired'));

			const middleware = authMiddleware();
			const mockReq = createMockNextRequest({
				pathname: '/private',
				cookies: { DS: 'expiredSessionJwt', DSR: 'expiredRefreshJwt' }
			});

			const response = await middleware(mockReq);

			// Expect validateJwt to be called twice
			expect(mockValidateJwt).toHaveBeenCalledTimes(2);

			// Expect redirect since both tokens are invalid
			expect(NextResponse.redirect).toHaveBeenCalledWith(expect.anything());
			expect(response).toEqual({
				pathname: DEFAULT_PUBLIC_ROUTES.signIn
			});
		});

		it('redirects when session JWT fails and no refresh token exists', async () => {
			mockValidateJwt.mockRejectedValueOnce(new Error('Session JWT expired'));

			const middleware = authMiddleware();
			const mockReq = createMockNextRequest({
				pathname: '/private',
				cookies: { DS: 'expiredSessionJwt' } // No refresh token
			});

			const response = await middleware(mockReq);

			// Expect validateJwt to be called only once (session JWT)
			expect(mockValidateJwt).toHaveBeenCalledTimes(1);

			// Expect redirect since no refresh token is available
			expect(NextResponse.redirect).toHaveBeenCalledWith(expect.anything());
			expect(response).toEqual({
				pathname: DEFAULT_PUBLIC_ROUTES.signIn
			});
		});

		it('uses custom refreshTokenCookieName when provided', async () => {
			// First call fails (session JWT), second call succeeds (refresh token)
			mockValidateJwt
				.mockRejectedValueOnce(new Error('Session JWT expired'))
				.mockResolvedValueOnce({
					jwt: 'validRefreshJwt',
					token: { iss: 'project-1', sub: 'user-123' }
				});

			const customRefreshCookieName = 'CUSTOM_REFRESH';
			const middleware = authMiddleware({
				refreshTokenCookieName: customRefreshCookieName
			});

			const mockReq = createMockNextRequest({
				pathname: '/private',
				cookies: {
					DS: 'expiredSessionJwt',
					[customRefreshCookieName]: 'validRefreshJwt'
				}
			});

			await middleware(mockReq);

			// Expect validateJwt to be called twice with correct tokens
			expect(mockValidateJwt).toHaveBeenCalledTimes(2);
			expect(mockValidateJwt).toHaveBeenNthCalledWith(2, 'validRefreshJwt');

			// Expect no redirect since refresh token is valid
			expect(NextResponse.redirect).not.toHaveBeenCalled();
		});

		it('does not add refresh token validation result to session headers', async () => {
			// First call fails (session JWT), second call succeeds (refresh token)
			const refreshAuthInfo = {
				jwt: 'validRefreshJwt',
				token: { iss: 'project-1', sub: 'user-123', exp: 1234567890 }
			};
			mockValidateJwt
				.mockRejectedValueOnce(new Error('Session JWT expired'))
				.mockResolvedValueOnce(refreshAuthInfo);

			const middleware = authMiddleware();
			const mockReq = createMockNextRequest({
				pathname: '/private',
				cookies: { DS: 'expiredSessionJwt', DSR: 'validRefreshJwt' }
			});

			await middleware(mockReq);

			expect(NextResponse.next).toHaveBeenCalled();

			// Verify that session headers are NOT set (because we don't add refresh token validation to headers)
			const headersArg = (NextResponse.next as any as jest.Mock).mock
				.lastCall[0].request.headers;
			expect(headersArg.get('x-descope-session')).toBeNull();
		});

		it('skips refresh token validation when skipRefreshTokenValidation is true', async () => {
			// Session JWT fails, refresh token should never be validated
			mockValidateJwt.mockRejectedValueOnce(new Error('Session JWT expired'));

			const middleware = authMiddleware({
				skipRefreshTokenValidation: true
			});
			const mockReq = createMockNextRequest({
				pathname: '/private',
				cookies: { DS: 'expiredSessionJwt', DSR: 'validRefreshJwt' }
			});

			await middleware(mockReq);

			// Only the session JWT is validated
			expect(mockValidateJwt).toHaveBeenCalledTimes(1);
			expect(mockValidateJwt).toHaveBeenCalledWith('expiredSessionJwt');

			// Expect redirect since the session token is the only thing that counts
			expect(NextResponse.redirect).toHaveBeenCalled();
		});

		it('allows access with a valid session token when skipRefreshTokenValidation is true', async () => {
			mockValidateJwt.mockResolvedValueOnce({
				jwt: 'validSessionJwt',
				token: { iss: 'project-1', sub: 'user-123' }
			});

			const middleware = authMiddleware({
				skipRefreshTokenValidation: true
			});
			const mockReq = createMockNextRequest({
				pathname: '/private',
				cookies: { DS: 'validSessionJwt', DSR: 'validRefreshJwt' }
			});

			await middleware(mockReq);

			expect(mockValidateJwt).toHaveBeenCalledTimes(1);
			expect(mockValidateJwt).toHaveBeenCalledWith('validSessionJwt');

			expect(NextResponse.redirect).not.toHaveBeenCalled();
			expect(NextResponse.next).toHaveBeenCalled();
		});

		it('allows access to public routes even when both tokens fail', async () => {
			// Both calls fail
			mockValidateJwt
				.mockRejectedValueOnce(new Error('Session JWT expired'))
				.mockRejectedValueOnce(new Error('Refresh token expired'));

			const middleware = authMiddleware({
				publicRoutes: ['/public']
			});
			const mockReq = createMockNextRequest({
				pathname: '/public',
				cookies: { DS: 'expiredSessionJwt', DSR: 'expiredRefreshJwt' }
			});

			await middleware(mockReq);

			// Expect no redirect for public routes
			expect(NextResponse.redirect).not.toHaveBeenCalled();
			expect(NextResponse.next).toHaveBeenCalled();
		});
	});
});
