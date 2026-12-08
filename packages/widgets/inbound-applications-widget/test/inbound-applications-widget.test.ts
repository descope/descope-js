import '@testing-library/jest-dom';
import '../src/lib/index';
import { apiPaths } from '../src/lib/widget/api/apiPaths';
import { createSdk } from '../src/lib/widget/api/sdk';
import { getConsentsList } from '../src/lib/widget/state/selectors';
import { State } from '../src/lib/widget/state/types';
import {
  activeConsent,
  blockedConsent,
  expiredConsent,
  mockConsents,
} from './mocks/mockConsents';

const mockHttpClient = {
  get: jest.fn(),
  post: jest.fn(),
};

jest.mock('@descope/web-js-sdk', () => ({
  __esModule: true,
  default: jest.fn(() => ({ httpClient: mockHttpClient })),
}));

const state: State = {
  consentsList: { data: mockConsents.consents, loading: false, error: null },
};

describe('inbound-applications-widget', () => {
  beforeEach(() => {
    mockHttpClient.post.mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve(JSON.stringify(mockConsents)),
    });
  });

  describe('sdk', () => {
    it('searches the session user consents with an empty body', async () => {
      const sdk = createSdk({ projectId: 'mockProjectId' }, false);
      const result = await sdk.consents.searchConsents();

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.consents.search,
        {},
      );
      expect(result).toEqual(mockConsents);
    });

    it('throws the descope error description on a failed search', async () => {
      mockHttpClient.post.mockResolvedValue({
        ok: false,
        status: 403,
        text: () =>
          Promise.resolve(JSON.stringify({ errorDescription: 'Forbidden' })),
      });
      const sdk = createSdk({ projectId: 'mockProjectId' }, false);

      await expect(sdk.consents.searchConsents()).rejects.toThrow('Forbidden');
    });
  });

  describe('selectors', () => {
    it('sorts consents by app name and marks status', () => {
      const rows = getConsentsList(state);

      expect(rows.map(({ appId }) => appId)).toEqual([
        activeConsent.appId,
        blockedConsent.appId,
        expiredConsent.appId,
      ]);
      expect(rows.map(({ status }) => status)).toEqual([
        'active',
        'blocked',
        'expired',
      ]);
    });

    it('describes scopes and falls back to the scope name', () => {
      const [activeRow] = getConsentsList(state);

      expect(activeRow.scopes).toEqual([
        'Read your calendar',
        'no-description-scope',
      ]);
    });

    it('leaves the expiry empty when the consent has none', () => {
      const blockedRow = getConsentsList(state).find(
        ({ appId }) => appId === blockedConsent.appId,
      );

      expect(blockedRow.expiryDate).toEqual('');
    });

    it('formats the granted and updated dates', () => {
      const [activeRow] = getConsentsList(state);

      expect(activeRow.grantedDate).toEqual(
        new Date(activeConsent.createdTime * 1000).toLocaleString(),
      );
      expect(activeRow.updatedDate).toEqual(
        new Date(activeConsent.modifiedTime * 1000).toLocaleString(),
      );
    });
  });
});
