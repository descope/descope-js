import { flowRunnerMixin } from '../src/lib/widget/mixins/flowRunnerMixin';

// jsdom 20 ships CSSStyleSheet without replaceSync, and injectStyleMixin calls
// it while the element is being constructed. Nothing here is about styling.
(CSSStyleSheet.prototype as any).replaceSync ??= () => {};

const Base = flowRunnerMixin(
  HTMLElement,
) as unknown as CustomElementConstructor;
customElements.define('flow-runner-url-resume-probe', class extends Base {});

const EDIT_EMAIL_FLOW = 'user-profile-set-email';

// Everything stubbed here comes from a mixin that only wires itself up during a
// full widget init, which this test deliberately does not run.
const createRunner = async (flowId: string) => {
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
    value: () => {
      const template = document.createElement('template');
      template.innerHTML = `<descope-wc flow-id="${flowId}"></descope-wc>`;
      return template;
    },
  });
  document.body.append(ele, root);
  await ele.onWidgetRootReady();
  const runner = ele.createFlowRunner({ dataId: 'edit-email', flowId });
  const flowEle = () => root.querySelector('descope-wc');
  return { runner, flowEle };
};

// A magic link that verifies a new email lands back on the widget with the
// execution in the url. The preloaded edit flow reads it from the url and
// clears it, so rebuilding that flow when the user's data loads would lose it.
describe('a preloaded flow resumed from the url', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    const runIds = encodeURIComponent(`${EDIT_EMAIL_FLOW}|#|E2abc_2.end`);
    window.history.replaceState({}, '', `/?descope-login-flow=${runIds}&t=t`);
  });

  afterEach(() => window.history.replaceState({}, '', '/'));

  it('is not rebuilt until it succeeds', async () => {
    const { runner, flowEle } = await createRunner(EDIT_EMAIL_FLOW);
    const resuming = flowEle();

    runner.refresh();
    expect(flowEle()).toBe(resuming);

    resuming.dispatchEvent(new CustomEvent('success'));
    runner.refresh();
    expect(flowEle()).not.toBe(resuming);
  });

  it('does not hold a flow the url does not resume', async () => {
    const { runner, flowEle } = await createRunner('user-profile-delete-email');
    const preloaded = flowEle();

    runner.refresh();
    expect(flowEle()).not.toBe(preloaded);
  });
});
