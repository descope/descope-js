const nowInSeconds = Math.floor(Date.now() / 1000);
const dayInSeconds = 60 * 60 * 24;

export const activeConsent = {
  id: 'consent-active',
  appId: 'app-calendar',
  appName: 'Calendar Agent',
  appAgentic: true,
  scopes: ['calendar:read', 'no-description-scope'],
  scopeDescriptions: { 'calendar:read': 'Read your calendar' },
  createdTime: nowInSeconds - 10 * dayInSeconds,
  modifiedTime: nowInSeconds - dayInSeconds,
  ExpireTime: nowInSeconds + 10 * dayInSeconds,
};

export const expiredConsent = {
  id: 'consent-expired',
  appId: 'app-reports',
  appName: 'Reporting Tool',
  scopes: ['reports:read'],
  scopeDescriptions: { 'reports:read': 'Read your reports' },
  createdTime: nowInSeconds - 90 * dayInSeconds,
  modifiedTime: nowInSeconds - 90 * dayInSeconds,
  ExpireTime: nowInSeconds - dayInSeconds,
};

export const blockedConsent = {
  id: 'consent-blocked',
  appId: 'app-calendar-dcr',
  appName: 'Calendar Agent',
  scopes: ['calendar:read'],
  scopeDescriptions: { 'calendar:read': 'Read your calendar' },
  createdTime: nowInSeconds - 20 * dayInSeconds,
  modifiedTime: nowInSeconds - 20 * dayInSeconds,
  authMethod: 'idJag',
  blocked: true,
};

const dcrBase = {
  scopes: ['calendar:read'],
  scopeDescriptions: { 'calendar:read': 'Read your calendar' },
  dynamicallyRegistered: true,
};

export const dcrOlderActive = {
  ...dcrBase,
  id: 'consent-dcr-1',
  appId: 'dcr-1',
  appName: 'Wayfair Agent',
  scopes: ['calendar:read', 'mail:read'],
  scopeDescriptions: { 'calendar:read': 'Read your calendar' },
  createdTime: nowInSeconds - 30 * dayInSeconds,
  modifiedTime: nowInSeconds - 20 * dayInSeconds,
  ExpireTime: nowInSeconds + 5 * dayInSeconds,
};

export const dcrNewerBlocked = {
  ...dcrBase,
  id: 'consent-dcr-2',
  appId: 'dcr-2',
  appName: '  wayfair agent ',
  createdTime: nowInSeconds - 3 * dayInSeconds,
  modifiedTime: nowInSeconds - dayInSeconds,
  ExpireTime: nowInSeconds + 20 * dayInSeconds,
  blocked: true,
};

export const dcrExpired = {
  ...dcrBase,
  id: 'consent-dcr-3',
  appId: 'dcr-3',
  appName: 'Other DCR',
  createdTime: nowInSeconds - 40 * dayInSeconds,
  modifiedTime: nowInSeconds - 40 * dayInSeconds,
  ExpireTime: nowInSeconds - dayInSeconds,
};

export const dcrBlockedSameNameAsOther = {
  ...dcrBase,
  id: 'consent-dcr-4',
  appId: 'dcr-4',
  appName: 'Other DCR',
  createdTime: nowInSeconds - 50 * dayInSeconds,
  modifiedTime: nowInSeconds - 50 * dayInSeconds,
  blocked: true,
};

export const mockConsents = {
  consents: [expiredConsent, blockedConsent, activeConsent],
};
