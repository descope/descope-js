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
  (consent.scopes || [])
    .map((scope) => consent.scopeDescriptions?.[scope] || scope)
    .join(', ');

export const getRawConsentsList = (state: State) => state.consentsList.data;

export const getSelectedConsentsIds = (state: State) =>
  state.selectedConsentsIds;

export const getConsentsList = createSelector(getRawConsentsList, (consents) =>
  consents
    .map((consent) => ({
      ...consent,
      appName: consent.appName || consent.appId,
      scopesDescription: describeScopes(consent),
      createdTimeFormatted: formatEpochSeconds(consent.createdTime),
      modifiedTimeFormatted: formatEpochSeconds(consent.modifiedTime),
      expireTimeFormatted: formatEpochSeconds(consent.ExpireTime) || 'Never',
      status: getConsentStatus(consent),
    }))
    .sort(
      (first, second) =>
        first.appName.localeCompare(second.appName) ||
        (second.createdTime || 0) - (first.createdTime || 0),
    ),
);

export const getSelectedConsent = createSelector(
  getConsentsList,
  getSelectedConsentsIds,
  (consents, selectedIds) =>
    selectedIds.length === 1
      ? consents.find((consent) => consent.id === selectedIds[0])
      : undefined,
);

export const getCanRevokeSelectedConsent = createSelector(
  getSelectedConsent,
  (consent) => !!consent && consent.status !== 'blocked',
);
