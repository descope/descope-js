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

describe('web-component loading state', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  it('should set loading attribute on submitter and disable other enabled elements', async () => {
    startMock.mockReturnValue(generateSdkResponse());

    fixtures.pageContent = `
      <span>Test Page</span>
      <descope-button id="submit">Submit</descope-button>
      <descope-button id="another">Another Button</descope-button>
      <input id="input" placeholder="Input"/>
      `;
    document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('Test Page'), {
      timeout: WAIT_TIMEOUT,
    });

    fireEvent.click(screen.getByShadowText('Submit'));

    await waitFor(
      () => {
        expect(screen.getByShadowText('Submit')).toHaveAttribute(
          'loading',
          'true',
        );
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(screen.getByShadowText('Another Button')).toHaveAttribute(
          'disabled',
          'true',
        );
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(screen.getByShadowPlaceholderText('Input')).toHaveAttribute(
          'disabled',
          'true',
        );
      },
      { timeout: WAIT_TIMEOUT },
    );
  });

  // leadingDebounce default in helpers.ts. Waiting past it is what makes the
  // repeat submit reach the guard instead of being swallowed by the debounce.
  const DEBOUNCE_WINDOW_MS = 100;
  const pastDebounceWindow = () =>
    new Promise((resolve) => {
      setTimeout(resolve, DEBOUNCE_WINDOW_MS + 50);
    });

  const SINGLE_BUTTON = `
      <span>Test Page</span>
      <descope-button id="submit">Authorize</descope-button>
      `;

  const TWO_BUTTONS = `
      <span>Test Page</span>
      <descope-button id="approve">Authorize</descope-button>
      <descope-button id="deny">Cancel</descope-button>
      `;

  // loggerWrapper reads this.logger at call time, so a spy set after mount is
  // the one the guard uses
  const spyOnDebug = () => {
    const debug = jest.fn();
    (document.querySelector('descope-wc') as any).logger = {
      error: jest.fn(),
      warn: jest.fn(),
      info: jest.fn(),
      debug,
    };
    return debug;
  };

  const getRootEle = () =>
    document
      .getElementsByTagName('descope-wc')[0]
      .shadowRoot.querySelector('#root');

  // every case submits the same way first; only the repeat submit differs
  it.each([
    {
      repeatWith: 'a click',
      pageContent: SINGLE_BUTTON,
      expectedId: 'submit',
      resubmit: () => fireEvent.click(screen.getByShadowText('Authorize')),
    },
    {
      // the impatient second Enter that reproduces on a real consent screen
      repeatWith: 'Enter',
      pageContent: SINGLE_BUTTON,
      expectedId: 'submit',
      resubmit: () =>
        fireEvent.keyDown(getRootEle(), {
          key: 'Enter',
          code: 13,
          charCode: 13,
        }),
    },
    {
      // el.click(), the path the Enter handler and the passcode auto-submit take
      repeatWith: 'a programmatic click',
      pageContent: SINGLE_BUTTON,
      expectedId: 'submit',
      resubmit: () =>
        (screen.getByShadowText('Authorize') as HTMLElement).click(),
    },
    {
      // without a guard this submits Cancel on top of an already-submitted Authorize
      repeatWith: 'a click on a different button',
      pageContent: TWO_BUTTONS,
      expectedId: 'approve',
      resubmit: () => fireEvent.click(screen.getByShadowText('Cancel')),
    },
  ])(
    'should ignore $repeatWith while the first submit is still in flight',
    async ({ pageContent, resubmit, expectedId }) => {
      jest.useRealTimers();

      startMock.mockReturnValue(generateSdkResponse());
      // never settles, so the first submit stays in flight for the whole test
      nextMock.mockReturnValue(new Promise(() => {}));

      fixtures.pageContent = pageContent;
      document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('Test Page'), {
        timeout: WAIT_TIMEOUT,
      });

      const debug = spyOnDebug();

      fireEvent.click(screen.getByShadowText('Authorize'));

      await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });

      await pastDebounceWindow();

      resubmit();

      // pin WHY it was dropped: the in-flight guard, not the leading debounce.
      // this is also the settle signal - no arbitrary sleep needed to prove the
      // second next() never happened
      await waitFor(
        () =>
          expect(debug).toHaveBeenCalledWith(
            'Submit already in flight, ignoring',
            '',
          ),
        { timeout: WAIT_TIMEOUT },
      );

      expect(nextMock).toHaveBeenCalledTimes(1);
      // the call that went through is the first submit, not whatever landed
      // while it was in flight
      expect(nextMock).toHaveBeenCalledWith(
        '0',
        '0',
        expectedId,
        0,
        '1.2.3',
        { origin: 'http://localhost', passkeyDomain: '' },
        false,
      );
    },
  );

  it('should ignore a submit after next() resolves, before the new screen renders', async () => {
    jest.useRealTimers();

    startMock.mockReturnValue(generateSdkResponse());

    let releaseNext: () => void;
    const nextSettled = new Promise<void>((resolve) => {
      releaseNext = resolve;
    });
    nextMock.mockReturnValueOnce(
      nextSettled.then(() => generateSdkResponse({ screenId: 'screen-2' })),
    );

    fixtures.pageContent = SINGLE_BUTTON;
    document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('Test Page'), {
      timeout: WAIT_TIMEOUT,
    });

    const debug = spyOnDebug();
    const button = screen.getByShadowText('Authorize');

    fireEvent.click(button);

    await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });

    // hold the next screen's content, so once next() resolves the flow parks in
    // onStepChange with the old screen still mounted - the gap the attributes
    // exist to cover, and the one a flag cleared on resolve would leave open
    let releasePage: () => void;
    fixtures.pageContent = new Promise<string>((resolve) => {
      releasePage = () => resolve('<span>Second Screen</span>');
    }) as unknown as string;

    releaseNext();
    await nextSettled;
    await pastDebounceWindow();

    // still the old screen, and the response is already in
    expect(screen.queryByShadowText('Second Screen')).toBeNull();
    expect(button).toHaveAttribute('loading', 'true');

    fireEvent.click(button);

    await waitFor(
      () =>
        expect(debug).toHaveBeenCalledWith(
          'Submit already in flight, ignoring',
          '',
        ),
      { timeout: WAIT_TIMEOUT },
    );

    expect(nextMock).toHaveBeenCalledTimes(1);

    // release the render, to prove the gate was really in the path
    releasePage();
    await waitFor(() => screen.getByShadowText('Second Screen'), {
      timeout: WAIT_TIMEOUT,
    });
  });

  it('should ignore rapid repeated clicks within the debounce window', async () => {
    jest.useRealTimers();

    startMock.mockReturnValue(generateSdkResponse());
    nextMock.mockReturnValue(new Promise(() => {}));

    fixtures.pageContent = SINGLE_BUTTON;
    document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('Test Page'), {
      timeout: WAIT_TIMEOUT,
    });

    const button = screen.getByShadowText('Authorize');

    // three clicks in the same tick - the impatient double (or triple) click.
    // covered twice over now: leadingDebounce drops them, and so would the
    // guard, since the attributes are set in the first click's task
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => expect(nextMock).toHaveBeenCalledTimes(1), {
      timeout: WAIT_TIMEOUT,
    });

    // nothing to wait for here - the debounce drops silently, so give the two
    // extra clicks a window in which a second next() could still have landed
    await pastDebounceWindow();

    expect(nextMock).toHaveBeenCalledTimes(1);
  });

  it('should restore loading and disable state on pageshow', async () => {
    jest.useRealTimers();

    startMock.mockReturnValue(generateSdkResponse());

    fixtures.pageContent = `
      <span>Test Page</span>
      <descope-button id="submit">Submit</descope-button>
      <descope-button id="another">Another Button</descope-button>
      <input id="input" placeholder="Input"/>
      `;
    document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('Test Page'), {
      timeout: WAIT_TIMEOUT,
    });

    fireEvent.click(screen.getByShadowText('Submit'));

    await waitFor(
      () => {
        expect(screen.getByShadowText('Submit')).toHaveAttribute(
          'loading',
          'true',
        );
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(screen.getByShadowText('Another Button')).toHaveAttribute(
          'disabled',
          'true',
        );
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(screen.getByShadowPlaceholderText('Input')).toHaveAttribute(
          'disabled',
          'true',
        );
      },
      { timeout: WAIT_TIMEOUT },
    );

    // the pageshow listener is armed from the nextRequestStatus subscriber,
    // which State.update defers by a task, so a single flush is not enough to
    // know it is there. fire inside the retry instead of guessing a delay -
    // the listener is `once`, so the extra events are no-ops
    await waitFor(
      () => {
        fireEvent.pageShow(window, { persisted: true });
        expect(screen.getByShadowText('Submit')).not.toHaveAttribute('loading');
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(screen.getByShadowText('Another Button')).toBeEnabled();
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(screen.getByShadowPlaceholderText('Input')).toBeEnabled();
      },
      { timeout: WAIT_TIMEOUT },
    );
  }, 10000);

  it('should restore states when staying on the same screen', async () => {
    startMock.mockReturnValue(generateSdkResponse());
    nextMock.mockReturnValue(generateSdkResponse());

    fixtures.pageContent = `
      <span>Test Page</span>
      <descope-button id="submit">Submit</descope-button>
      <descope-button id="another">Another Button</descope-button>
      <input id="input" placeholder="Input"/>
      `;
    document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('Test Page'), {
      timeout: WAIT_TIMEOUT,
    });

    fireEvent.click(screen.getByShadowText('Submit'));

    const submitButton = screen.getByShadowText('Submit');
    const anotherButton = screen.getByShadowText('Another Button');
    const inputField = screen.getByShadowPlaceholderText('Input');

    // wait for the loading state to be set
    await waitFor(
      () => {
        expect(submitButton).toHaveAttribute('loading', 'true');
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(anotherButton).toHaveAttribute('disabled', 'true');
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(inputField).toHaveAttribute('disabled', 'true');
      },
      { timeout: WAIT_TIMEOUT },
    );

    // wait for loading state to be removed
    await waitFor(
      () => {
        expect(submitButton).not.toHaveAttribute('loading');
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(anotherButton).toBeEnabled();
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(inputField).toBeEnabled();
      },
      { timeout: WAIT_TIMEOUT },
    );
  });

  // Regression for issue #16353: when the flow completes while the component
  // stays mounted, the submit button must not stay stuck in loading state.
  it('should restore states after the flow completes successfully', async () => {
    startMock.mockReturnValue(generateSdkResponse());
    // last screen submit completes the flow (no new screen rendered)
    nextMock.mockReturnValue(generateSdkResponse({ status: 'completed' }));

    fixtures.pageContent = `
      <span>Test Page</span>
      <descope-button id="submit">Submit</descope-button>
      <descope-button id="another">Another Button</descope-button>
      <input id="input" placeholder="Input"/>
      `;

    const onSuccess = jest.fn();
    document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;
    document.querySelector('descope-wc').addEventListener('success', onSuccess);

    await waitFor(() => screen.getByShadowText('Test Page'), {
      timeout: WAIT_TIMEOUT,
    });

    fireEvent.click(screen.getByShadowText('Submit'));

    // loading is set while the next request is in flight
    await waitFor(
      () => {
        expect(screen.getByShadowText('Submit')).toHaveAttribute(
          'loading',
          'true',
        );
      },
      { timeout: WAIT_TIMEOUT },
    );

    // the flow completes and success fires
    await waitFor(() => expect(onSuccess).toHaveBeenCalled(), {
      timeout: WAIT_TIMEOUT,
    });

    // once the flow completed, the submitter and the other elements should be
    // restored even though no new screen renders and the element stays mounted
    await waitFor(
      () => {
        expect(screen.getByShadowText('Submit')).not.toHaveAttribute('loading');
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(screen.getByShadowText('Another Button')).toBeEnabled();
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(screen.getByShadowPlaceholderText('Input')).toBeEnabled();
      },
      { timeout: WAIT_TIMEOUT },
    );
  });

  it('should NOT restore states when navigating to a different screen', async () => {
    startMock.mockReturnValue(generateSdkResponse());
    nextMock.mockReturnValue(generateSdkResponse({ screenId: '1' }));

    fixtures.pageContent = `
      <span>Test Page</span>
      <descope-button id="submit">Submit</descope-button>
      <descope-button id="another">Another Button</descope-button>
      <input id="input" placeholder="Input"/>
      `;
    document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('Test Page'), {
      timeout: WAIT_TIMEOUT,
    });

    fireEvent.click(screen.getByShadowText('Submit'));

    const submitButton = screen.getByShadowText('Submit');
    const anotherButton = screen.getByShadowText('Another Button');
    const inputField = screen.getByShadowPlaceholderText('Input');

    // wait for the loading state to be set
    await waitFor(
      () => {
        expect(submitButton).toHaveAttribute('loading', 'true');
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(anotherButton).toHaveAttribute('disabled', 'true');
      },
      { timeout: WAIT_TIMEOUT },
    );

    await waitFor(
      () => {
        expect(inputField).toHaveAttribute('disabled', 'true');
      },
      { timeout: WAIT_TIMEOUT },
    );

    // wait for the screen to change - we identify it by waiting for the loading state to be removed
    // this should NOT happen since we're navigating to a different screen
    await waitFor(
      () => {
        // The element should still have loading since the screen changed
        // and the old elements are replaced
        expect(submitButton).toHaveAttribute('loading', 'true');
      },
      { timeout: WAIT_TIMEOUT },
    );
  });
});

