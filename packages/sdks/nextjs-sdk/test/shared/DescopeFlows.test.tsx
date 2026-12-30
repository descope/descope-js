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

	describe('redirectToPreviousUrl', () => {
		afterEach(() => {
			document.cookie = 'descope-redirected-from=; Max-Age=0; Path=/';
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
		const setRedirectedFrom = (value: string) => {
			document.cookie = `descope-redirected-from=${value}; Path=/`;
		};

		it('goes to the remembered page before redirectAfterSuccess', async () => {
			setRedirectedFrom(encodeURIComponent('/admin?tab=users'));
			const onSuccess = jest.fn();
			await succeed({
				redirectToPreviousUrl: true,
				redirectAfterSuccess: '/',
				onSuccess
			});
			await waitFor(() =>
				expect(mockPush).toHaveBeenCalledWith('/admin?tab=users')
			);
			expect(onSuccess).toHaveBeenCalled();
		});

		it('ignores the remembered page unless turned on', async () => {
			setRedirectedFrom('%2Fadmin');
			await succeed({ redirectAfterSuccess: '/home' });
			await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/home'));
			expect(mockPush).toHaveBeenCalledTimes(1);
		});

		it('does not navigate without a remembered page or redirectAfterSuccess', async () => {
			await succeed({ redirectToPreviousUrl: true });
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
			const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
			setRedirectedFrom(encodeURIComponent(value));
			await succeed({
				redirectToPreviousUrl: true,
				redirectAfterSuccess: '/home'
			});
			await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/home'));
			expect(warn).toHaveBeenCalledWith(
				'[Descope] Ignoring an unsafe redirect URL:',
				value
			);
			warn.mockRestore();
		});

		it('warns on console when the logger has no warn', async () => {
			const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
			setRedirectedFrom(encodeURIComponent('https://evil.com'));
			await succeed({
				redirectToPreviousUrl: true,
				redirectAfterSuccess: '/home',
				logger: { error: jest.fn() }
			});
			await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/home'));
			expect(warn).toHaveBeenCalledWith(
				'[Descope] Ignoring an unsafe redirect URL:',
				'https://evil.com'
			);
			warn.mockRestore();
		});

		it('falls back on a malformed cookie', async () => {
			setRedirectedFrom('%E0%A4%A');
			await succeed({
				redirectToPreviousUrl: true,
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
