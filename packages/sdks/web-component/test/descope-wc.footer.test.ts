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
import { getFooterComponentNames } from '../src/lib/helpers/footer';

// the one footer component today, turned on by config.claimBanner
const NOTICE = 'descope-claim-banner';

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
      expect.stringMatching(
        /#root > #footer\[hidden\],\s*#root > #footer:empty/,
      ),
    );
  });

  it('does not match a customer element with id="footer" inside the content', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span><div id="footer">mine</div>';

    renderWc();

    await waitFor(() => screen.getByShadowText('mine'), {
      timeout: WAIT_TIMEOUT,
    });

    const sr = getWc().shadowRoot;
    const customer = sr.querySelector('#content-root #footer');
    const sdkFooter = sr.querySelector('#root > #footer');
    expect(customer).toBeInTheDocument();
    expect(sdkFooter).toBeInTheDocument();
    expect(sdkFooter).not.toBe(customer);
    expect(customer.matches('#root > #footer')).toBe(false);
    expect(sdkFooter.matches('#root > #footer')).toBe(true);
    expect(customer).not.toHaveAttribute('hidden');
    expect(getComputedStyle(customer).display).not.toBe('none');

    const css = global.CSSStyleSheet.prototype.replaceSync.mock.calls
      .map(([c]) => c)
      .find((c) => c.includes('#root > #footer'));
    expect(css).toMatch(/#root > #footer\s*\{/);
    expect(css).toMatch(/#root > #footer\[hidden\]/);
    expect(css).toMatch(/#root > #footer:empty/);
    // no bare #footer selector: every one follows the `#root > ` combinator
    expect(css).not.toMatch(/(?<!> )#footer/);
  });

  it('renders the claim banner and shows the footer when config.claimBanner is true', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';
    const loader = jest.fn();
    globalThis.DescopeUI = { [NOTICE]: loader };
    fixtures.configContent = { ...fixtures.configContent, claimBanner: true };

    renderWc();

    await waitFor(() => expect(getFooter().childElementCount).toBe(1), {
      timeout: WAIT_TIMEOUT,
    });

    const footer = getFooter();
    expect(footer).not.toHaveAttribute('hidden');
    expect(loader).toHaveBeenCalled();
    const notice = footer.firstElementChild;
    expect(notice.localName).toBe(NOTICE);
    // the SDK decides what to render: no attributes from config
    expect(notice.attributes.length).toBe(0);
  });

  it.each([
    ['false', false],
    ['the string "true"', 'true'],
    ['1', 1],
    ['an object', { enabled: true }],
  ])(
    'renders nothing when config.claimBanner is %s',
    async (_, claimBanner) => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      fixtures.pageContent = '<span>It works!</span>';
      const loader = jest.fn();
      globalThis.DescopeUI = { [NOTICE]: loader };
      fixtures.configContent = { ...fixtures.configContent, claimBanner };

      renderWc();

      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });

      expect(getFooter()).toHaveAttribute('hidden');
      expect(getFooter().childElementCount).toBe(0);
      expect(loader).not.toHaveBeenCalled();
    },
  );

  it('never renders a component listed in config, only the claim banner', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>It works!</span>';
    globalThis.DescopeUI = { [NOTICE]: jest.fn(), 'descope-link': jest.fn() };
    fixtures.configContent = {
      ...fixtures.configContent,
      claimBanner: true,
      // the old generic shape: ignored
      footer: {
        components: [
          { name: 'descope-wc', attributes: { 'project-id': 'P1' } },
          { name: 'descope-link', attributes: { href: 'https://x.example' } },
          { name: NOTICE, attributes: { text: 'from config' } },
        ],
      },
    };

    renderWc();

    await waitFor(() => expect(getFooter().childElementCount).toBe(1), {
      timeout: WAIT_TIMEOUT,
    });

    const notice = getFooter().firstElementChild;
    expect(notice.localName).toBe(NOTICE);
    expect(notice).not.toHaveAttribute('text');
    expect(getFooter().querySelector('descope-wc, descope-link')).toBeNull();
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
    const withBanner = (claimBanner) => ({
      ...fixtures.configContent,
      claimBanner,
    });
    fixtures.configContent = withBanner(true);

    renderWc();

    await waitFor(() => expect(loader).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });

    // the first render is still loading when a reset renders the new config
    // (the project was claimed meanwhile)
    fixtures.configContent = withBanner(false);
    const fetchCalls = globalThis.fetch.mock.calls.length;
    await getWc().reset();
    await waitFor(
      () =>
        expect(globalThis.fetch.mock.calls.length).toBeGreaterThan(fetchCalls),
      { timeout: WAIT_TIMEOUT },
    );
    for (let i = 0; i < 20; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.resolve();
    }

    finishFirstLoad();
    for (let i = 0; i < 20; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.resolve();
    }

    // the stale first render did not add the banner back
    expect(getFooter().childElementCount).toBe(0);
    expect(getFooter()).toHaveAttribute('hidden');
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
      claimBanner: true,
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
      claimBanner: true,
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
      claimBanner: true,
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
    const { claimBanner, ...configWithoutFooter } = {
      ...fixtures.configContent,
      claimBanner: true,
    };
    fixtures.configContent = { ...configWithoutFooter, claimBanner };

    renderWc();

    await waitFor(() => expect(getFooter().childElementCount).toBe(1), {
      timeout: WAIT_TIMEOUT,
    });

    // the project was claimed: the republished config has no claimBanner
    fixtures.configContent = configWithoutFooter;
    await getWc().reset();

    await waitFor(() => expect(getFooter().childElementCount).toBe(0), {
      timeout: WAIT_TIMEOUT,
    });
    expect(getFooter()).toHaveAttribute('hidden');

    // and back, so the render follows the config both ways
    fixtures.configContent = { ...configWithoutFooter, claimBanner };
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
      claimBanner: true,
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

  it('does not submit a field rendered in the footer', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));
    globalThis.DescopeUI = {};
    fixtures.pageContent =
      '<descope-button id="buttonId">Click</descope-button><input name="email" value="a@b.c"></input><span>It works!</span>';

    renderWc();

    await waitFor(() => screen.getByShadowText('It works!'), {
      timeout: WAIT_TIMEOUT,
    });

    // a future footer component with a named field
    const footerField = document.createElement('input');
    footerField.setAttribute('name', 'footerField');
    footerField.value = 'from footer';
    const footer = getFooter();
    footer.appendChild(footerField);
    footer.hidden = false;

    getWc().shadowRoot.querySelector('#buttonId').click();

    await waitFor(() => expect(nextMock).toHaveBeenCalled(), {
      timeout: WAIT_TIMEOUT,
    });
    const formData = nextMock.mock.calls[0][5];
    expect(formData).toHaveProperty('email', 'a@b.c');
    expect(formData).not.toHaveProperty('footerField');
  });
});

describe('getFooterComponentNames', () => {
  it('returns the claim banner only for a literal true', () => {
    expect(getFooterComponentNames({ claimBanner: true })).toEqual([NOTICE]);
  });

  it('returns nothing for a missing config or any other value', () => {
    expect(getFooterComponentNames(undefined)).toEqual([]);
    expect(getFooterComponentNames({})).toEqual([]);
    [false, 'true', 1, null, {}, [NOTICE]].forEach((claimBanner) =>
      expect(getFooterComponentNames({ claimBanner })).toEqual([]),
    );
  });

  it('ignores any component list in the config', () => {
    expect(
      getFooterComponentNames({
        footer: { components: [{ name: NOTICE }, { name: 'descope-wc' }] },
      }),
    ).toEqual([]);
  });
});
