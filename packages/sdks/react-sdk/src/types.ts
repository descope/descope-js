import AccessKeyManagementWidget from '@descope/access-key-management-widget';
import ApplicationsPortalWidget from '@descope/applications-portal-widget';
import AuditManagementWidget from '@descope/audit-management-widget';
import RoleManagementWidget from '@descope/role-management-widget';
import TenantProfileWidget from '@descope/tenant-profile-widget';
import UserManagementWidget from '@descope/user-management-widget';
import UserProfileWidget from '@descope/user-profile-widget';
import OutboundApplicationsWidget from '@descope/outbound-applications-widget';
import InboundApplicationsWidget from '@descope/inbound-applications-widget';
import type {
  AutoFocusOptions,
  CustomStorage,
  FlowJWTResponse,
  ILogger,
  ThemeOptions,
} from '@descope/web-component';
import type OverrideThemes from '@descope/web-component';
import DescopeWc from '@descope/web-component';
import type { CookieConfig, UserResponse } from '@descope/web-js-sdk';
import React, { DOMAttributes } from 'react';
import createSdk from './sdk';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      ['descope-wc']: DescopeCustomElement;
      ['descope-user-management-widget']: UserManagementCustomElement;
      ['descope-role-management-widget']: RoleManagementCustomElement;
      ['descope-access-key-management-widget']: AccessKeyManagementCustomElement;
      ['descope-audit-management-widget']: AuditManagementCustomElement;
      ['descope-user-profile-widget']: UserProfileCustomElement;
      ['descope-applications-portal-widget']: ApplicationsPortalCustomElement;
      ['descope-tenant-profile-widget']: TenantProfileCustomElement;
      ['descope-outbound-applications-widget']: OutboundApplicationsCustomElement;
      ['descope-inbound-applications-widget']: InboundApplicationsCustomElement;
    }
  }
}

type WidgetProps = {
  logger?: ILogger;
  tenant: string;
  widgetId: string;
  // If theme is not provided - the OS theme will be used
  theme?: ThemeOptions;
  // If locale is not provided - the browser's locale will be used
  locale?: string;
  debug?: boolean;
  styleId?: string;
  onReady?: CustomEventCb<{}>;
  // use to override screen's form inputs in the widget's flow execution
  form?: Record<string, any>;
  // use to override client context in the widget's flow execution
  client?: Record<string, any>;
};

type FlowResponse = Awaited<ReturnType<Sdk['flow']['next']>>;

type ErrorResponse = Required<FlowResponse>['error'];

type JWTResponse = Required<Required<FlowResponse>['data']>['authInfo'];

type CustomEventCb<T extends Record<string, any>> = (e: CustomEvent<T>) => void;

export type User = UserResponse;

export type Sdk = ReturnType<typeof createSdk>;

export type CustomElement<T> = Partial<
  T &
    DOMAttributes<T> & {
      children: React.ReactNode;
      ref: React.Ref<HTMLElement>;
    }
>;

export type DescopeCustomElement = CustomElement<DescopeWc>;

export type UserManagementCustomElement = CustomElement<
  typeof UserManagementWidget & UserManagementProps
>;

export type RoleManagementCustomElement = CustomElement<
  typeof RoleManagementWidget & RoleManagementProps
>;

export type AccessKeyManagementCustomElement = CustomElement<
  typeof AccessKeyManagementWidget & AccessKeyManagementProps
>;

export type AuditManagementCustomElement = CustomElement<
  typeof AuditManagementWidget & AuditManagementProps
>;

export type UserProfileCustomElement = CustomElement<
  typeof UserProfileWidget & UserProfileProps
>;

export type ApplicationsPortalCustomElement = CustomElement<
  typeof ApplicationsPortalWidget & ApplicationsPortalProps
>;

export type TenantProfileCustomElement = CustomElement<
  typeof TenantProfileWidget & TenantProfileProps
>;

export type OutboundApplicationsCustomElement = CustomElement<
  typeof OutboundApplicationsWidget & OutboundApplicationsProps
>;

export type InboundApplicationsCustomElement = CustomElement<
  typeof InboundApplicationsWidget & InboundApplicationsProps
