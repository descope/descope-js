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
