import createWebSdk from '@descope/web-js-sdk';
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

const stateOf = (consents: any[]) =>
  ({
    consentsList: { data: consents, loading: false, error: null },
  }) as State;

const state = stateOf(mockConsents.consents);

const dcrNewerActive = { ...dcrNewerBlocked, blocked: false };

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
    it('drops blocked consents', () => {
      const rows = getConsentsList(state);

      expect(rows.map(({ appId }) => appId)).toEqual([activeConsent.appId]);
    });

    it('lists the newest granted consent first, then by app name', () => {
      const consentAt = (
        appId: string,
        appName: string,
        createdTime: number,
      ) => ({ ...activeConsent, id: appId, appId, appName, createdTime });
      const rows = getConsentsList(
        stateOf([
          consentAt('old', 'Alpha', 100),
          consentAt('new-b', 'Beta', 300),
          consentAt('mid', 'Gamma', 200),
          consentAt('new-a', 'Alpha', 300),
        ]),
      );

      expect(rows.map(({ appId }) => appId)).toEqual([
        'new-a',
        'new-b',
        'mid',
        'old',
      ]);
    });

    it('drops expired consents', () => {
      const rows = getConsentsList(state);

      expect(rows.map(({ appId }) => appId)).not.toContain(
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
      const [row] = getConsentsList(
        stateOf([{ ...activeConsent, ExpireTime: undefined }]),
      );

      expect(row.expiryDate).toBeUndefined();
    });

    it('passes the granted and updated dates as epoch milliseconds', () => {
      const [activeRow] = getConsentsList(state);

      expect(activeRow.grantedDate).toEqual(activeConsent.createdTime * 1000);
      expect(activeRow.updatedDate).toEqual(activeConsent.modifiedTime * 1000);
    });
  });

  describe('dynamic registration grouping', () => {
    const rows = getConsentsList(
      stateOf([dcrNewerActive, dcrOlderActive, activeConsent, blockedConsent]),
    );
    const merged = rows.find(({ members }) => members);

    it('merges DCR apps with the same name ignoring case and whitespace', () => {
      expect(merged.members).toHaveLength(2);
      expect(rows).toHaveLength(2);
    });

    it('uses the first member app id for the merged row', () => {
      expect(merged.appId).toEqual('dcr-2');
    });

    it('unions scope descriptions without duplicates', () => {
      expect(merged.scopes).toEqual(['Read your calendar', 'mail:read']);
    });

    it('uses the earliest granted, latest updated and latest expiry', () => {
      expect(merged.grantedDate).toEqual(dcrOlderActive.createdTime * 1000);
      expect(merged.updatedDate).toEqual(dcrNewerActive.modifiedTime * 1000);
      expect(merged.expiryDate).toEqual(dcrNewerActive.ExpireTime * 1000);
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

    it('drops the blocked members of a group and keeps the rest', () => {
      const [row] = getConsentsList(stateOf([dcrNewerBlocked, dcrOlderActive]));

      expect(row.appId).toEqual(dcrOlderActive.appId);
      expect(row.members).toBeUndefined();
    });

    it('drops a group when every member is blocked or expired', () => {
      expect(
        getConsentsList(stateOf([dcrExpired, dcrBlockedSameNameAsOther])),
      ).toEqual([]);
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
      const unblockedSameName = {
        ...dcrBlockedSameNameAsOther,
        blocked: false,
      };
      const [row] = getConsentsList(stateOf([dcrExpired, unblockedSameName]));

      expect(row.appId).toEqual(unblockedSameName.appId);
      expect(row.members).toBeUndefined();
    });

    it('never merges apps that are not dynamically registered', () => {
      const twins = getConsentsList(
        stateOf([
          { ...activeConsent, id: 'a1', appId: 'a1' },
          { ...activeConsent, id: 'a2', appId: 'a2' },
        ]),
      );

      expect(twins.map(({ appId }) => appId)).toEqual(['a1', 'a2']);
    });

    it('merges an explicit consent and an ID-JAG consent of the same app into one row', () => {
      const mergedRows = getConsentsList(
        stateOf([
          { ...activeConsent, id: 'explicit' },
          { ...activeConsent, id: 'idjag', authMethod: 'idJag' },
        ]),
      );

      expect(mergedRows.map(({ appId }) => appId)).toEqual([
        activeConsent.appId,
      ]);
    });

    it('is revocable unless every member is an ID-JAG consent', () => {
      const [idJagOnly] = getConsentsList(
        stateOf([{ ...activeConsent, id: 'idjag', authMethod: 'idJag' }]),
      );
      const [mixed] = getConsentsList(
        stateOf([
          { ...activeConsent, id: 'explicit' },
          { ...activeConsent, id: 'idjag', authMethod: 'idJag' },
        ]),
      );
      const [regular] = getConsentsList(stateOf([activeConsent]));

      expect(idJagOnly.revocable).toEqual(false);
      expect(mixed.revocable).toEqual(true);
      expect(regular.revocable).toEqual(true);
    });

    it('lists member apps with an app id suffix for DCR groups only', () => {
      expect(merged.members).toEqual([
        'acme agent (dcr-2)',
        'Acme Agent (dcr-1)',
      ]);
      expect(
        rows.filter(({ members }) => members).map(({ appId }) => appId),
      ).toEqual(['dcr-2']);
    });

    it('is an agent when any member is agentic, otherwise an application', () => {
      const [agentGroup] = getConsentsList(
        stateOf([dcrOlderActive, { ...dcrNewerActive, appAgentic: true }]),
      );
      const [plainGroup] = getConsentsList(
        stateOf([dcrOlderActive, dcrNewerActive]),
      );

      expect(agentGroup.kind).toEqual('agent');
      expect(plainGroup.kind).toEqual('application');
    });

    it('does not merge a DCR app into a regular app of the same name', () => {
      const separate = getConsentsList(
        stateOf([{ ...activeConsent, appName: 'Acme Agent' }, dcrOlderActive]),
      );

      expect(separate).toHaveLength(2);
    });
  });

  describe('app names', () => {
    const consent = (appId: string, appName: any, extra = {}) => ({
      ...activeConsent,
      id: appId,
      appId,
      appName,
      ...extra,
    });
    const dcr = (appId: string, appName: any) =>
      consent(appId, appName, { dynamicallyRegistered: true });
    const nameOf = (appName: any) =>
      getConsentsList(stateOf([consent('app-1', appName)]))[0].appName;
    const rowsOf = (first: any, second: any) =>
      getConsentsList(stateOf([dcr('app-1', first), dcr('app-2', second)]))
        .length;

    // which name pairs share a row
    it.each([
      ['\uFEFFCalendar', 'Calendar', 2],
      ['\u0130Cal', 'i\u0307Cal', 2],
      ['ΟΔΟΣ', 'οδος', 1],
      ['\u0085 Calendar ', 'calendar', 1],
      ['  ', '', 2],
      ['', 'app-1', 2],
      [null, undefined, 2],
    ])('groups %j and %j into %i rows', (first, second, rows) => {
      expect(rowsOf(first, second)).toBe(rows);
    });

    it('groups names with a long blank run inside quickly', () => {
      const name = `a${' '.repeat(100000)}b`;
      const start = performance.now();

      expect(rowsOf(name, name)).toBe(1);
      expect(performance.now() - start).toBeLessThan(1000);
    });

    it('drops a consent with no app id', () => {
      const rows = getConsentsList(
        stateOf([consent('', 'Ghost'), consent('app-1', 'Real')]),
      );

      expect(rows.map(({ appName }) => appName)).toEqual(['Real']);
    });

    it.each([
      ['spaces', '   '],
      ['zero width space', '\u200B'],
      ['hangul filler', '\u3164'],
      ['braille blank', '\u2800'],
      ['object replacement', '\uFFFC'],
      ['a lone combining mark', '\u0301'],
      ['an unassigned character', '\u181A'],
      ['null', null],
    ])('shows the app id when the name is %s', (_, appName) => {
      expect(nameOf(appName)).toBe('app-1');
    });

    it.each([
      `\u2060${'\u3000'.repeat(40)}Evil`,
      `\uFFFC${'\u3000'.repeat(40)}Evil`,
      `\u0301${'\u3000'.repeat(40)}Evil`,
      `Evil${'\u3000'.repeat(40)}\u200E`,
      `${'\u0001'.repeat(250)}Evil`,
      `${'\uFFF9'.repeat(80)}Evil`,
      `${'\u3000\uF860'.repeat(40)}Evil`,
    ])('keeps the letters of %j in sight', (appName) => {
      const shown = nameOf(appName).replace(
        /[\p{Default_Ignorable_Code_Point}\p{Cf}\p{M}\uFFFC]/gu,
        '',
      );

      expect(shown.trim()).toBe('Evil');
      // the padding itself must be gone, not only trimmed by this test
      expect(nameOf(appName).length).toBeLessThanOrEqual(6);
    });

    it('removes direction controls from the row and the members', () => {
      const [single] = getConsentsList(
        stateOf([consent('app-1', 'a\u202Ecba\u2069')]),
      );
      const [group] = getConsentsList(
        stateOf([dcr('app-1', 'x\u202Ey'), dcr('app-2', 'x\u202Ey')]),
      );

      expect(single.appName).toBe('acba');
      expect(group.members).toEqual(['xy (app-1)', 'xy (app-2)']);
    });

    it.each([
      'יומן',
      '\u200Fיומן\u200F',
      'می\u200Cخواهم',
      'हिन्दी',
      'カレンダー',
      '👨‍👩‍👧',
      '❤️',
      'Acme Agent',
    ])('keeps %j as written', (appName) => {
      expect(nameOf(appName)).toBe(appName);
    });

    it('reads only own scope descriptions and allows none', () => {
      const scopesOf = (extra: object) =>
        getConsentsList(stateOf([consent('app-1', 'A', extra)]))[0].scopes;

      expect(scopesOf({ scopes: ['constructor'] })).toEqual(['constructor']);
      expect(
        scopesOf({ scopes: ['read'], scopeDescriptions: undefined }),
      ).toEqual(['read']);
    });
  });
});
