import { ActionReducerMapBuilder } from '@reduxjs/toolkit';
import { Sdk } from '../api/sdk';
import { InboundAppConsent } from '../api/types';

type Device = {
  id: string;
  name: string;
  deviceType: 'desktop' | 'mobile' | 'tablet' | 'unknown';
  isCurrentDevice: boolean;
  lastLoginTime: string;
};

type Passkey = {
  id: string;
  createdTime: number;
  displayName: string;
  kind: string;
  rpId: string;
};

export type State = {
  me: {
    loading: boolean;
    error: unknown;
    data: Record<string, any>;
  };
  devices: {
    loading: boolean;
    error: unknown;
    data: Device[];
  };
  passkeys: {
    loading: boolean;
    error: unknown;
    data: Passkey[];
  };
  consentsList: {
    loading: boolean;
    error: unknown;
    data: InboundAppConsent[];
    total?: number;
  };
  tenant: {
    currentTenantId: string | null;
    previousTenantId: string | null;
  };
  selectTenant: {
    loading: boolean;
    error: unknown;
  };
  notifications: Notification[];
};

type First<T extends any[]> = T extends [infer U, ...any[]] ? U : never;

export type FirstParameter<T extends (...args: any[]) => any> = First<
  Parameters<T>
>;

export type ThunkConfigExtraApi = { extra: { api: Sdk } };

export type RemoveVoid<T> = T extends void ? never : T;

export type Builder = ActionReducerMapBuilder<State>;

type Notification = {
  type: 'success' | 'error';
  msg: string;
};
