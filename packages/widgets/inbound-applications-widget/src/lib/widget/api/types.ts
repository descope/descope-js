import createWebSdk from '@descope/web-js-sdk';

export type Sdk = ReturnType<typeof createWebSdk>;

export type HttpClient = Sdk['httpClient'];

export type InboundAppConsent = {
  id: string;
  appId: string;
  appName?: string;
  appLogo?: string;
  scopes?: string[];
  scopeDescriptions?: Record<string, string>;
  createdTime?: number;
  modifiedTime?: number;
  ExpireTime?: number;
  authMethod?: string;
  blocked?: boolean;
  dynamicallyRegistered?: boolean;
  appAgentic?: boolean;
};
