/* eslint-disable import/order */
// @ts-nocheck

import {
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  createSdk,
  beforeRequestMock,
  WAIT_TIMEOUT,
  generateSdkResponse,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { waitFor } from '@testing-library/dom';

import '../src/lib/descope-wc';

const lastSdkConfig = () => (createSdk as jest.Mock).mock.calls.at(-1)[0];

describe('web-component', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  describe('persist-tokens', () => {
    it('persists tokens by default', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());

      document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

      await waitFor(() => expect(startMock).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      expect(lastSdkConfig().persistTokens).toBe(true);
    });

    it('does not persist, but still sends the stored session context through the SDK hook, when false', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      // stands in for the SDK hook: token, refresh cookie name and device headers
      const sdkHook = jest.fn((req) =>
        Object.assign(req, {
          token: req.token || 'stored-refresh',
          headers: { 'x-descope-refresh-cookie-name': 'CUSTOM_DSR' },
        }),
      );
      beforeRequestMock.mockReturnValue(sdkHook);

      document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1" persist-tokens="false" storage-prefix="p_" refresh-cookie-name="MY_DSR"></descope-wc>`;

      await waitFor(() => expect(startMock).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      const config = lastSdkConfig();
      expect(config.persistTokens).toBe(false);
      expect(beforeRequestMock).toHaveBeenCalledWith('p_', undefined, 'MY_DSR');

      const hooks = [].concat(config.hooks.beforeRequest);
      expect(hooks).toContain(sdkHook);
      const req = hooks.reduce((acc, hook) => hook(acc), { path: '/x' });
      expect(req.token).toBe('stored-refresh');
      expect(req.headers['x-descope-refresh-cookie-name']).toBe('CUSTOM_DSR');
    });

    it('does not mutate the shared sdkConfigOverrides hooks', async () => {
      const WebComponent = customElements.get('descope-wc') as any;
      const original = WebComponent.sdkConfigOverrides;
      const sharedHook = jest.fn((c) => c);
      WebComponent.sdkConfigOverrides = {
        ...original,
        hooks: { beforeRequest: sharedHook },
      };
      startMock.mockReturnValueOnce(generateSdkResponse());

      document.body.innerHTML = `<descope-wc flow-id="sign-in" project-id="1" persist-tokens="false"></descope-wc>`;

      await waitFor(() => expect(startMock).toHaveBeenCalled(), {
        timeout: WAIT_TIMEOUT,
      });
      expect(WebComponent.sdkConfigOverrides.hooks.beforeRequest).toBe(
        sharedHook,
      );
      expect([].concat(lastSdkConfig().hooks.beforeRequest)).toContain(
        sharedHook,
      );
      WebComponent.sdkConfigOverrides = original;
    });
  });
});
