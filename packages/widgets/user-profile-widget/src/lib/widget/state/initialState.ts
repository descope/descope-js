import { State } from './types';

export const initialState: State = {
  me: {
    loading: false,
    error: null,
    data: {},
  },
  devices: {
    loading: false,
    error: null,
    data: [],
  },
  passkeys: {
    loading: false,
    error: null,
    data: [],
  },
  consentsList: {
    loading: false,
    error: null,
    data: [],
  },
  tenant: {
    currentTenantId: null,
    previousTenantId: null,
  },
  selectTenant: {
    loading: false,
    error: null,
  },
  notifications: [],
};
