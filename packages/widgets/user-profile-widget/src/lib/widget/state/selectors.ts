import { createSelector } from 'reselect';
import { buildRow, groupConsents, isConsentExpired } from './consentsHelpers';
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

const getRawConsentsList = (state: State) => state.consentsList.data;

export const getConsentsListError = (state: State) => state.consentsList.error;

export const getConsentsList = createSelector(
  [getRawConsentsList],
  (consents) =>
    groupConsents(
      consents.filter(
        (consent) =>
          !!consent.appId && !consent.blocked && !isConsentExpired(consent),
      ),
    )
      .map(buildRow)
      .sort(
        (first, second) =>
          (second.grantedDate || 0) - (first.grantedDate || 0) ||
          first.appName.localeCompare(second.appName),
      ),
);
