import '@testing-library/jest-dom';
import '../src/lib/index';
import { apiPaths } from '../src/lib/widget/api/apiPaths';
import { createSdk } from '../src/lib/widget/api/sdk';
import { getConsentsList } from '../src/lib/widget/state/selectors';
import { State } from '../src/lib/widget/state/types';
import {
  activeConsent,
  blockedConsent,
  dcrBlockedSameNameAsOther,
  dcrExpired,
  dcrNewerBlocked,
  dcrOlderActive,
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

const stateOf = (consents: any[]): State => ({
  consentsList: { data: consents, loading: false, error: null },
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

  describe('dynamic registration grouping', () => {
    const rows = getConsentsList(
      stateOf([dcrNewerBlocked, dcrOlderActive, activeConsent, blockedConsent]),
    );
    const merged = rows.find(({ appIds }) => appIds.length > 1);

    it('merges DCR apps with the same name ignoring case and whitespace', () => {
      expect(merged.appIds).toEqual(['dcr-2', 'dcr-1']);
      expect(rows).toHaveLength(3);
    });

    it('uses an active member app id for the merged row', () => {
      expect(merged.appId).toEqual('dcr-1');
    });

    it('unions scope descriptions without duplicates', () => {
      expect(merged.scopes).toEqual(['Read your calendar', 'mail:read']);
    });

    it('uses the earliest granted, latest updated and latest expiry', () => {
      expect(merged.grantedDate).toEqual(
        new Date(dcrOlderActive.createdTime * 1000).toLocaleString(),
      );
      expect(merged.updatedDate).toEqual(
        new Date(dcrNewerBlocked.modifiedTime * 1000).toLocaleString(),
      );
      expect(merged.expiryDate).toEqual(
        new Date(dcrNewerBlocked.ExpireTime * 1000).toLocaleString(),
      );
    });

    it('has no expiry when any member never expires', () => {
      const [row] = getConsentsList(
        stateOf([
          dcrOlderActive,
          { ...dcrOlderActive, id: 'n', appId: 'n', ExpireTime: undefined },
        ]),
      );

      expect(row.expiryDate).toEqual('');
    });

    it('is active when any member is active', () => {
      expect(merged.status).toEqual('active');
    });

    it('is blocked when none is active but one is blocked', () => {
      const [row] = getConsentsList(
        stateOf([dcrExpired, dcrBlockedSameNameAsOther]),
      );

      expect(row.status).toEqual('blocked');
    });

    it('is expired when every member is expired', () => {
      const [row] = getConsentsList(
        stateOf([dcrExpired, { ...dcrExpired, id: 'x', appId: 'dcr-x' }]),
      );

      expect(row.status).toEqual('expired');
    });

    it('never merges apps that are not dynamically registered', () => {
      const twins = getConsentsList(
        stateOf([
          { ...activeConsent, id: 'a1', appId: 'a1' },
          { ...activeConsent, id: 'a2', appId: 'a2' },
        ]),
      );

      expect(twins.map(({ appIds }) => appIds)).toEqual([['a1'], ['a2']]);
    });

    it('merges an explicit consent and an ID-JAG consent of the same app into one row', () => {
      const mergedRows = getConsentsList(
        stateOf([
          { ...activeConsent, id: 'explicit' },
          { ...activeConsent, id: 'idjag', authMethod: 'idJag' },
        ]),
      );

      expect(mergedRows).toHaveLength(1);
      expect(mergedRows[0].appIds).toEqual([
        activeConsent.appId,
        activeConsent.appId,
      ]);
    });

    it('formats dates with the given locale', () => {
      const [row] = getConsentsList(stateOf([activeConsent]), 'de-DE');

      expect(row.grantedDate).toEqual(
        new Date(activeConsent.createdTime * 1000).toLocaleString('de-DE'),
      );
    });

    it('does not merge a DCR app into a regular app of the same name', () => {
      const separate = getConsentsList(
        stateOf([
          { ...activeConsent, appName: 'Wayfair Agent' },
          dcrOlderActive,
        ]),
      );

      expect(separate).toHaveLength(2);
    });
  });
});
