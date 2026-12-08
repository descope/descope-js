import React, {
  lazy,
  Suspense,
  useImperativeHandle,
  useState,
  useEffect,
} from 'react';
import Context from '../hooks/Context';
import { InboundApplicationsProps } from '../types';
import withPropsMapping from './withPropsMapping';

const InboundApplicationsWC = lazy(async () => {
  await import('@descope/inbound-applications-widget');

  return {
    default: withPropsMapping(
      React.forwardRef<HTMLElement>((props, ref) => (
        <descope-inbound-applications-widget ref={ref} {...props} />
      )),
    ),
  };
});

const InboundApplications = React.forwardRef<
  HTMLElement,
  InboundApplicationsProps
>(
  (
    {
      logger,
      theme,
      locale,
      debug,
      widgetId,
      styleId,
      onReady,
      onRevoke,
      client,
      form,
    },
    ref,
  ) => {
    const [innerRef, setInnerRef] = useState(null);

    useImperativeHandle(ref, () => innerRef);

    const { projectId, baseUrl, baseStaticUrl, baseCdnUrl, refreshCookieName } =
      React.useContext(Context);

    useEffect(() => {
      const ele = innerRef;
      if (onReady) ele?.addEventListener('ready', onReady);
      if (onRevoke) ele?.addEventListener('revoke', onRevoke);

      return () => {
        if (onReady) ele?.removeEventListener('ready', onReady);
        if (onRevoke) ele?.removeEventListener('revoke', onRevoke);
      };
    }, [innerRef, onReady, onRevoke]);

    return (
      <Suspense fallback={null}>
        <InboundApplicationsWC
          ref={setInnerRef}
          projectId={projectId}
          widgetId={widgetId}
          baseUrl={baseUrl}
          baseStaticUrl={baseStaticUrl}
          baseCdnUrl={baseCdnUrl}
          {...{
            'theme.attr': theme,
            'locale.attr': locale,
            'debug.attr': debug,
            'styleId.attr': styleId,
            'refreshCookieName.attr': refreshCookieName,
            'client.attr': client,
            'form.attr': form,
            'logger.prop': logger,
          }}
        />
      </Suspense>
    );
  },
);

export default InboundApplications;
