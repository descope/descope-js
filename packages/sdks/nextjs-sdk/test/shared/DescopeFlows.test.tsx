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

	describe('return to the requested page', () => {
		afterEach(() => {
			document.cookie = 'descope-return-to=; Max-Age=0; Path=/';
		});

		const succeed = async (
			redirectAfterSuccess?: string,
			onSuccess?: () => void
		) => {
			render(
				<AuthProvider projectId="project1">
					<Descope
						flowId="flow1"
						redirectAfterSuccess={redirectAfterSuccess}
						onSuccess={onSuccess}
					/>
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
			document.cookie = `descope-return-to=${encodeURIComponent(
				value
			)}; Path=/`;
		};

		it('goes to the remembered page over redirectAfterSuccess', async () => {
			setReturnTo('/admin?tab=users');
			await succeed('/');
			await waitFor(() =>
				expect(mockPush).toHaveBeenCalledWith('/admin?tab=users')
			);
		});

		it('leaves navigation to an onSuccess without redirectAfterSuccess', async () => {
			setReturnTo('/admin');
			const onSuccess = jest.fn();
			await succeed(undefined, onSuccess);
			await waitFor(() => expect(onSuccess).toHaveBeenCalled());
			expect(mockPush).not.toHaveBeenCalled();
		});

		it('uses the remembered page with onSuccess and redirectAfterSuccess', async () => {
			setReturnTo('/admin');
			const onSuccess = jest.fn();
			await succeed('/', onSuccess);
			await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/admin'));
			expect(onSuccess).toHaveBeenCalled();
		});

		it('does not navigate without a remembered page or redirectAfterSuccess', async () => {
			await succeed();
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
			'data:text/html,x',
			'%E0%A4%A'
		])('ignores %j and falls back to redirectAfterSuccess', async (value) => {
			document.cookie = `descope-return-to=${
				value.startsWith('%') ? value : encodeURIComponent(value)
			}; Path=/`;
			await succeed('/home');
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
