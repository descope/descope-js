import { CookieConfig, CustomStorage, OidcConfig } from '@descope/web-js-sdk';

// these types mirror @descope/web-component on purpose: importing them from there
// makes this package's types load web-component's, which don't resolve under
// moduleResolution "node"
export type ILogger = Partial<{
  error(...data: any[]): void;
  warn(...data: any[]): void;
  info(...data: any[]): void;
  debug(...data: any[]): void;
}>;

type ThemeColor = {
  main: string;
  dark: string;
  light: string;
  highlight: string;
  contrast: string;
};

type OverrideTheme = {
  globals?: {
    colors?: {
      primary?: ThemeColor;
      secondary?: ThemeColor;
    };
  };
};

export type OverrideThemes = {
  dark?: OverrideTheme;
  light?: OverrideTheme;
};
export class DescopeAuthConfig {
  projectId = '';
  baseUrl?: string;
  baseStaticUrl?: string;
  baseCdnUrl?: string;
  // Default is true. If true, tokens will be stored on local storage.
  persistTokens?: boolean;
  // Default is true. If true, the SDK will automatically refresh the session token when it is about to expire
  autoRefresh?: boolean;
  sessionTokenViaCookie?: CookieConfig;
  // If truthy the SDK refresh and logout functions will use the OIDC client
  // Accepts boolean or OIDC configuration
  oidcConfig?: OidcConfig;
  // Default is true. If true, last authenticated user will be stored on local storage and can accessed with getUser function
  storeLastAuthenticatedUser?: boolean;
  pathsToIntercept?: string[];
  // Custom storage configuration for tokens and user data
  customStorage?: CustomStorage;
}
