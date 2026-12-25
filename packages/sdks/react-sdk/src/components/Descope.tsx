/* eslint-disable react/prop-types */
import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from 'react';
import { baseHeaders } from '../constants';
import Context from '../hooks/Context';
import { DescopeProps } from '../types';
import { getGlobalSdk } from '../sdk';
import withPropsMapping from './withPropsMapping';

// web-component code uses browser API, but can be used in SSR apps, hence the lazy loading
const DescopeWC = lazy(async () => {
  const updateDynamicHeader = (key: string, value: string) => {
    if (value) {
      baseHeaders[key] = value;
    } else {
      delete baseHeaders[key];
    }
  };

  const WebComponent: any =
    // `customElements` is undeclared (not just undefined) on the server, so it
    // has to be reached through `globalThis` - `customElements?.` alone throws
    // a ReferenceError and defeats the lazy loading above.
    globalThis.customElements?.get('descope-wc') ||
    (await import('@descope/web-component').then((module) => module.default));

  WebComponent.sdkConfigOverrides = {
    // Overrides the web-component's base headers to indicate usage via the React SDK
    baseHeaders,
    // Disables token persistence within the web-component to delegate token management
    // to the global SDK hooks. This ensures token handling aligns with the SDK's configuration,
    // and web-component requests leverage the global SDK's beforeRequest hooks for consistency
    persistTokens: false,
    hooks: {
      get beforeRequest() {
        // Retrieves the beforeRequest hook from the global SDK, which is initialized
        // within the AuthProvider using the desired configuration. This approach ensures
        // the web-component utilizes the same beforeRequest hooks as the global SDK
        return getGlobalSdk().httpClient.hooks.beforeRequest;
      },
      set beforeRequest(_) {
        // The empty setter prevents runtime errors when attempts are made to assign a value to 'beforeRequest'.
        // JavaScript objects default to having both getters and setters
      },
    },
  };

  return {
    default: withPropsMapping(
      React.forwardRef<HTMLElement>(
        ({ 'external-request-id': externalRequestId, ...props }: any, ref) => {
          // update the dynamic headers with the external request ID if provided
          useMemo(() => {
            updateDynamicHeader('x-external-rid', externalRequestId);
          }, [externalRequestId]);

          return <descope-wc ref={ref} {...props} />;
        },
      ),
    ),
  };
});

const Descope = React.forwardRef<HTMLElement, DescopeProps>(
  (
    {
      flowId,
      onSuccess,
      onError,
      onReady,
      logger,
      tenant,
      theme,
      nonce,
      locale,
      locales,
      debug,
      hostedPage,
      client,
      form,
      telemetryKey,
      redirectUrl,
      allowedRedirectOrigins,
      autoFocus,
      validateOnBlur,
      restartOnError,
      sendSessionToken,
      errorTransformer,
      styleId,
      onScreenUpdate,
      dismissScreenErrorOnInput,
      outboundAppId,
      outboundAppScopes,
      popupOrigin,
      passkeyDomain,
      children,
      externalRequestId,
      themeOverride,
    },
    ref,
  ) => {
    const [innerRef, setInnerRef] = useState(null);

    useImperativeHandle(ref, () => innerRef);

    const {
      projectId,
      baseUrl,
      baseStaticUrl,
      baseCdnUrl,
      storeLastAuthenticatedUser,
      keepLastAuthenticatedUserAfterLogout,
      refreshCookieName,
      customStorage,
      sdk,
    } = React.useContext(Context);

    const handleSuccess = useCallback(
      async (e: CustomEvent) => {
        // In order to make sure all the after-hooks are running with the success response
        // we are generating a fake response with the success data and calling the http client after hook fn with it
        await sdk.httpClient.hooks.afterRequest(
          {} as any,
          new Response(JSON.stringify(e.detail)),
        );
        if (onSuccess) {
          onSuccess(e);
        }
      },
      [onSuccess],
    );

    useEffect(() => {
      const ele = innerRef;
      ele?.addEventListener('success', handleSuccess);
      if (onError) ele?.addEventListener('error', onError);
      if (onReady) ele?.addEventListener('ready', onReady);

      return () => {
        if (onError) ele?.removeEventListener('error', onError);
        if (onReady) ele?.removeEventListener('ready', onReady);

        ele?.removeEventListener('success', handleSuccess);
      };
    }, [innerRef, onError, handleSuccess]);

    // Success event
    useEffect(() => {
      const ele = innerRef;
      ele?.addEventListener('success', handleSuccess);
      return () => {
        ele?.removeEventListener('success', handleSuccess);
      };
    }, [innerRef, handleSuccess]);

    // Error event
    useEffect(() => {
      const ele = innerRef;
      if (onError) ele?.addEventListener('error', onError);

      return () => {
        if (onError) ele?.removeEventListener('error', onError);
      };
    }, [innerRef, onError]);

    // Ready event
    useEffect(() => {
      const ele = innerRef;
      if (onReady) ele?.addEventListener('ready', onReady);

      return () => {
        if (onReady) ele?.removeEventListener('error', onReady);
      };
    }, [innerRef, onReady]);

    return (
      /**
       * in order to avoid redundant remounting of the WC, we are wrapping it with a form element
       * this workaround is done in order to support webauthn passkeys
       * it can be removed once this issue will be solved
       * https://bugs.chromium.org/p/chromium/issues/detail?id=1404106#c2
       */
	<form>
		<Suspense fallback={null}>
			<DescopeWC
            projectId={projectId}
            flowId={flowId}
            baseUrl={baseUrl}
            baseStaticUrl={baseStaticUrl}
            baseCdnUrl={baseCdnUrl}
            ref={setInnerRef}
            telemetryKey={telemetryKey}
            redirectUrl={redirectUrl}
            autoFocus={autoFocus}
            styleId={styleId}
            validateOnBlur={validateOnBlur}
            restartOnError={restartOnError}
            keepLastAuthenticatedUserAfterLogout={
              keepLastAuthenticatedUserAfterLogout
            }
            tenant={tenant}
            externalRequestId={externalRequestId}
            customStorage={customStorage}
            {...{
              // attributes
              'theme.attr': theme,
              'nonce.attr': nonce,
              'locale.attr': locale,
              'locales.attr': locales,
              'form.attr': form,
              'client.attr': client,
              'theme-override.attr': themeOverride,
              'debug.attr': debug,
              'hosted-page.attr': hostedPage,
              'outbound-app-id.attr': outboundAppId,
              'outbound-app-scopes.attr': outboundAppScopes,
              'popup-origin.attr': popupOrigin,
              'passkey-domain.attr': passkeyDomain,
              'store-last-authenticated-user.attr': storeLastAuthenticatedUser,
              'send-session-token.attr': sendSessionToken,
              'refreshCookieName.attr': refreshCookieName,
              'dismiss-screen-error-on-input.attr': dismissScreenErrorOnInput,
              // props
              'errorTransformer.prop': errorTransformer,
              'allowedRedirectOrigins.prop': allowedRedirectOrigins,
              'logger.prop': logger,
              'onScreenUpdate.prop': onScreenUpdate,
              'customStorage.prop': customStorage,
            }}
          >
				{children}
			</DescopeWC>
		</Suspense>
	</form>
    );
  },
);

export default Descope;
