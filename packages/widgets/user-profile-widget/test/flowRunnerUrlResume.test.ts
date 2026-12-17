import '@testing-library/jest-dom';
import { flowRunnerMixin } from '../src/lib/widget/mixins/flowRunnerMixin';
import { getUrlResumedFlowId } from '../src/lib/widget/mixins/helpers';

// jsdom 20 ships CSSStyleSheet without replaceSync, and injectStyleMixin calls
// it while the element is being constructed. Nothing here is about styling.
(CSSStyleSheet.prototype as any).replaceSync ??= () => {};

const Base = flowRunnerMixin(
  HTMLElement,
) as unknown as CustomElementConstructor;
customElements.define('flow-runner-url-resume-probe', class extends Base {});

const EDIT_EMAIL_FLOW = 'user-profile-set-email';
const DELETE_EMAIL_FLOW = 'user-profile-delete-email';

const setUrl = (search: string) =>
  window.history.replaceState({}, '', `/user-profile${search}`);

// Everything stubbed here comes from a mixin that only wires itself up during a
// full widget init, which this test deliberately does not run.
const createEle = async () => {
  const ele: any = document.createElement('flow-runner-url-resume-probe');
  const root = document.createElement('div');
  Object.defineProperty(ele, 'rootElement', { get: () => root });
  Object.defineProperty(ele, 'getWidgetConfig', { value: async () => ({}) });
  Object.defineProperty(ele, 'getHostedPageBaseUrl', {
    value: async () => '',
  });
  Object.defineProperty(ele, 'loadDescopeUiComponents', { value: () => {} });
  Object.defineProperty(ele, 'syncFlowTheme', { value: () => {} });
  Object.defineProperty(ele, 'createFlowTemplate', {
    value: ({ flowId }: { flowId: string }) => {
      const template = document.createElement('template');
      template.innerHTML = `<descope-wc flow-id="${flowId}"></descope-wc>`;
      return template;
    },
  });
  document.body.append(ele, root);
  await ele.onWidgetRootReady();
  return { ele, root };
};

const modalOf = (root: HTMLElement, dataId: string) =>
  root.querySelector(`[data-id="${dataId}"]`) as HTMLElement;

const flowOf = (root: HTMLElement, dataId: string) =>
  modalOf(root, dataId).querySelector('descope-wc');

describe('getUrlResumedFlowId', () => {
  afterEach(() => setUrl(''));

  it('reads the flow id from the execution in the url', () => {
    setUrl(
      `?descope-login-flow=${encodeURIComponent(
        `${EDIT_EMAIL_FLOW}|#|E2abc_2.end`,
      )}&t=token`,
    );
    expect(getUrlResumedFlowId()).toBe(EDIT_EMAIL_FLOW);
  });

  it('is undefined without an execution or a flow id in it', () => {
    setUrl('');
    expect(getUrlResumedFlowId()).toBeUndefined();
    setUrl('?descope-login-flow=E2abc_2.end');
    expect(getUrlResumedFlowId()).toBeUndefined();
    setUrl(`?descope-login-flow=${encodeURIComponent('|#|E2abc_2.end')}`);
    expect(getUrlResumedFlowId()).toBeUndefined();
  });
});

// A magic link that verifies a new email lands back on the widget with the
// execution in the url. The preloaded edit flow reads it from the url as it
// loads and clears it, so rebuilding that flow when the user's data arrives
// would lose it, and the email would never be verified.
describe('a preloaded flow resumed from the url', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    setUrl(
      `?descope-login-flow=${encodeURIComponent(
        `${EDIT_EMAIL_FLOW}|#|E2abc_2.end`,
      )}&t=token`,
    );
  });

  afterEach(() => setUrl(''));

  it('opens its modal and is not rebuilt until the modal closes', async () => {
    const { ele, root } = await createEle();

    const editRunner = ele.createFlowRunner({
      dataId: 'edit-email',
      flowId: EDIT_EMAIL_FLOW,
    });
    const resumingFlow = flowOf(root, 'edit-email');

    // what the widget does when the user's data loads
    editRunner.refresh();
    await Promise.resolve();

    expect(flowOf(root, 'edit-email')).toBe(resumingFlow);
    expect(modalOf(root, 'edit-email')).toHaveAttribute('opened', 'true');

    editRunner.refresh();
    expect(flowOf(root, 'edit-email')).toBe(resumingFlow);

    editRunner.close();
    // the modal rebuilds its flow on close, and refreshes rebuild it again
    await Promise.resolve();
    const afterClose = flowOf(root, 'edit-email');
    expect(afterClose).not.toBe(resumingFlow);
    editRunner.refresh();
    expect(flowOf(root, 'edit-email')).not.toBe(afterClose);
  });

  it('leaves the other preloaded flows closed and refreshable', async () => {
    const { ele, root } = await createEle();

    const deleteRunner = ele.createFlowRunner({
      dataId: 'delete-email',
      flowId: DELETE_EMAIL_FLOW,
    });
    const preloaded = flowOf(root, 'delete-email');

    deleteRunner.refresh();
    await Promise.resolve();

    expect(modalOf(root, 'delete-email')).not.toHaveAttribute('opened');
    expect(flowOf(root, 'delete-email')).not.toBe(preloaded);
  });
});
