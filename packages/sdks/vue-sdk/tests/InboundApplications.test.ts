import { mount } from '@vue/test-utils';
import InboundApplications from '../src/InboundApplications.vue';

jest.mock('../src/hooks', () => ({
  useOptions: () => ({ projectId: 'project1', baseUrl: 'baseUrl' }),
  useDescope: () => ({ httpClient: { hooks: { afterRequest: jest.fn() } } }),
  useUser: () => ({}),
  useSession: () => ({}),
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
globalThis.Response = <any>class {};

describe('InboundApplications.vue', () => {
  it('renders a widget with the correct props', () => {
    const wrapper = mount(InboundApplications, {
      props: { widgetId: 'widget1', theme: 'test-theme', debug: true },
    });

    const descopeWc = wrapper.find('descope-inbound-applications-widget');
    expect(descopeWc.attributes('project-id')).toBe('project1');
    expect(descopeWc.attributes('base-url')).toBe('baseUrl');
    expect(descopeWc.attributes('theme')).toBe('test-theme');
    expect(descopeWc.attributes('widget-id')).toBe('widget1');
    expect(descopeWc.attributes('debug')).toBe('true');
  });

  it('emits ready and revoke events from the web component', () => {
    const wrapper = mount(InboundApplications, {
      props: { widgetId: 'widget1' },
    });
    const descopeWc = wrapper.find('descope-inbound-applications-widget');

    descopeWc.element.dispatchEvent(new CustomEvent('ready'));
    descopeWc.element.dispatchEvent(
      new CustomEvent('revoke', { detail: { appId: 'app-1' } }),
    );

    expect(wrapper.emitted('ready')).toHaveLength(1);
    expect(wrapper.emitted('revoke')[0][0]).toMatchObject({
      detail: { appId: 'app-1' },
    });
  });
});
