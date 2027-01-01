import { InboundAppConsent } from '../api/types';

const toEpochMillis = (epochSeconds?: number) =>
  epochSeconds ? epochSeconds * 1000 : undefined;

export const isConsentExpired = ({ ExpireTime }: InboundAppConsent) =>
  !!ExpireTime && ExpireTime * 1000 < Date.now();

const describeScopes = ({ scopes, scopeDescriptions }: InboundAppConsent) =>
  (scopes || []).map(
    (scope) =>
      (Object.prototype.hasOwnProperty.call(scopeDescriptions || {}, scope) &&
        scopeDescriptions?.[scope]) ||
      scope,
  );

// for grouping: ignores case, but keeps U+0130 as it is
const lowerName = (name: string) =>
  name.replace(/[^\u0130]+/g, (part) => part.toLowerCase());

const getDisplayName = ({ appName, appId }: InboundAppConsent) =>
  (appName || '').trim() || appId;

const minDefined = (values: (number | undefined)[]) => {
  const defined = values.filter((value): value is number => !!value);
  return defined.length ? Math.min(...defined) : undefined;
};

const maxDefined = (values: (number | undefined)[]) => {
  const defined = values.filter((value): value is number => !!value);
  return defined.length ? Math.max(...defined) : undefined;
};

const getGroupKey = ({
  dynamicallyRegistered,
  appName,
  appId,
}: InboundAppConsent) => {
  const name = (appName || '').trim();
  return dynamicallyRegistered && name
    ? `dcr:${lowerName(name)}`
    : `app:${appId}`;
};

export const groupConsents = (consents: InboundAppConsent[]) => {
  const groups = new Map<string, InboundAppConsent[]>();
  consents.forEach((consent) => {
    const key = getGroupKey(consent);
    groups.set(key, [...(groups.get(key) || []), consent]);
  });
  return [...groups.values()];
};

const appIdSuffixLength = 6;

const describeMember = (consent: InboundAppConsent) =>
  `${getDisplayName(consent)} (${consent.appId.slice(-appIdSuffixLength)})`;

export const buildRow = (members: InboundAppConsent[]) => {
  const [first] = members;
  return {
    appId: first.appId,
    appName: getDisplayName(first),
    appLogo: members.find(({ appLogo }) => appLogo)?.appLogo,
    scopes: [...new Set(members.flatMap(describeScopes))],
    grantedDate: toEpochMillis(
      minDefined(members.map(({ createdTime }) => createdTime)),
    ),
    updatedDate: toEpochMillis(
      maxDefined(members.map(({ modifiedTime }) => modifiedTime)),
    ),
    expiryDate: members.every(({ ExpireTime }) => ExpireTime)
      ? toEpochMillis(maxDefined(members.map(({ ExpireTime }) => ExpireTime)))
      : undefined,
    revocable: members.some(({ authMethod }) => !authMethod),
    kind: members.some(({ appAgentic }) => appAgentic)
      ? ('agent' as const)
      : ('application' as const),
    members:
      members.length > 1 && first.dynamicallyRegistered
        ? members.map(describeMember)
        : undefined,
  };
};
