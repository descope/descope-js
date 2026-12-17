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
import { baseHeaders as nextBaseHeaders, RETURN_TO_COOKIE } from './constants';

// Reads the page authMiddleware remembered before sending the user to sign-in.
// The cookie can be changed by the user, so only accept paths inside this app.
// Parse instead of string checks: browsers strip tabs and newlines from URLs, so
// "/\t/evil.com" passes a startsWith('/') check and still leaves the site.
const takeReturnTo = (): string | undefined => {
	const value = document.cookie
		.split('; ')
		.find((c) => c.startsWith(`${RETURN_TO_COOKIE}=`))
		?.slice(RETURN_TO_COOKIE.length + 1);
	// not cleared: with a magic link, the tab that opens the link and the tab that waits
	// for it both succeed and both need the value. It expires, and the next redirect
	// to sign-in overwrites it
	if (!value) return undefined;
	try {
		const base = 'http://app.invalid'; // placeholder origin, only used for parsing
		const url = new URL(decodeURIComponent(value), base);
		if (url.origin !== base || url.pathname.startsWith('//')) return undefined;
		return url.pathname + url.search + url.hash;
	} catch {
		return undefined;
	}
};

interface RedirectAddon {
	redirectAfterSuccess?: string;
	redirectAfterError?: string;
	// after success, go to the page the user asked for before authMiddleware sent them
	// to sign-in. redirectAfterSuccess is the fallback when there isn't one
	returnToRequestedPage?: boolean;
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
					returnToRequestedPage = false,
					...rest
				}) => {
					const router = useRouter();
					// we purposefully allow index access because we don't know exact handler names ahead; use a mutable copy
					const forwarded = { ...rest } as T;
					if (redirectAfterSuccess || returnToRequestedPage) {
						const original = forwarded.onSuccess as
							| ((...a: any[]) => void)
							| undefined;
						forwarded.onSuccess = (...args: any[]) => {
							original?.(...args);
							const target =
								(returnToRequestedPage && takeReturnTo()) ||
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
