import { InboundAppConsent } from '../types';

const nowInSeconds = Math.floor(Date.now() / 1000);
const dayInSeconds = 60 * 60 * 24;

const searchConsents: () => Promise<{
  consents: InboundAppConsent[];
}> = async () => ({
  consents: [
    {
      id: 'consent-1',
      appId: 'app-1',
      appName: 'Calendar Agent',
      scopes: ['calendar:read', 'calendar:write'],
      scopeDescriptions: {
        'calendar:read': 'Read your calendar',
        'calendar:write': 'Create calendar events',
      },
      createdTime: nowInSeconds - 30 * dayInSeconds,
      modifiedTime: nowInSeconds - dayInSeconds,
      ExpireTime: nowInSeconds + 30 * dayInSeconds,
    },
    {
      id: 'consent-2',
      appId: 'app-2',
      appName: 'Reporting Tool',
      scopes: ['reports:read'],
      scopeDescriptions: { 'reports:read': 'Read your reports' },
      createdTime: nowInSeconds - 90 * dayInSeconds,
      modifiedTime: nowInSeconds - 90 * dayInSeconds,
      ExpireTime: nowInSeconds - dayInSeconds,
    },
    {
      id: 'consent-3',
      appId: 'app-3',
      appName: 'Calendar Agent',
      scopes: ['calendar:read'],
      scopeDescriptions: { 'calendar:read': 'Read your calendar' },
      createdTime: nowInSeconds - 2 * dayInSeconds,
      modifiedTime: nowInSeconds - 2 * dayInSeconds,
      authMethod: 'idJag',
    },
  ],
});

export const consents = { searchConsents };
