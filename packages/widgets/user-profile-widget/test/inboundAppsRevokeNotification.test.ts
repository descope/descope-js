import '@testing-library/jest-dom';
import { createTemplate } from '@descope/sdk-helpers';
import { initInboundAppsMixin } from '../src/lib/widget/mixins/initMixin/initComponentsMixins/initInboundAppsMixin';

jest.mock('@descope/sdk-mixins', () => ({
  loggerMixin: (superclass: any) => superclass,
}));
jest.mock('../src/lib/widget/mixins/stateManagementMixin', () => ({
  stateManagementMixin: (superclass: any) => superclass,
}));
jest.mock('../src/lib/widget/mixins/flowRunnerMixin', () => ({
  flowRunnerMixin: (superclass: any) => superclass,
}));
jest.mock(
  '../src/lib/widget/mixins/initMixin/initComponentsMixins/initWidgetRootMixin',
  () => ({ initWidgetRootMixin: (superclass: any) => superclass }),
);

const revokeClickHandlers: ((detail: { id: string }) => void)[] = [];

jest.mock('@descope/sdk-component-drivers', () => ({
  InboundAppsListDriver: jest.fn().mockImplementation(() => ({
    isExists: true,
    revokeFlowId: 'revoke-flow',
    setReadonly: jest.fn(),
    onRevokeClick: (handler) => revokeClickHandlers.push(handler),
  })),
}));

const maliciousAppName = '<img src=x onerror=alert(1)>';

describe('inbound apps revoke notification', () => {
  it('renders an attacker controlled app name as text', async () => {
    const consent = { appId: 'dcr-evil', appName: maliciousAppName };
    const searchResults = [[consent], []];
    const state = { consentsList: { data: [] } };
    const addSuccessNotification = jest.fn();

    class FakeWidget {
      state = state;

      actions = {
        searchConsents: jest.fn(async () => {
          state.consentsList = { data: searchResults.shift() };
        }),
        addSuccessNotification,
      };

      createFlowRunner = jest.fn(() => ({ open: jest.fn() }));

      subscribe = jest.fn();
    }

    const InboundAppsWidget = initInboundAppsMixin(FakeWidget as any);
    const widget: any = new InboundAppsWidget();

    await widget.onWidgetRootReady();
    revokeClickHandlers.forEach((handler) => handler({ id: consent.appId }));
    const [[{ onSuccess }]] = widget.createFlowRunner.mock.calls;
    await onSuccess();

    const [[message]] = addSuccessNotification.mock.calls;
    const notification = document.createElement('div');
    notification.append(createTemplate(message).content);
    expect(notification.querySelector('img')).toBeNull();
    expect(notification).toHaveTextContent(maliciousAppName);
  });
});
