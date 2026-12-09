import { createSelector } from 'reselect';
import { InboundAppConsent } from '../api/types';
import { State } from './types';

export type ConsentStatus = 'active' | 'expired' | 'blocked';

const formatEpochSeconds = (epochSeconds?: number, locale?: string) =>
  epochSeconds
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
        new Date(epochSeconds * 1000),
      )
    : '';

const getConsentStatus = (consent: InboundAppConsent): ConsentStatus => {
  if (consent.blocked) return 'blocked';
  if (consent.ExpireTime && consent.ExpireTime * 1000 < Date.now()) {
    return 'expired';
  }
  return 'active';
};

const describeScopes = (consent: InboundAppConsent) =>
  (consent.scopes || []).map(
    (scope) => consent.scopeDescriptions?.[scope] || scope,
  );

export const isConsentsListTruncated = (state: State) =>
  (state.consentsList.total ?? 0) > state.consentsList.data.length;

export const getRawConsentsList = (state: State) => state.consentsList.data;

const statusPriority: ConsentStatus[] = ['active', 'blocked', 'expired'];

const minDefined = (values: (number | undefined)[]) => {
  const defined = values.filter((value): value is number => !!value);
  return defined.length ? Math.min(...defined) : undefined;
};

const maxDefined = (values: (number | undefined)[]) => {
  const defined = values.filter((value): value is number => !!value);
  return defined.length ? Math.max(...defined) : undefined;
};

const getGroupKey = (consent: InboundAppConsent) =>
  consent.dynamicallyRegistered
    ? `dcr:${(consent.appName || consent.appId).trim().toLowerCase()}`
    : `app:${consent.appId}`;

const groupConsents = (consents: InboundAppConsent[]) => {
  const groups = new Map<string, InboundAppConsent[]>();
  consents.forEach((consent) => {
    const key = getGroupKey(consent);
    groups.set(key, [...(groups.get(key) || []), consent]);
  });
  return [...groups.values()];
};

const appIdSuffixLength = 6;

const describeMember = ({ appName, appId }: InboundAppConsent) =>
  `${(appName || appId).trim()} (${appId.slice(-appIdSuffixLength)})`;

const buildRow = (members: InboundAppConsent[], locale?: string) => {
  const [first] = members;
  const createdTime = minDefined(members.map(({ createdTime: t }) => t));
  return {
    appId: (
      members.find((member) => getConsentStatus(member) === 'active') || first
    ).appId,
    appIds: members.map(({ appId }) => appId),
    appName: (first.appName || first.appId).trim(),
    appLogo: members.find(({ appLogo }) => appLogo)?.appLogo,
    scopes: [...new Set(members.flatMap(describeScopes))],
    grantedDate: formatEpochSeconds(createdTime, locale),
    updatedDate: formatEpochSeconds(
      maxDefined(members.map(({ modifiedTime }) => modifiedTime)),
      locale,
    ),
    expiryDate: members.every(({ ExpireTime }) => ExpireTime)
      ? formatEpochSeconds(
          maxDefined(members.map(({ ExpireTime }) => ExpireTime)),
          locale,
        )
      : '',
    kind: members.some(({ appAgentic }) => appAgentic)
      ? ('agent' as const)
      : ('application' as const),
    members:
      members.length > 1 && first.dynamicallyRegistered
        ? members.map(describeMember)
        : undefined,
    status: statusPriority.find((status) =>
      members.some((member) => getConsentStatus(member) === status),
    ) as ConsentStatus,
    createdTime,
  };
};

export const getConsentsList = createSelector(
  [getRawConsentsList, (_state: State, locale?: string) => locale],
  (consents, locale) =>
    groupConsents(consents)
      .map((members) => buildRow(members, locale))
      .sort(
        (first, second) =>
          first.appName.localeCompare(second.appName) ||
          (second.createdTime || 0) - (first.createdTime || 0),
      ),
);
