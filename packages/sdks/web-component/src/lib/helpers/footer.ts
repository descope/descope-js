import type { ProjectConfiguration } from '../types';

export const FOOTER_ID = 'footer';

export const CLAIM_BANNER_COMPONENT = 'descope-claim-banner';

// The config only says which footer components exist (today: the claim
// banner); the SDK decides what to render, so a config value can never render
// an element or set an attribute. Only a literal `true` turns the banner on.
export const getFooterComponentNames = (
  projectConfig: ProjectConfiguration | undefined,
): string[] =>
  projectConfig?.claimBanner === true ? [CLAIM_BANNER_COMPONENT] : [];

// The docs link is the only value the config passes on to an element. It is
// accepted only for a shown banner, as an https URL without credentials, so a
// config value can never render a script URL or a claim link.
export const getClaimBannerDocsUrl = (
  projectConfig: ProjectConfiguration | undefined,
): string | undefined => {
  const value = projectConfig?.claimBannerDocsUrl;
  if (projectConfig?.claimBanner !== true || typeof value !== 'string') {
    return undefined;
  }
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) {
      return undefined;
    }
    return url.href;
  } catch (e) {
    return undefined;
  }
};
