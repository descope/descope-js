import { shallowMount, mount } from '@vue/test-utils';
import OutboundApplications from '../src/OutboundApplications.vue';

jest.mock('../src/hooks', () => ({
  useOptions: () => ({ projectId: 'project1', baseUrl: 'baseUrl' }),
  useDescope: () => ({ httpClient: { hooks: { afterRequest: jest.fn() } } }),
  useUser: () => ({}),
  useSession: () => ({}),
}));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
globalThis.Response = <any>class {};

describe('OutboundApplications.vue', () => {
  it('renders the widget', () => {
    const wrapper = shallowMount(OutboundApplications, {
      props: { widgetId: 'widget1' },
    });
    expect(wrapper.find('descope-outbound-applications-widget').exists()).toBe(
      true,
    );
  });

  it('renders a widget with the correct props', () => {
    const wrapper = mount(OutboundApplications, {
      props: {
        widgetId: 'widget1',
        theme: 'test-theme',
        locale: 'test-locale',
        debug: true,
      },
    });

    const descopeWc = wrapper.find('descope-outbound-applications-widget');
    expect(descopeWc.exists()).toBe(true);
    expect(descopeWc.attributes('project-id')).toBe('project1');
    expect(descopeWc.attributes('base-url')).toBe('baseUrl');
    expect(descopeWc.attributes('theme')).toBe('test-theme');
    expect(descopeWc.attributes('widget-id')).toBe('widget1');
    expect(descopeWc.attributes('debug')).toBe('true');
  });

  it('passes the tenant when provided', () => {
    const wrapper = mount(OutboundApplications, {
      props: { widgetId: 'widget1', tenant: 'tenant1' },
    });

    expect(
      wrapper.find('descope-outbound-applications-widget').attributes('tenant'),
    ).toBe('tenant1');
  });

  it('omits the tenant attribute when not provided', () => {
    const wrapper = mount(OutboundApplications, {
      props: { widgetId: 'widget1' },
    });

    expect(
      wrapper.find('descope-outbound-applications-widget').attributes('tenant'),
    ).toBeUndefined();
  });

  it('emits ready event when web component dispatches ready', () => {
    const wrapper = mount(OutboundApplications, {
      props: { widgetId: 'widget1' },
    });

    const descopeWc = wrapper.find('descope-outbound-applications-widget');
    expect(descopeWc.exists()).toBe(true);

    // Dispatch ready event on the web component
    descopeWc.element.dispatchEvent(new CustomEvent('ready'));

    // Check that the component emits the ready event
    expect(wrapper.emitted('ready')).toBeTruthy();
    expect(wrapper.emitted('ready')).toHaveLength(1);
  });
});
