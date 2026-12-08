// eslint-disable-next-line @typescript-eslint/no-unused-vars
import type { Unsubscribe } from 'redux';
import { InboundApplicationsWidget } from './widget';

export default InboundApplicationsWidget;

customElements.define(
  'descope-inbound-applications-widget',
  InboundApplicationsWidget,
);
