/* eslint-disable no-param-reassign */
import { compose, createSingletonMixin } from '@descope/sdk-helpers';
import {
  createStateManagementMixin,
  initLifecycleMixin,
  loggerMixin,
} from '@descope/sdk-mixins';
import {
  getMe,
  listDevices,
  listPasskeys,
  logout,
  searchConsents,
  selectTenant,
} from '../state/asyncActions';
import { initialState } from '../state/initialState';
import { apiMixin } from './apiMixin';

export const stateManagementMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) => {
    const BaseClass = compose(
      createStateManagementMixin({
        name: 'widget',
        initialState,
        reducers: {
          clearNotifications: (state) => {
            state.notifications = [];
          },
          addSuccessNotification: (state, { payload }: { payload: string }) => {
            state.notifications.push({ type: 'success', msg: payload });
          },
          setCurrentTenantId: (
            state,
            { payload }: { payload: string | null },
          ) => {
            state.tenant.currentTenantId = payload;
          },
        },
        extraReducers: (builder) => {
          getMe.reducer(builder);
          listDevices.reducer(builder);
          listPasskeys.reducer(builder);
          logout.reducer(builder);
          searchConsents.reducer(builder);
          selectTenant.reducer(builder);
        },
        asyncActions: {
          getMe: getMe.action,
          listDevices: listDevices.action,
          listPasskeys: listPasskeys.action,
          logout: logout.action,
          searchConsents: searchConsents.action,
          selectTenant: selectTenant.action,
        },
      }),
      initLifecycleMixin,
      loggerMixin,
      apiMixin,
    )(superclass);
    return class StateManagementMixinClass extends BaseClass {
      state = initialState;

      constructor(...args: any) {
        super(...args);

        this.subscribe((state) => {
          this.logger.debug('State update:', state);
          this.state = state;
        });
      }
    };
  },
);
