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

// for grouping: trims \s without U+FEFF, plus U+0085, in linear time
const trimName = (name: string) =>
  name.match(/\P{White_Space}(?:[\s\S]*\P{White_Space})?/u)?.[0] || '';

// for grouping: ignores case, but keeps U+0130 as it is
const lowerName = (name: string) =>
  name.replace(/[^\u0130]+/g, (part) => part.toLowerCase());

const directionControls = /[\u202A-\u202E\u2066-\u2069]/g;
const notText = /(?!\p{White_Space})[\p{Cc}\p{Cn}\p{Co}\uFFF9-\uFFFB]/gu;
const blankRun =
  /[\p{White_Space}\u2800\u3164\uFFA0\u115F\u1160\uFFFC][\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{M}\u2800\uFFFC]*(?:[\p{White_Space}\u2800\u3164\uFFA0\u115F\u1160\uFFFC]|$)/gu;
const paintsNothing =
  /[\p{White_Space}\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\p{M}\u2800\uFFFC]/gu;

const getDisplayName = ({ appName, appId }: InboundAppConsent) => {
  const name = (appName || '')
    .replace(directionControls, '')
    .replace(notText, '')
    .replace(blankRun, ' ')
    .trim();
  return name.replace(paintsNothing, '') ? name : appId;
};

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
  const name = trimName(appName || '');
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
