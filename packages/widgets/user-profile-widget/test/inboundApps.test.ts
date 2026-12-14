import createWebSdk from '@descope/web-js-sdk';
import { apiPaths } from '../src/lib/widget/api/apiPaths';
import { createSdk } from '../src/lib/widget/api/sdk';
import {
  getConsentsList,
  isConsentsListTruncated,
} from '../src/lib/widget/state/selectors';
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

const stateOf = (consents: any[]) =>
  ({
    consentsList: { data: consents, loading: false, error: null },
  }) as State;

const state = stateOf(mockConsents.consents);

describe('user profile inbound apps', () => {
  beforeEach(() => {
    mockHttpClient.post.mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve(JSON.stringify(mockConsents)),
    });
  });

  describe('sdk', () => {
    it('searches the session user consents capped at 1000', async () => {
      const sdk = createSdk({ projectId: 'mockProjectId' }, false);
      const result = await sdk.consents.searchConsents();

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        apiPaths.consents.search,
        { limit: 1000 },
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

    it('searches consents through the web sdk that sends the user profile widget type', async () => {
      const sdk = createSdk({ projectId: 'mockProjectId' }, false);
      await sdk.consents.searchConsents();

      expect(createWebSdk).toHaveBeenLastCalledWith(
        expect.objectContaining({
          baseHeaders: expect.objectContaining({
            'x-descope-widget-type': 'user-profile-widget',
          }),
        }),
      );
    });
  });

  describe('selectors', () => {
    it('flags a truncated list only when total exceeds the returned consents', () => {
      const withTotal = (total?: number) =>
        ({
          consentsList: { ...state.consentsList, total },
        }) as State;

      expect(isConsentsListTruncated(withTotal(1001))).toBe(true);
      expect(
        isConsentsListTruncated(withTotal(mockConsents.consents.length)),
      ).toBe(false);
      expect(isConsentsListTruncated(withTotal(undefined))).toBe(false);
    });

    it('sorts consents by app name and marks status', () => {
      const rows = getConsentsList(state);

      expect(rows.map(({ appId }) => appId)).toEqual([
        activeConsent.appId,
        blockedConsent.appId,
      ]);
      expect(rows.map(({ status }) => status)).toEqual(['active', 'blocked']);
    });

    it('drops expired consents', () => {
      const rows = getConsentsList(state);

      expect(rows.map(({ appIds }) => appIds).flat()).not.toContain(
        expiredConsent.appId,
      );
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

      expect(blockedRow.expiryDate).toBeUndefined();
    });

    it('passes the granted and updated dates as epoch milliseconds', () => {
      const [activeRow] = getConsentsList(state);

      expect(activeRow.grantedDate).toEqual(activeConsent.createdTime * 1000);
      expect(activeRow.updatedDate).toEqual(activeConsent.modifiedTime * 1000);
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
      expect(merged.grantedDate).toEqual(dcrOlderActive.createdTime * 1000);
      expect(merged.updatedDate).toEqual(dcrNewerBlocked.modifiedTime * 1000);
      expect(merged.expiryDate).toEqual(dcrNewerBlocked.ExpireTime * 1000);
    });

    it('has no expiry when any member never expires', () => {
      const [row] = getConsentsList(
        stateOf([
          dcrOlderActive,
          { ...dcrOlderActive, id: 'n', appId: 'n', ExpireTime: undefined },
        ]),
      );

      expect(row.expiryDate).toBeUndefined();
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

    it('drops a group when every member is expired', () => {
      const groupRows = getConsentsList(
        stateOf([
          dcrExpired,
          { ...dcrExpired, id: 'x', appId: 'dcr-x' },
          activeConsent,
        ]),
      );

      expect(groupRows.map(({ appId }) => appId)).toEqual([
        activeConsent.appId,
      ]);
    });

    it('drops the expired members of a group and keeps the rest', () => {
      const [row] = getConsentsList(
        stateOf([dcrExpired, dcrBlockedSameNameAsOther]),
      );

      expect(row.appIds).toEqual([dcrBlockedSameNameAsOther.appId]);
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

    it('lists member apps with an app id suffix for DCR groups only', () => {
      expect(merged.members).toEqual([
        'wayfair agent (dcr-2)',
        'Wayfair Agent (dcr-1)',
      ]);
      expect(
        rows.filter(({ members }) => members).map(({ appIds }) => appIds),
      ).toEqual([['dcr-2', 'dcr-1']]);
    });

    it('is an agent when any member is agentic, otherwise an application', () => {
      const [agentGroup] = getConsentsList(
        stateOf([dcrOlderActive, { ...dcrNewerBlocked, appAgentic: true }]),
      );
      const [plainGroup] = getConsentsList(
        stateOf([dcrOlderActive, dcrNewerBlocked]),
      );

      expect(agentGroup.kind).toEqual('agent');
      expect(plainGroup.kind).toEqual('application');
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
