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

const revokeAndRefetch = async (
  appId: string,
  searchResults: Record<string, unknown>[][],
) => {
  const addSuccessNotification = jest.fn();

  class FakeWidget {
    state = { consentsList: { data: [] } };

    actions = {
      searchConsents: jest.fn(async () => {
        this.state = { consentsList: { data: searchResults.shift() } };
      }),
      addSuccessNotification,
    };

    createFlowRunner = jest.fn(() => ({ open: jest.fn() }));

    subscribe = jest.fn();
  }

  const InboundAppsWidget = initInboundAppsMixin(FakeWidget as any);
  const widget: any = new InboundAppsWidget();

  revokeClickHandlers.length = 0;
  await widget.onWidgetRootReady();
  revokeClickHandlers.forEach((handler) => handler({ id: appId }));
  const [[{ onSuccess }]] = widget.createFlowRunner.mock.calls;
  await onSuccess();

  return addSuccessNotification;
};

describe('inbound apps revoke notification', () => {
  it('renders an attacker controlled app name as text', async () => {
    const consent = { appId: 'dcr-evil', appName: maliciousAppName };
    const addSuccessNotification = await revokeAndRefetch(consent.appId, [
      [consent],
      [],
    ]);

    const [[message]] = addSuccessNotification.mock.calls;
    const notification = document.createElement('div');
    notification.append(createTemplate(message).content);
    expect(notification.querySelector('img')).toBeNull();
    expect(notification).toHaveTextContent(maliciousAppName);
  });

  it('notifies when the refetch returns the revoked app as blocked', async () => {
    const consent = { appId: 'id-jag-app', appName: 'Agent App' };
    const addSuccessNotification = await revokeAndRefetch(consent.appId, [
      [consent],
      [{ ...consent, blocked: true }],
    ]);

    expect(addSuccessNotification).toHaveBeenCalledWith(
      'Access for Agent App was revoked',
    );
  });
});
