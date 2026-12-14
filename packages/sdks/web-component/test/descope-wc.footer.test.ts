/* eslint-disable import/order */
// @ts-nocheck

import {
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  nextMock,
  fixtures,
  generateSdkResponse,
  WAIT_TIMEOUT,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { waitFor, fireEvent } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';

import '../src/lib/descope-wc';
import { getFooterComponents } from '../src/lib/helpers/footer';

// the one footer component the descope-wc allowlist has today
const NOTICE = 'descope-claim-banner';
// a script URL the footer must never pass through (test input only)
// eslint-disable-next-line no-script-url
const SCRIPT_URL = 'javascript:alert(1)';

const getWc = () => document.getElementsByTagName('descope-wc')[0];
const getFooter = () => getWc().shadowRoot.querySelector('#footer');

const renderWc = () => {
  document.body.innerHTML = `<descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;
};

describe('web-component footer', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  it('creates an empty, hidden footer right after the content and slot when config has no footer', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';
    const loader = jest.fn();
    globalThis.DescopeUI = { [NOTICE]: loader };

    renderWc();

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });

    const footer = getFooter();
    expect(footer).toBeInTheDocument();
    expect(footer).toHaveAttribute('hidden');
    expect(footer.childElementCount).toBe(0);
    expect(footer.childNodes.length).toBe(0);
    expect(footer.previousElementSibling.tagName).toBe('SLOT');
    expect(footer.previousElementSibling.previousElementSibling.id).toBe(
      'content-root',
    );
    // projects without footer config never touch the footer components
    expect(loader).not.toHaveBeenCalled();
    // the footer injects its own style: an empty footer takes no space even when shown
    expect(global.CSSStyleSheet.prototype.replaceSync).toHaveBeenCalledWith(
      expect.stringMatching(/#footer\[hidden\],\s*#footer:empty/),
    );
  });

  it('renders the configured footer components and shows the footer', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';
    const loader = jest.fn();
    globalThis.DescopeUI = { [NOTICE]: loader };
    fixtures.configContent = {
      ...fixtures.configContent,
      footer: {
        components: [
          {
            name: NOTICE,
            attributes: { text: 'Anonymous project' },
          },
        ],
      },
    };

    renderWc();

    await waitFor(() => expect(getFooter().childElementCount).toBe(1), {
      timeout: WAIT_TIMEOUT,
    });

    const footer = getFooter();
    expect(footer).not.toHaveAttribute('hidden');
    expect(loader).toHaveBeenCalled();
    const notice = footer.firstElementChild;
    expect(notice.localName).toBe(NOTICE);
    expect(notice).toHaveAttribute('text', 'Anonymous project');
  });

  it('skips components the loaded Component UI does not have, without an error log', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';
    globalThis.DescopeUI = { [NOTICE]: jest.fn() };
    fixtures.configContent = {
      ...fixtures.configContent,
      footer: {
        components: [
          { name: 'descope-future-notice' },
          { name: 'descope-wc' },
          { name: NOTICE },
        ],
      },
    };
    const errorSpy = jest.spyOn(console, 'error');

    renderWc();

    // the render finished once the supported component is in
    await waitFor(() => expect(getFooter().childElementCount).toBe(1), {
      timeout: WAIT_TIMEOUT,
    });

    expect(getFooter().firstElementChild.localName).toBe(NOTICE);
    expect(getFooter().querySelector('descope-wc')).toBeNull();
    expect(errorSpy).not.toHaveBeenCalledWith(
      '[Descope]',
      expect.stringContaining('descope-future-notice'),
      expect.anything(),
    );
  });

  // must run before a test that defines NOTICE on the page: the loader is
  // only called while the element is not defined yet
  it('ignores a footer render that a newer render replaced', async () => {
    startMock.mockReturnValue(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';
    let finishFirstLoad;
    const loader = jest
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishFirstLoad = resolve;
          }),
      )
      .mockResolvedValue(undefined);
    globalThis.DescopeUI = { [NOTICE]: loader };
    const withText = (text) => ({
      ...fixtures.configContent,
      footer: { components: [{ name: NOTICE, attributes: { text } }] },
    });
    fixtures.configContent = withText('first');

    renderWc();

    await waitFor(() => expect(loader).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });

    // the first render is still loading when a reset renders the new config
    fixtures.configContent = withText('second');
    await getWc().reset();

    await waitFor(
      () =>
        expect(getFooter().firstElementChild).toHaveAttribute('text', 'second'),
      { timeout: WAIT_TIMEOUT },
    );

    finishFirstLoad();
    for (let i = 0; i < 20; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.resolve();
    }

    expect(getFooter().childElementCount).toBe(1);
    expect(getFooter().firstElementChild).toHaveAttribute('text', 'second');
  });

  it('keeps the footer hidden and the flow running when reading the Component UI fails', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';
    globalThis.DescopeUI = {
      get [NOTICE]() {
        throw new Error('broken Component UI');
      },
    };
    fixtures.configContent = {
      ...fixtures.configContent,
      footer: { components: [{ name: NOTICE }] },
    };
    const errorSpy = jest.spyOn(console, 'error');

    renderWc();

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });

    expect(getFooter()).toHaveAttribute('hidden');
    expect(getFooter().childElementCount).toBe(0);
    expect(errorSpy).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining('broken Component UI'),
      expect.anything(),
    );
  });

  it('keeps the footer hidden when no configured component is available', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';
    globalThis.DescopeUI = {};
    // defined on the page by someone else, but not by the loaded Component UI
    if (!customElements.get(NOTICE)) {
      customElements.define(NOTICE, class extends HTMLElement {});
    }
    fixtures.configContent = {
      ...fixtures.configContent,
      footer: {
        components: [{ name: 'descope-future-notice' }, { name: NOTICE }],
      },
    };

    renderWc();

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });

    expect(getFooter()).toHaveAttribute('hidden');
    expect(getFooter().childElementCount).toBe(0);
  });

  it('keeps the footer across screen changes', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));
    globalThis.DescopeUI = { [NOTICE]: jest.fn() };
    fixtures.configContent = {
      ...fixtures.configContent,
      footer: { components: [{ name: NOTICE }] },
    };
    fixtures.pageContent =
      '<span>First Page</span><descope-button>click</descope-button>';

    renderWc();

    await waitFor(() => screen.getByShadowText('First Page'), {
      timeout: WAIT_TIMEOUT,
    });
    await waitFor(() => expect(getFooter().childElementCount).toBe(1), {
      timeout: WAIT_TIMEOUT,
    });
    const notice = getFooter().firstElementChild;

    fixtures.pageContent = '<span>Second Page</span>';
    fireEvent.click(screen.getByShadowText('click'));

    await waitFor(() => screen.getByShadowText('Second Page'), {
      timeout: WAIT_TIMEOUT,
    });
    expect(getFooter().firstElementChild).toBe(notice);
    expect(getFooter()).not.toHaveAttribute('hidden');
  });

  it('re-renders the footer from the refetched config after a reset (e.g. flow restart)', async () => {
    startMock.mockReturnValue(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';
    globalThis.DescopeUI = { [NOTICE]: jest.fn() };
    const { footer, ...configWithoutFooter } = {
      ...fixtures.configContent,
      footer: { components: [{ name: NOTICE }] },
    };
    fixtures.configContent = { ...configWithoutFooter, footer };

    renderWc();

    await waitFor(() => expect(getFooter().childElementCount).toBe(1), {
      timeout: WAIT_TIMEOUT,
    });

    // the project was claimed: the republished config has no footer block
    fixtures.configContent = configWithoutFooter;
    await getWc().reset();

    await waitFor(() => expect(getFooter().childElementCount).toBe(0), {
      timeout: WAIT_TIMEOUT,
    });
    expect(getFooter()).toHaveAttribute('hidden');

    // and back, so the render follows the config both ways
    fixtures.configContent = { ...configWithoutFooter, footer };
    await getWc().reset();

    await waitFor(() => expect(getFooter().childElementCount).toBe(1), {
      timeout: WAIT_TIMEOUT,
    });
    expect(getFooter()).not.toHaveAttribute('hidden');
  });

  it('does not submit the screen on Enter pressed inside the footer', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));
    globalThis.DescopeUI = { [NOTICE]: jest.fn() };
    fixtures.configContent = {
      ...fixtures.configContent,
      footer: { components: [{ name: NOTICE }] },
    };
    fixtures.pageContent =
      '<descope-button id="buttonId">Click</descope-button><span>It works!</span>';

    renderWc();

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });
    await waitFor(() => expect(getFooter().childElementCount).toBe(1), {
      timeout: WAIT_TIMEOUT,
    });

    const notPrevented = fireEvent.keyDown(getFooter().firstElementChild, {
      key: 'Enter',
      code: 13,
      charCode: 13,
    });
    jest.runAllTimers();
    await Promise.resolve();

    // the Enter handler never saw the event (it prevents the default when it does)
    expect(notPrevented).toBe(true);
    expect(nextMock).not.toHaveBeenCalled();
  });
});

describe('web-component footer and Enter auto-submit', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  it('counts only the screen buttons, never a button rendered in the footer', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));
    globalThis.DescopeUI = {};
    fixtures.pageContent =
      '<descope-button id="buttonId">Click</descope-button><input id="email"></input><span>It works!</span>';

    renderWc();

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });

    // a future footer component that renders a button in the light DOM
    const footer = getFooter();
    footer.appendChild(document.createElement('descope-button'));
    footer.hidden = false;

    fireEvent.keyDown(getWc().shadowRoot.querySelector('#email'), {
      key: 'Enter',
      code: 13,
      charCode: 13,
    });

    // the single screen button is still auto-submitted
    await waitFor(() => expect(nextMock).toHaveBeenCalled(), {
      timeout: WAIT_TIMEOUT,
    });
  });

  it('does not validate a field rendered in the footer on submit', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));
    globalThis.DescopeUI = {};
    fixtures.pageContent =
      '<descope-button id="buttonId">Click</descope-button><span>It works!</span>';

    renderWc();

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });

    // a future footer component with an invalid named field
    const footerField = document.createElement('input');
    footerField.setAttribute('name', 'footerField');
    footerField.checkValidity = jest.fn().mockReturnValue(false);
    footerField.reportValidity = jest.fn();
    const footer = getFooter();
    footer.appendChild(footerField);
    footer.hidden = false;

    getWc().shadowRoot.querySelector('#buttonId').click();

    await waitFor(() => expect(nextMock).toHaveBeenCalled(), {
      timeout: WAIT_TIMEOUT,
    });
    expect(footerField.checkValidity).not.toHaveBeenCalled();
    expect(footerField.reportValidity).not.toHaveBeenCalled();
  });
});

describe('getFooterComponents', () => {
  it('returns an empty list for a missing or malformed config', () => {
    expect(getFooterComponents(undefined)).toEqual([]);
    expect(getFooterComponents(null)).toEqual([]);
    expect(getFooterComponents({})).toEqual([]);
    expect(getFooterComponents('descope-notice')).toEqual([]);
  });

  it('keeps only Component UI element names', () => {
    expect(
      getFooterComponents([
        { name: 'descope-claim-banner' },
        { name: 'script' },
        { name: 'img' },
        { name: 'descope-<img>' },
        { name: 'Descope-Notice' },
        { name: 'my-element' },
        { name: 123 },
        {},
        null,
      ]).map(({ name }) => name),
    ).toEqual(['descope-claim-banner']);
  });

  it('refuses descope-wc and every component outside the allowlist', () => {
    expect(
      getFooterComponents([
        { name: 'descope-wc', attributes: { 'project-id': 'P1' } },
        { name: 'descope-link', attributes: { href: 'https://x.example' } },
        { name: 'descope-button' },
        { name: 'descope-image', attributes: { src: 'https://x.example' } },
        { name: 'constructor' },
        { name: '__proto__' },
        { name: 'descope-claim-banner' },
      ]).map(({ name }) => name),
    ).toEqual(['descope-claim-banner']);
  });

  it('keeps only the allowlisted attributes of a component', () => {
    expect(
      getFooterComponents([
        {
          name: 'descope-claim-banner',
          attributes: {
            text: 'Anonymous project',
            href: SCRIPT_URL,
            src: 'https://x.example/a.js',
            'docs-url': SCRIPT_URL,
            'claim-url': 'https://app.example/claim',
            onclick: 'alert(1)',
          },
        },
      ]),
    ).toEqual([
      {
        name: 'descope-claim-banner',
        attributes: { text: 'Anonymous project' },
      },
    ]);
  });

  it('drops event handler, style and identity attributes and non scalar values', () => {
    const banner = (attributes) =>
      getFooterComponents([{ name: 'descope-claim-banner', attributes }])[0]
        .attributes;
    expect(
      banner({
        'docs-url': 'https://docs.example.com',
        onclick: 'alert(1)',
        onmouseover: 'alert(1)',
        style: 'display:none',
        class: 'x',
        id: 'x',
        slot: 'x',
        part: 'x',
        'Bad Attr': 'x',
      }),
    ).toEqual({});
    expect(banner({ text: { a: 1 } })).toEqual({});
    expect(banner({ text: 2 })).toEqual({ text: '2' });
    expect(banner(Object.create({ text: 'inherited' }))).toEqual({});
  });
});
