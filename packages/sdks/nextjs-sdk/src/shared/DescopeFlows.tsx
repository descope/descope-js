'use client';

/* eslint-disable import/exports-last, prefer-arrow/prefer-arrow-functions */

import React from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import type {
	Descope as DescopeWC,
	SignInFlow as SignInFlowWC,
	SignUpFlow as SignUpFlowWC,
	SignUpOrInFlow as SignUpOrInFlowWC
} from '@descope/react-sdk';
import {
	baseHeaders as nextBaseHeaders,
	REDIRECTED_FROM_COOKIE
} from './constants';
import { getCookie } from './utils';

// The page authMiddleware redirected from when it sent the user to sign-in.
// The cookie can be changed by the user, so only accept a path on this site.
// Not cleared after use: with a magic link, the tab that opens the link and the tab
// that waits for it both succeed and both need it. It expires after an hour, and the
// next redirect to sign-in overwrites it.
const getRedirectedFrom = (
	logger: Partial<Pick<Console, 'warn'>> = console
): string | undefined => {
	const value = getCookie(REDIRECTED_FROM_COOKIE);
	if (!value) return undefined;
	try {
		const url = new URL(value, window.location.origin);
		// "/.//evil.com" keeps this origin but its path becomes "//evil.com",
		// which the router would treat as another site
		if (
			url.origin !== window.location.origin ||
			url.pathname.startsWith('//')
		) {
			// ILogger is a Partial, so an app's logger may have no warn
			(logger.warn ? logger : console).warn(
				'[Descope] Ignoring an unsafe redirect URL:',
				value
			);
			return undefined;
		}
		return url.pathname + url.search + url.hash;
	} catch {
		return undefined;
	}
};

interface RedirectAddon {
	redirectAfterSuccess?: string;
	redirectAfterError?: string;
	// after success, go to the page authMiddleware redirected from when it sent the user
	// to sign-in. It takes priority over redirectAfterSuccess, which is the fallback
	redirectToPreviousUrl?: boolean;
}

type WithRedirect<T> = T & RedirectAddon;

export type BaseDescopeProps = React.ComponentProps<typeof DescopeWC>;
export type BaseSignInFlowProps = React.ComponentProps<typeof SignInFlowWC>;
export type BaseSignUpFlowProps = React.ComponentProps<typeof SignUpFlowWC>;
export type BaseSignUpOrInFlowProps = React.ComponentProps<
	typeof SignUpOrInFlowWC
>;

export interface DescopeProps extends BaseDescopeProps, RedirectAddon {}
export interface SignInFlowProps extends BaseSignInFlowProps, RedirectAddon {}
export interface SignUpFlowProps extends BaseSignUpFlowProps, RedirectAddon {}
export interface SignUpOrInFlowProps
	extends BaseSignUpOrInFlowProps,
		RedirectAddon {}

type AnyFlowProps =
	| DescopeProps
	| SignInFlowProps
	| SignUpFlowProps
	| SignUpOrInFlowProps;
/**
 * Dynamically loads the underlying Descope React component and wraps it with optional
 * redirect handling (redirectAfterSuccess / redirectAfterError). SSR is disabled.
 * The returned component preserves the original SDK prop surface plus redirect props.
 */
function createDescopeWrapper<T extends AnyFlowProps>(
	componentName: string
): React.ComponentType<T> {
	return dynamic<T>(
		() =>
			import('@descope/react-sdk').then((mod: any) => {
				if (mod.baseHeaders) Object.assign(mod.baseHeaders, nextBaseHeaders);
				const Inner = mod[componentName] as React.ComponentType<any>;
				const Wrapped: React.FC<WithRedirect<T>> = ({
					redirectAfterSuccess = '',
					redirectAfterError = '',
					redirectToPreviousUrl = false,
					...rest
				}) => {
					const router = useRouter();
					// we purposefully allow index access because we don't know exact handler names ahead; use a mutable copy
					const forwarded = { ...rest } as T;
					if (redirectAfterSuccess || redirectToPreviousUrl) {
						const original = forwarded.onSuccess as
							| ((...a: any[]) => void)
							| undefined;
						forwarded.onSuccess = (...args: any[]) => {
							original?.(...args);
							const target =
								(redirectToPreviousUrl &&
									getRedirectedFrom(
										forwarded.logger as
											| Partial<Pick<Console, 'warn'>>
											| undefined
									)) ||
								redirectAfterSuccess;
							if (target) router.push(target);
						};
					}
					if (redirectAfterError) {
						const original = forwarded.onError as
							| ((...a: any[]) => void)
							| undefined;
						forwarded.onError = (...args: any[]) => {
							original?.(...args);
							router.push(redirectAfterError);
						};
					}
					return React.createElement(Inner, forwarded);
				};
				(Wrapped as any).displayName = `Descope${componentName}`;
				return { default: Wrapped };
			}),
		{ ssr: false }
	);
}

export const Descope = createDescopeWrapper<DescopeProps>('Descope');
export const SignInFlow = createDescopeWrapper<SignInFlowProps>('SignInFlow');
export const SignUpFlow = createDescopeWrapper<SignUpFlowProps>('SignUpFlow');
export const SignUpOrInFlow =
	createDescopeWrapper<SignUpOrInFlowProps>('SignUpOrInFlow');
