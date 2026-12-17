import { compose, createSingletonMixin } from '@descope/sdk-helpers';
import {
  componentsConditionsMixin,
  debuggerMixin,
  themeMixin,
} from '@descope/sdk-mixins';
import { flowRedirectUrlMixin } from '../flowRedirectUrlMixin';
import { nativeBridgeMixin } from '../nativeBridgeMixin';
import { initAvatarMixin } from './initComponentsMixins/initAvatarMixin';
import { initEmailUserAttrMixin } from './initComponentsMixins/initEmailUserAttrMixin';
import { initLogoutMixin } from './initComponentsMixins/initLogoutMixin';
import { initNameUserAttrMixin } from './initComponentsMixins/initNameUserAttrMixin';
import { initPasskeyUserAuthMethodMixin } from './initComponentsMixins/initPasskeyUserAuthMethodMixin';
import { initPasswordUserAuthMethodMixin } from './initComponentsMixins/initPasswordUserAuthMethodMixin';
import { initPhoneUserAttrMixin } from './initComponentsMixins/initPhoneUserAttrMixin';
import { initRecoveryEmailUserAttrMixin } from './initComponentsMixins/initRecoveryEmailUserAttrMixin';
import { initRecoveryPhoneUserAttrMixin } from './initComponentsMixins/initRecoveryPhoneUserAttrMixin';
import { initTotpUserAuthMethodMixin } from './initComponentsMixins/initTotpUserAuthMethodMixin';
import { initUserBuiltinAttributesMixin } from './initComponentsMixins/initUserBuiltinAttributesMixin';
import { initUserCustomAttributesMixin } from './initComponentsMixins/initUserCustomAttributesMixin';
import { initTrustedDevicesMixin } from './initComponentsMixins/initTrustedDevicesMixin';
import { initUserPasskeysMixin } from './initComponentsMixins/initUserPasskeysMixin';
import { initNotificationsMixin } from './initComponentsMixins/initNotificationsMixin';
import { initTenantSelectorMixin } from './initComponentsMixins/initTenantSelectorMixin';
import { initGenericFlowButtonMixin } from './initComponentsMixins/initGenericFlowButtonMixin';
import { initInboundAppsMixin } from './initComponentsMixins/initInboundAppsMixin';

export const initMixin = createSingletonMixin(
  <T extends CustomElementConstructor>(superclass: T) =>
    /* @ts-ignore */
    class InitMixinClass extends compose(
      initInboundAppsMixin,
      initTrustedDevicesMixin,
      initUserPasskeysMixin,
      initNotificationsMixin,
      initTenantSelectorMixin,
      initGenericFlowButtonMixin,
      // Last so its init wraps the widget render: it fires the conditions fetch
      // before render and applies the verdict in onWidgetRootReady.
      componentsConditionsMixin,
    )(
      compose(
        debuggerMixin,
        themeMixin,
        flowRedirectUrlMixin, // This mixin must be before all other mixins that loads flows
        initUserCustomAttributesMixin,
        initEmailUserAttrMixin,
        initAvatarMixin,
        initNameUserAttrMixin,
        initPhoneUserAttrMixin,
        initRecoveryEmailUserAttrMixin,
        initRecoveryPhoneUserAttrMixin,
        initPasskeyUserAuthMethodMixin,
        initPasswordUserAuthMethodMixin,
        initTotpUserAuthMethodMixin,
        initUserBuiltinAttributesMixin,
        initLogoutMixin,
        // IMPORTANT: ORDER MATTERS
        // nativeBridgeMixin overrides `init()`, `handleLogout()` and `getWidgetConfig()` from the mixins above it
        nativeBridgeMixin,
      )(superclass) as T,
    ) {
      async init() {
        await super.init?.();
      }
    },
);
