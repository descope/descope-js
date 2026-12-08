import { createSelector } from 'reselect';
import { InboundAppConsent } from '../api/types';
import { State } from './types';

export type ConsentStatus = 'active' | 'expired' | 'blocked';

const formatEpochSeconds = (epochSeconds?: number) =>
  epochSeconds ? new Date(epochSeconds * 1000).toLocaleString() : '';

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

export const getRawConsentsList = (state: State) => state.consentsList.data;

export const getConsentsList = createSelector(getRawConsentsList, (consents) =>
  consents
    .map((consent) => ({
      appId: consent.appId,
      appName: consent.appName || consent.appId,
      appLogo: consent.appLogo,
      scopes: describeScopes(consent),
      grantedDate: formatEpochSeconds(consent.createdTime),
      updatedDate: formatEpochSeconds(consent.modifiedTime),
      expiryDate: formatEpochSeconds(consent.ExpireTime),
      status: getConsentStatus(consent),
      createdTime: consent.createdTime,
    }))
    .sort(
      (first, second) =>
        first.appName.localeCompare(second.appName) ||
        (second.createdTime || 0) - (first.createdTime || 0),
    ),
);