describe('web-component loading state on a full-page redirect', () => {
  const IDP_URL = 'https://idp.example/authorize';
  // longer than the leadingDebounce window on submit, and than the deferred visibility sync
  const settle = () => jest.advanceTimersByTimeAsync(400);

  beforeEach(() => {
    setupWebComponentTestEnv();
    (window.location.assign as jest.Mock).mockClear();
  });

  afterEach(() => {
    delete (window as any).descopeBridge;
    jest.restoreAllMocks();
    teardownWebComponentTestEnv();
  });

  const clickSso = async (
    redirectUrl = IDP_URL,
    beforeClick: (wc: Element) => void = () => {},
  ) => {
    startMock.mockReturnValue(generateSdkResponse());
    nextMock.mockReturnValue(
      generateSdkResponse({ action: 'redirect', redirectUrl }),
    );
    fixtures.pageContent = `<span>Test Page</span><descope-button id="sso">SSO</descope-button>`;
    document.body.innerHTML = `<descope-wc flow-id="test-flow" project-id="1"></descope-wc>`;

    await waitFor(() => screen.getByShadowText('Test Page'), {
      timeout: WAIT_TIMEOUT,
    });
    beforeClick(document.querySelector('descope-wc'));
    const button = screen.getByShadowText('SSO');
    fireEvent.click(button);
    await waitFor(() => expect(nextMock).toHaveBeenCalled(), {
      timeout: WAIT_TIMEOUT,
    });
    await settle();
    return button;
  };

  it('should stay locked so a second click does not redirect again', async () => {
    const button = await clickSso();

    fireEvent.click(button);
    await settle();

    expect(button).toHaveAttribute('loading', 'true');
    expect(nextMock).toHaveBeenCalledTimes(1);
    expect(window.location.assign).toHaveBeenCalledTimes(1);
  });

  it.each([`${IDP_URL}#section`, window.location.href])(
    'should stay locked when redirecting to %s, which loads a page',
    async (url) => {
      const button = await clickSso(url);

      expect(button).toHaveAttribute('loading', 'true');
    },
  );

  it('should unlock on browser Back and allow the same redirect again', async () => {
    const button = await clickSso();

    fireEvent.pageShow(window, { persisted: true });
    await waitFor(() => expect(button).not.toHaveAttribute('loading'));
    fireEvent.click(button);

    await waitFor(() =>
      expect(window.location.assign).toHaveBeenCalledTimes(2),
    );
  });

  it('should unlock on browser Back when the page finished loading late', async () => {
    const button = await clickSso();

    fireEvent.pageShow(window, { persisted: false });
    fireEvent.pageShow(window, { persisted: true });

    await waitFor(() => expect(button).not.toHaveAttribute('loading'));
  });

  it('should unlock after 10 seconds when the page never leaves', async () => {
    const button = await clickSso();

    await jest.advanceTimersByTimeAsync(9000);
    expect(button).toHaveAttribute('loading', 'true');
    await jest.advanceTimersByTimeAsync(1000);
    expect(button).not.toHaveAttribute('loading');
  });

  it('should not let an earlier redirect unlock a later submit', async () => {
    const button = await clickSso();
    // something else unlocks the screen before the fallback fires
    document
      .querySelector('descope-wc')
      .dispatchEvent(new CustomEvent('popupclosed'));
    await settle();

    nextMock.mockReturnValue(new Promise(() => {}));
    fireEvent.click(button);
    await jest.advanceTimersByTimeAsync(10000);

    expect(nextMock).toHaveBeenCalledTimes(2);
    expect(button).toHaveAttribute('loading', 'true');
  });

  it('should cancel the fallback on browser Back', async () => {
    await clickSso();
    fireEvent.pageShow(window, { persisted: true });
    const onUnlock = jest.fn();
    document
      .querySelector('descope-wc')
      .addEventListener('popupclosed', onUnlock);

    await jest.advanceTimersByTimeAsync(10000);

    expect(onUnlock).not.toHaveBeenCalled();
  });

  it('should cancel the fallback on returning to the page on mobile', async () => {
    jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    await clickSso();
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    await settle();
    const onUnlock = jest.fn();
    document
      .querySelector('descope-wc')
      .addEventListener('popupclosed', onUnlock);

    await jest.advanceTimersByTimeAsync(10000);

    expect(onUnlock).not.toHaveBeenCalled();
  });

  it('should cancel the fallback when the component is removed', async () => {
    const button = await clickSso();
    document.querySelector('descope-wc').remove();

    await jest.advanceTimersByTimeAsync(10000);

    expect(button).toHaveAttribute('loading', 'true');
  });

  it('should not unlock a request in flight after browser Back', async () => {
    jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    const button = await clickSso();
    fireEvent.pageShow(window, { persisted: true });
    await settle();

    nextMock.mockReturnValue(new Promise(() => {}));
    fireEvent.click(button);
    await settle();
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    await settle();

    expect(button).toHaveAttribute('loading', 'true');
  });

  it('should unlock in a native webview', async () => {
    const button = await clickSso(IDP_URL, () => {
      (window as any).descopeBridge = {};
    });

    expect(button).not.toHaveAttribute('loading');
  });

  it('should unlock when redirecting to an app scheme', async () => {
    const button = await clickSso('myapp://callback');

    expect(button).not.toHaveAttribute('loading');
  });

  it('should unlock when the redirect only changes the #fragment', async () => {
    const button = await clickSso(
      `${window.location.href.split('#')[0]}#/done`,
    );

    expect(button).not.toHaveAttribute('loading');
  });

  it('should unlock when returning to the page on iPad', async () => {
    jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Macintosh');
    Object.defineProperty(navigator, 'maxTouchPoints', {
      value: 5,
      configurable: true,
    });
    const button = await clickSso();

    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    await settle();
    delete (navigator as any).maxTouchPoints;

    expect(button).not.toHaveAttribute('loading');
  });

  it('should unlock when handleRedirect is overridden', async () => {
    const handleRedirect = jest.fn();
    const button = await clickSso(IDP_URL, (wc) => {
      Object.assign(wc, { handleRedirect });
    });

    expect(handleRedirect).toHaveBeenCalledWith(IDP_URL);
    expect(button).not.toHaveAttribute('loading');
  });

  it.each([
    ['iPhone', false],
    ['Macintosh', true],
  ])(
    'should handle returning to a page that did not unload on %s',
    async (userAgent, isLocked) => {
      jest.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      const button = await clickSso();

      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
      await settle();

      expect(button.matches('[loading="true"]')).toBe(isLocked);
    },
  );
});
