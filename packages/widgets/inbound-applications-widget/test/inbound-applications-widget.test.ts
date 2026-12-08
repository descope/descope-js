import '@testing-library/jest-dom';
import '../src/lib/index';
import { apiPaths } from '../src/lib/widget/api/apiPaths';
import { createSdk } from '../src/lib/widget/api/sdk';
import {
  getCanRevokeSelectedConsent,
  getConsentsList,
  getSelectedConsent,
} from '../src/lib/widget/state/selectors';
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

const stateWith = (selectedConsentsIds: string[]): State => ({
  consentsList: { data: mockConsents.consents, loading: false, error: null },
  selectedConsentsIds,
});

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
    it('groups consents by app name and marks status', () => {
      const rows = getConsentsList(stateWith([]));

      expect(rows.map(({ id }) => id)).toEqual([
        activeConsent.id,
        blockedConsent.id,
        expiredConsent.id,
      ]);
      expect(rows.map(({ status }) => status)).toEqual([
        'active',
        'blocked',
        'expired',
      ]);
    });

    it('describes scopes and falls back to the scope name', () => {
      const [activeRow] = getConsentsList(stateWith([]));

      expect(activeRow.scopesDescription).toEqual(
        'Read your calendar, no-description-scope',
      );
    });

    it('formats a missing expiry as never', () => {
      const blockedRow = getConsentsList(stateWith([])).find(
        ({ id }) => id === blockedConsent.id,
      );

      expect(blockedRow.expireTimeFormatted).toEqual('Never');
    });

    it('allows revoking exactly one selected consent that is not blocked', () => {
      expect(getCanRevokeSelectedConsent(stateWith([activeConsent.id]))).toBe(
        true,
      );
      expect(getCanRevokeSelectedConsent(stateWith([expiredConsent.id]))).toBe(
        true,
      );
      expect(getCanRevokeSelectedConsent(stateWith([blockedConsent.id]))).toBe(
        false,
      );
      expect(getCanRevokeSelectedConsent(stateWith([]))).toBe(false);
      expect(
        getCanRevokeSelectedConsent(
          stateWith([activeConsent.id, expiredConsent.id]),
        ),
      ).toBe(false);
    });

    it('selects the consent to revoke with its app id', () => {
      expect(getSelectedConsent(stateWith([activeConsent.id])).appId).toEqual(
        activeConsent.appId,
      );
    });
  });
});
