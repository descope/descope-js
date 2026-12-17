/* eslint-disable testing-library/no-node-access */
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import AuthProvider from '../../src/shared/AuthProvider';
import { Descope } from '../../src/shared/DescopeFlows';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
	useRouter: jest.fn(() => ({ push: mockPush }))
}));

jest.mock('@descope/web-component', () => ({ default: {} }));

describe('Descope Flows', () => {
	beforeEach(() => {
		mockPush.mockClear();
	});

	it('should trigger onSuccess callback and redirect on success event', async () => {
		const onSuccessMock = jest.fn();
		render(
			<AuthProvider projectId="project1">
				<Descope
					flowId="flow1"
					onSuccess={onSuccessMock}
					redirectAfterSuccess="/success-path"
				/>
			</AuthProvider>
		);

		// Wait for the Descope web component to be in the document
		await waitFor(() =>
			expect(document.querySelector('descope-wc')).toBeInTheDocument()
		);

		// Simulate the success event
		fireEvent(
			(document as any).querySelector('descope-wc'),
			new CustomEvent('success', { detail: { some: 'data' } })
		);

		await waitFor(() => {
			expect(onSuccessMock).toHaveBeenCalledWith(
				expect.objectContaining({ detail: { some: 'data' } })
			);
		});

		expect(mockPush).toHaveBeenCalledWith('/success-path');
	});

	describe('returnToRequestedPage', () => {
		afterEach(() => {
			document.cookie = 'descope-return-to=; Max-Age=0; Path=/';
		});

		const succeed = async (props: Record<string, unknown>) => {
			render(
				<AuthProvider projectId="project1">
					<Descope flowId="flow1" {...props} />
				</AuthProvider>
			);
			await waitFor(() =>
				expect(document.querySelector('descope-wc')).toBeInTheDocument()
			);
			fireEvent(
				(document as any).querySelector('descope-wc'),
				new CustomEvent('success', { detail: {} })
			);
		};
		const setReturnTo = (value: string) => {
			document.cookie = `descope-return-to=${value}; Path=/`;
		};

		it('goes to the remembered page before redirectAfterSuccess', async () => {
			setReturnTo(encodeURIComponent('/admin?tab=users'));
			const onSuccess = jest.fn();
			await succeed({
				returnToRequestedPage: true,
				redirectAfterSuccess: '/',
				onSuccess
			});
			await waitFor(() =>
				expect(mockPush).toHaveBeenCalledWith('/admin?tab=users')
			);
			expect(onSuccess).toHaveBeenCalled();
		});

		it('does not see the remembered page outside the sign-in route', async () => {
			// jsdom runs at "/", so a cookie scoped to /sign-in is not visible here
			document.cookie = 'descope-return-to=%2Fadmin; Path=/sign-in';
			await succeed({
				returnToRequestedPage: true,
				redirectAfterSuccess: '/home'
			});
			await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/home'));
		});

		it('ignores the remembered page unless turned on', async () => {
			setReturnTo('%2Fadmin');
			await succeed({ redirectAfterSuccess: '/home' });
			await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/home'));
			expect(mockPush).toHaveBeenCalledTimes(1);
		});

		it('does not navigate without a remembered page or redirectAfterSuccess', async () => {
			await succeed({ returnToRequestedPage: true });
			await new Promise((r) => {
				setTimeout(r, 50);
			});
			expect(mockPush).not.toHaveBeenCalled();
		});

		it.each([
			'https://evil.com',
			'//evil.com',
			'/\\evil.com',
			'/\t/evil.com',
			'/.//evil.com',
			'data:text/html,x'
		])('ignores %j and falls back to redirectAfterSuccess', async (value) => {
			setReturnTo(encodeURIComponent(value));
			await succeed({
				returnToRequestedPage: true,
				redirectAfterSuccess: '/home'
			});
			await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/home'));
		});

		it('falls back on a malformed cookie', async () => {
			setReturnTo('%E0%A4%A');
			await succeed({
				returnToRequestedPage: true,
				redirectAfterSuccess: '/home'
			});
			await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/home'));
		});
	});

	it('should trigger onError callback and redirect on error event', async () => {
		const onErrorMock = jest.fn();
		render(
			<AuthProvider projectId="project1">
				<Descope
					flowId="flow1"
					onError={onErrorMock}
					redirectAfterError="/error-path"
				/>
			</AuthProvider>
		);

		// Wait for the Descope web component to be in the document
		await waitFor(() =>
			expect(document.querySelector('descope-wc')).toBeInTheDocument()
		);

		// Simulate the error event
		fireEvent(
			(document as any).querySelector('descope-wc'),
			new CustomEvent('error', { detail: { error: 'error-details' } })
		);

		await waitFor(() => {
			expect(onErrorMock).toHaveBeenCalledWith(
				expect.objectContaining({ detail: { error: 'error-details' } })
			);
		});
		expect(mockPush).toHaveBeenCalledWith('/error-path');
	});
});
