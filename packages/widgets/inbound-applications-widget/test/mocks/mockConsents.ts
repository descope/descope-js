const nowInSeconds = Math.floor(Date.now() / 1000);
const dayInSeconds = 60 * 60 * 24;

export const activeConsent = {
  id: 'consent-active',
  appId: 'app-calendar',
  appName: 'Calendar Agent',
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

export const mockConsents = {
  consents: [expiredConsent, blockedConsent, activeConsent],
};