>;

export interface IContext {
  fetchUser: () => void;
  user: User;
  isUserLoading: boolean;
  isUserFetchStarted: boolean;
  isUserFetchCompleted: boolean;
  fetchSession: () => void;
  session: string;
  isAuthenticated: boolean;
  isSessionLoading: boolean;
  isOidcLoading: boolean;
  isSessionFetchStarted: boolean;
  isSessionFetchCompleted: boolean;
  projectId: string;
  baseUrl?: string;
  styleId?: string;
  baseStaticUrl?: string;
  baseCdnUrl?: string;
  storeLastAuthenticatedUser?: boolean;
  keepLastAuthenticatedUserAfterLogout?: boolean;
  refreshCookieName?: string;
  sessionTokenViaCookie?: CookieConfig;
  refreshTokenViaCookie?: CookieConfig;
  customStorage?: CustomStorage;
  claims?: JWTResponse['claims'];
  sdk?: Sdk;
  setUser: React.Dispatch<React.SetStateAction<User>>;
  setSession: React.Dispatch<React.SetStateAction<string>>;
  setIsAuthenticated: React.Dispatch<React.SetStateAction<boolean>>;
}

export type DescopeProps = {
  flowId: string;
  onSuccess?: CustomEventCb<FlowJWTResponse>;
  onError?: CustomEventCb<ErrorResponse>;
  onReady?: CustomEventCb<{}>;
  logger?: ILogger;
  tenant?: string;
  // If theme is not provided - the OS theme will be used
  theme?: ThemeOptions;
  // If locale is not provided - the browser's locale will be used
  locale?: string;
  // A preference list of locales (e.g. 'fr-CA,fr,en' or 'fr-CA fr en'), used instead of locale when provided.
  // The first locale the flow is translated to is used, and an entry like 'fr-CA' also matches 'fr'
  locales?: string;
  nonce?: string;
  autoFocus?: AutoFocusOptions;
  validateOnBlur?: boolean;
  restartOnError?: boolean;
  // when true, flow start/next requests include the current session JWT, exposing its validated claims to the flow via the sessionJwtClaims context key
  sendSessionToken?: boolean;
  debug?: boolean;
  telemetryKey?: string;
  redirectUrl?: string;
  allowedRedirectOrigins?: string[];
  outboundAppId?: string;
  outboundAppScopes?: string[];
  popupOrigin?: string;
  errorTransformer?: (error: { text: string; type: string }) => string;
  // use to override screen's form inputs in flow execution
  form?: Record<string, any>;
  // use to override client context in flow execution
  client?: Record<string, any>;
  styleId?: string;
  dismissScreenErrorOnInput?: boolean;
  onScreenUpdate?: (
    screenName: string,
    context: Record<string, any>,
    next: (
      interactionId: string,
      form: Record<string, any>,
    ) => Promise<unknown>,
    ref: HTMLElement,
  ) => boolean | Promise<boolean>;
  children?: React.ReactNode;
  externalRequestId?: string;
  themeOverride?: OverrideThemes;
};

export type UserManagementProps = WidgetProps;

export type RoleManagementProps = WidgetProps;

export type AccessKeyManagementProps = WidgetProps;

export type AuditManagementProps = WidgetProps;

export type UserProfileProps = Omit<WidgetProps, 'tenant'> & {
  onLogout?: (e: CustomEvent) => void;
  /**
   * The auth domain does not know this user, so the app should sign them in.
   * Not a logout: this app's own session is untouched.
   */
  onFlowPopupUnauthenticated?: (e: CustomEvent) => void;
};

export type ApplicationsPortalProps = Omit<WidgetProps, 'tenant'> & {
  onLogout?: (e: CustomEvent) => void;
};

export type TenantProfileProps = WidgetProps;

export type OutboundApplicationsProps = WidgetProps;

export type InboundApplicationsProps = Omit<WidgetProps, 'tenant'> & {
  onRevoke?: CustomEventCb<{ appId: string; appIds: string[] }>;
};

export type { ILogger };
export type DefaultFlowProps = Omit<DescopeProps, 'flowId'>;
