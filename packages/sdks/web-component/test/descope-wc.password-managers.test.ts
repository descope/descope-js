/* eslint-disable import/order, max-classes-per-file */
// @ts-nocheck

import {
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  nextMock,
  getLastUserLoginIdMock,
  fixtures,
  WAIT_TIMEOUT,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { waitFor, fireEvent } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';

import '../src/lib/descope-wc';

import { generateSdkResponse } from './testUtils';

describe('web-component', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  describe('password managers', () => {
    it('keeps the external inputs of kept components, and moves or drops those of components a same-screen render replaced or removed', async () => {
      const page = (passwordId?: string) =>
        `<div external-input="true" id="email"><input slot="email" data-hidden-input="true"/></div>${
          passwordId
            ? `<div external-input="true" id="${passwordId}"><input slot="password" data-hidden-input="true"/></div>`
            : ''
        }<descope-button>click</descope-button>`;
      startMock.mockReturnValueOnce(generateSdkResponse());
      fixtures.pageContent = page('password');
      document.body.innerHTML = `<descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      const wc = document.querySelector('descope-wc') as any;
      const hostInputSlots = () =>
        Array.from(
          wc.querySelectorAll(':scope > [data-hidden-input="true"]'),
          (input: Element) => input.getAttribute('slot'),
        );
      await waitFor(
        () =>
          expect(hostInputSlots()).toEqual([
            'input-email-email',
            'input-password-password',
          ]),
        { timeout: WAIT_TIMEOUT },
      );
      const emailInput = wc.querySelector('[slot="input-email-email"]');
      const emailSlot = () =>
        wc.shadowRoot.querySelector('slot[name="input-email-email"]');
      emailInput.value = 'typed';

      // the same screen comes back with the password component replaced (another id)
      fixtures.pageContent = page('password2');
      nextMock.mockReturnValueOnce(
        generateSdkResponse({
          screenState: { errorText: 'Wrong', form: { email: 'a@example.com' } },
        }),
      );
      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(
        () =>
          expect(hostInputSlots()).toEqual([
            'input-email-email',
            'input-password2-password',
          ]),
        { timeout: WAIT_TIMEOUT },
      );
      // the kept component keeps its input, still shown in its slot, with what was typed
      expect(wc.querySelector('[slot="input-email-email"]')).toBe(emailInput);
      expect(emailSlot().assignedNodes()).toEqual([emailInput]);
      expect(emailInput).toHaveValue('typed');

      // the same screen comes back without the password component
      fixtures.pageContent = page();
      nextMock.mockReturnValueOnce(
        generateSdkResponse({
          screenState: { errorText: 'Wrong', form: { email: 'b@example.com' } },
        }),
      );
      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(
        () => expect(hostInputSlots()).toEqual(['input-email-email']),
        { timeout: WAIT_TIMEOUT },
      );
      expect(wc.querySelector('[slot="input-email-email"]')).toBe(emailInput);
      expect(emailSlot().assignedNodes()).toEqual([emailInput]);
      expect(emailInput).toHaveValue('typed');
    });

    it('should store password in password manager', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

      Object.assign(navigator, { credentials: { store: jest.fn() } });
      globalThis.PasswordCredential = class {
        constructor(obj) {
          Object.assign(this, obj);
        }
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="email" name="email" value="1@1.com"></input><input id="password" name="password" value="pass"></input><span>It works!</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });

      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(
        () =>
          expect(navigator.credentials.store).toHaveBeenCalledWith({
            id: '1@1.com',
            password: 'pass',
          }),
        { timeout: WAIT_TIMEOUT },
      );
    });

    it('should fall back to the authenticated user email when storing credentials without id fields', async () => {
      startMock.mockReturnValueOnce(
        generateSdkResponse({
          screenState: { user: { email: '1@1.com' } },
        }),
      );
      nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

      Object.assign(navigator, { credentials: { store: jest.fn() } });
      globalThis.PasswordCredential = class {
        constructor(obj) {
          Object.assign(this, obj);
        }
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="new-password" name="newPassword" value="pass"></input><span>It works!</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });

      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(
        () =>
          expect(navigator.credentials.store).toHaveBeenCalledWith({
            id: '1@1.com',
            password: 'pass',
          }),
        { timeout: WAIT_TIMEOUT },
      );
    });

    it('should log a rejected credentials.store as debug instead of leaving it unhandled', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

      const storeError = new Error(
        'The user agent does not support public key credentials.',
      );
      Object.assign(navigator, {
        credentials: { store: jest.fn().mockRejectedValue(storeError) },
      });
      globalThis.PasswordCredential = class {
        constructor(obj) {
          Object.assign(this, obj);
        }
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="email" name="email" value="1@1.com"></input><input id="password" name="password" value="pass"></input><span>It works!</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });

      const error = jest.fn();
      const debug = jest.fn();
      document.querySelector('descope-wc').logger = {
        error,
        warn: jest.fn(),
        info: jest.fn(),
        debug,
      };

      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(() =>
        expect(debug).toHaveBeenCalledWith(
          'Could not store credentials',
          storeError.message,
        ),
      );
      expect(error).not.toHaveBeenCalled();
    });

    it('should log a thrown PasswordCredential as warn', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

      const credentialError = new TypeError("'id' must not be empty.");
      Object.assign(navigator, { credentials: { store: jest.fn() } });
      globalThis.PasswordCredential = class {
        constructor() {
          throw credentialError;
        }
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><input id="email" name="email" value="1@1.com"></input><input id="password" name="password" value="pass"></input><span>It works!</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

      await waitFor(() => screen.getByShadowText('It works!'), {
        timeout: WAIT_TIMEOUT,
      });

      const error = jest.fn();
      const warn = jest.fn();
      document.querySelector('descope-wc').logger = {
        error,
        warn,
        info: jest.fn(),
        debug: jest.fn(),
      };

      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(() =>
        expect(warn).toHaveBeenCalledWith(
          'Could not store credentials',
          credentialError.message,
        ),
      );
      expect(error).not.toHaveBeenCalled();
      expect(navigator.credentials.store).not.toHaveBeenCalled();
    });

    describe('username anchor injection', () => {
      const newPasswordPage =
        '<descope-new-password external-input="true" id="new-password"><input slot="password" type="password"/></descope-new-password><span>It works!</span>';

      // the anchor is expected in the host light DOM, where password manager
      // save heuristics can see it
      const getAnchor = () =>
        document
          .getElementsByTagName('descope-wc')[0]
          .querySelector('input[autocomplete="username"]');

      it('should inject a hidden username anchor when screen has new-password and user email', async () => {
        startMock.mockReturnValueOnce(
          generateSdkResponse({
            screenState: { user: { email: '1@1.com' } },
          }),
        );

        fixtures.pageContent = newPasswordPage;
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => screen.getByShadowText('It works!'), {
          timeout: WAIT_TIMEOUT,
        });

        await waitFor(
          () => {
            const anchor = getAnchor();
            expect(anchor).not.toBeNull();
            expect(anchor).toHaveValue('1@1.com');
            expect(anchor).toHaveAttribute('readonly');
            expect(anchor).not.toHaveAttribute('type', 'hidden');
            expect(anchor).toHaveStyle({ opacity: '0' });
            // injected into the host light DOM, visible to password managers
            expect(anchor.parentElement).toBe(
              document.getElementsByTagName('descope-wc')[0],
            );
          },
          { timeout: WAIT_TIMEOUT },
        );
      });

      it('should inject a username anchor from an identifier submitted on a previous screen', async () => {
        startMock.mockReturnValueOnce(generateSdkResponse());
        nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

        fixtures.pageContent = `<descope-button id="submitterId">click</descope-button><input id="email" name="email" value="typed@user.com"></input><span>It works!</span>`;
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => screen.getByShadowText('It works!'), {
          timeout: WAIT_TIMEOUT,
        });

        // the first screen collects the identifier itself, no anchor
        expect(getAnchor()).toBeNull();

        // the next screen has only the password component
        fixtures.pageContent = newPasswordPage;
        fireEvent.click(screen.getByShadowText('click'));

        await waitFor(() => expect(getAnchor()).toHaveValue('typed@user.com'), {
          timeout: WAIT_TIMEOUT,
        });
      });

      it('should inject a username anchor from the last authenticated user when flow state has no user', async () => {
        startMock.mockReturnValueOnce(generateSdkResponse());
        getLastUserLoginIdMock.mockReturnValue('last@user.com');

        fixtures.pageContent = newPasswordPage;
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => screen.getByShadowText('It works!'), {
          timeout: WAIT_TIMEOUT,
        });

        await waitFor(() => expect(getAnchor()).toHaveValue('last@user.com'), {
          timeout: WAIT_TIMEOUT,
        });
      });

      it('should inject a username anchor for a password component without an identifier input', async () => {
        startMock.mockReturnValueOnce(
          generateSdkResponse({
            screenState: { user: { email: '1@1.com' } },
          }),
        );

        fixtures.pageContent =
          '<descope-password id="password"></descope-password><span>It works!</span>';
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => screen.getByShadowText('It works!'), {
          timeout: WAIT_TIMEOUT,
        });

        await waitFor(() => expect(getAnchor()).toHaveValue('1@1.com'), {
          timeout: WAIT_TIMEOUT,
        });
      });

      it('should remove the anchor when moving to a screen without a password component', async () => {
        startMock.mockReturnValueOnce(
          generateSdkResponse({
            screenState: { user: { email: '1@1.com' } },
          }),
        );
        nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

        fixtures.pageContent = `<descope-button id="submitterId">click</descope-button>${newPasswordPage}`;
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => expect(getAnchor()).toHaveValue('1@1.com'), {
          timeout: WAIT_TIMEOUT,
        });

        fixtures.pageContent = '<span>Next screen</span>';
        fireEvent.click(screen.getByShadowText('click'));

        await waitFor(() => screen.getByShadowText('Next screen'), {
          timeout: WAIT_TIMEOUT,
        });

        await waitFor(() => expect(getAnchor()).toBeNull(), {
          timeout: WAIT_TIMEOUT,
        });
      });

      it('should not use an identifier submitted in a different flow execution', async () => {
        startMock.mockReturnValueOnce(generateSdkResponse());
        sessionStorage.setItem(
          'dls_last_submitted_login_id',
          JSON.stringify({
            executionId: 'some-other-execution',
            loginId: 'stale@user.com',
          }),
        );

        fixtures.pageContent = newPasswordPage;
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => screen.getByShadowText('It works!'), {
          timeout: WAIT_TIMEOUT,
        });

        const rootEle = document.getElementsByTagName('descope-wc')[0];

        await waitFor(
          () =>
            expect(
              rootEle.querySelector('input[type="password"]'),
            ).not.toBeNull(),
          { timeout: WAIT_TIMEOUT },
        );

        expect(getAnchor()).toBeNull();
      });

      it('should not inject a username anchor when there is no authenticated user', async () => {
        startMock.mockReturnValueOnce(generateSdkResponse());

        fixtures.pageContent = newPasswordPage;
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => screen.getByShadowText('It works!'), {
          timeout: WAIT_TIMEOUT,
        });

        const rootEle = document.getElementsByTagName('descope-wc')[0];

        // wait for the external input to be slotted, which happens in the same tick
        // as the (potential) anchor injection
        await waitFor(
          () =>
            expect(
              rootEle.querySelector('input[type="password"]'),
            ).not.toBeNull(),
          { timeout: WAIT_TIMEOUT },
        );

        expect(getAnchor()).toBeNull();
      });

      it('should not inject a username anchor when the screen already has one', async () => {
        startMock.mockReturnValueOnce(
          generateSdkResponse({
            screenState: { user: { email: '1@1.com' } },
          }),
        );

        fixtures.pageContent = `<div external-input="true" id="email"><input slot="email" autocomplete="username" type="email"/></div>${newPasswordPage}`;
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => screen.getByShadowText('It works!'), {
          timeout: WAIT_TIMEOUT,
        });

        const rootEle = document.getElementsByTagName('descope-wc')[0];

        await waitFor(
          () =>
            expect(
              rootEle.querySelector('input[type="password"]'),
            ).not.toBeNull(),
          { timeout: WAIT_TIMEOUT },
        );

        // the screen's own username input is the only one, no anchor injected
        expect(
          rootEle.querySelectorAll('input[autocomplete="username"]'),
        ).toHaveLength(1);
      });

      it('should not inject a username anchor when the screen has an identifier component', async () => {
        startMock.mockReturnValueOnce(
          generateSdkResponse({
            screenState: { user: { email: '1@1.com' } },
          }),
        );

        // descope-email-field renders its input inside its own shadow root,
        // only the name attribute is visible to the anchor logic
        fixtures.pageContent = `<descope-email-field name="email"></descope-email-field>${newPasswordPage}`;
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => screen.getByShadowText('It works!'), {
          timeout: WAIT_TIMEOUT,
        });

        const rootEle = document.getElementsByTagName('descope-wc')[0];

        await waitFor(
          () =>
            expect(
              rootEle.querySelector('input[type="password"]'),
            ).not.toBeNull(),
          { timeout: WAIT_TIMEOUT },
        );

        expect(getAnchor()).toBeNull();
      });

      it('should not send the anchor value to the server on submit', async () => {
        startMock.mockReturnValueOnce(
          generateSdkResponse({
            screenState: { user: { email: '1@1.com' } },
          }),
        );
        nextMock.mockReturnValueOnce(generateSdkResponse({ screenId: '1' }));

        fixtures.pageContent = `<descope-button id="submitterId">click</descope-button>${newPasswordPage}`;
        document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id="1"></descope-wc>`;

        await waitFor(() => expect(getAnchor()).toHaveValue('1@1.com'), {
          timeout: WAIT_TIMEOUT,
        });

        fireEvent.click(screen.getByShadowText('click'));

        await waitFor(() => expect(nextMock).toHaveBeenCalled(), {
          timeout: WAIT_TIMEOUT,
        });

        const inputs = nextMock.mock.calls[0].find(
          (arg) => typeof arg === 'object' && arg !== null,
        );
        expect(inputs).not.toHaveProperty('username');
      });
    });
  });
});
