import { createSelector } from 'reselect';
import { InboundAppConsent } from '../api/types';
import { State } from './types';

export const getMe = (state: State) => state.me.data;

export const getUserId = createSelector(getMe, (me) => me.userId);

export const getPicture = createSelector(getMe, (me) => me.picture);
export const getEmail = createSelector(getMe, (me) => me.email);
export const getIsEmailVerified = createSelector(
  getMe,
  (me) => me.verifiedEmail,
);
export const getName = createSelector(getMe, (me) => me.name);
export const getPhone = createSelector(getMe, (me) => me.phone);
export const getIsPhoneVerified = createSelector(
  getMe,
  (me) => me.verifiedPhone,
);

// Badge label selectors - returns 'Unverified' or empty string
export const getEmailBadgeLabel = createSelector(
  getEmail,
  getIsEmailVerified,
  (email, isVerified) =>
    email && email.trim() !== '' && !isVerified ? 'Unverified' : '',
);

export const getPhoneBadgeLabel = createSelector(
  getPhone,
  getIsPhoneVerified,
  (phone, isVerified) =>
    phone && phone.trim() !== '' && !isVerified ? 'Unverified' : '',
);

export const getRecoveryEmail = createSelector(getMe, (me) => me.recoveryEmail);
export const getIsRecoveryEmailVerified = createSelector(
  getMe,
  (me) => me.verifiedRecoveryEmail,
);
export const getRecoveryPhone = createSelector(getMe, (me) => me.recoveryPhone);
export const getIsRecoveryPhoneVerified = createSelector(
  getMe,
  (me) => me.verifiedRecoveryPhone,
);

// Recovery values are only "fulfilled" once verified via the validation flow. An unverified
// (pending) recovery value renders as empty, prompting the user to set + verify it.
export const getVerifiedRecoveryEmail = createSelector(
  getRecoveryEmail,
  getIsRecoveryEmailVerified,
  (recoveryEmail, isVerified) => (isVerified ? recoveryEmail : ''),
);

export const getVerifiedRecoveryPhone = createSelector(
  getRecoveryPhone,
  getIsRecoveryPhoneVerified,
  (recoveryPhone, isVerified) => (isVerified ? recoveryPhone : ''),
);
export const getHasPasskey = createSelector(getMe, (me) => me.webauthn);
export const getHasPassword = createSelector(getMe, (me) => me.password);
export const getHasTotp = createSelector(getMe, (me) => me.TOTP);

// Shared empty default so the no-attributes case keeps a stable reference
// across recomputes (getMe is a plain extractor, so this selector re-runs on
// every me.data replacement; a fresh {} each time would defeat downstream
// shallow-compare / effect-dep checks).
const EMPTY_ATTRS: Record<string, any> = {};

export const getUserCustomAttrs = createSelector(
  getMe,
  // Default to an empty object: a user with no custom attributes has an
  // undefined `customAttributes`, and consumers index into the result.
  (me) => (me.customAttributes ?? EMPTY_ATTRS) as Record<string, any>,
);

export const getUserBuiltinAttrs = createSelector(getMe, (me) => ({
  givenName: me.givenName,
  middleName: me.middleName,
  familyName: me.familyName,
}));

export const getDeviceList = (state: State) => state.devices.data;

export const getTrustedDevices = createSelector(getDeviceList, (devices) =>
  devices.map(({ id, name, deviceType, lastLoginTime, isCurrentDevice }) => ({
    id,
    name,
    deviceType,
    lastLoginDate: parseInt(lastLoginTime, 10) * 1000,
    isCurrent: isCurrentDevice,
  })),
);

export const getPasskeyList = (state: State) => state.passkeys.data;

export const getUserPasskeys = createSelector(getPasskeyList, (passkeys) =>
  passkeys.map(({ id, displayName, kind, createdTime }) => ({
    id,
    name: displayName,
    passkeyType: kind,
    createdAt: createdTime * 1000,
  })),
);

export const getNotifications = (state: State) => state.notifications;

export const getUserTenants = createSelector(
  getMe,
  (me) => me.userTenants || [],
);

export const getCurrentTenantId = (state: State) =>
  state.tenant.currentTenantId;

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
