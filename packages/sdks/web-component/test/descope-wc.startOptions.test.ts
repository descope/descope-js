/* eslint-disable import/order */
// @ts-nocheck

import {
  setupWebComponentTestEnv,
  teardownWebComponentTestEnv,
  startMock,
  fixtures,
  generateSdkResponse,
  createSdk,
  WAIT_TIMEOUT,
} from './descope-wc.test-harness';

import '@testing-library/jest-dom';
import { waitFor, fireEvent } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';

import '../src/lib/descope-wc';

import { HAS_DYNAMIC_VALUES_ATTR_NAME } from '../src/lib/constants';

describe('web-component start options', () => {
  beforeEach(() => {
    setupWebComponentTestEnv();
  });

  afterEach(() => {
    teardownWebComponentTestEnv();
  });

  it('should show form validation error when input is not valid', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());

    fixtures.pageContent =
      '<descope-button id="submitterId">click</descope-button><input id="email" name="email" required placeholder="email" class="descope-input"></input><span>hey</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('click'), {
      timeout: 20000,
    });

    const buttonEle = await screen.findByShadowText('click');

    const inputEle = screen.getByShadowPlaceholderText(
      'email',
    ) as HTMLInputElement;

    inputEle.reportValidity = jest.fn();
    inputEle.checkValidity = jest.fn();

    fireEvent.click(buttonEle);

    await waitFor(() => expect(inputEle.reportValidity).toHaveBeenCalled(), {
      timeout: WAIT_TIMEOUT,
    });

    await waitFor(() => expect(inputEle.checkValidity).toHaveBeenCalled());
  });

  it('should call start with redirect url when provided', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());

    fixtures.pageContent =
      '<descope-button id="submitterId">click</descope-button><input id="email" name="email"></input><span>hey</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" redirect-url="http://custom.url"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(startMock).toHaveBeenCalledWith(
        'sign-in',
        expect.objectContaining({ redirectUrl: 'http://custom.url' }),
        undefined,
        '',
        '1.2.3',
        {
          otpSignInEmail: 1,
          'versioned-flow': 1,
        },
        { origin: 'http://localhost', passkeyDomain: '' },
      ),
    );
  });

  it('should call start with form and client when provided', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.configContent = {
      ...fixtures.configContent,
      flows: {
        'sign-in': { version: 1 },
      },
    };
    fixtures.pageContent = '<div>hey</div>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" form='{"displayName": "dn", "email": "test", "nested": { "key": "value" }, "another": { "value": "a", "disabled": true }}' client='{"email": "test2", "nested": { "key": "value" }}'></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(startMock).toHaveBeenCalledWith(
        'sign-in',
        expect.objectContaining({
          client: {
            email: 'test2',
            nested: { key: 'value' },
          },
        }),
        undefined,
        '',
        '1.2.3',
        {
          'sign-in': 1,
        },
        {
          email: 'test',
          'form.email': 'test',
          'nested.key': 'value',
          'form.nested.key': 'value',
          another: 'a',
          'form.another': 'a',
          'form.displayName': 'dn',
          'form.fullName': 'dn',
          displayName: 'dn',
          fullName: 'dn',
          origin: 'http://localhost',
          passkeyDomain: '',
        },
      ),
    );
  });

  it('should call start with the page origin', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>hey</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(startMock).toHaveBeenCalledWith(
        'sign-in',
        expect.any(Object),
        undefined,
        '',
        '1.2.3',
        expect.any(Object),
        expect.objectContaining({ origin: 'http://localhost' }),
      ),
    );
  });

  it('should call start with the passkey domain when provided', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>hey</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" passkey-domain="app.example.com"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(startMock).toHaveBeenCalledWith(
        'sign-in',
        expect.any(Object),
        undefined,
        '',
        '1.2.3',
        expect.any(Object),
        { origin: 'http://localhost', passkeyDomain: 'app.example.com' },
      ),
    );
  });

  it('should call start with an empty passkey domain when the attribute is empty', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>hey</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" passkey-domain=""></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(startMock).toHaveBeenCalledWith(
        'sign-in',
        expect.any(Object),
        undefined,
        '',
        '1.2.3',
        expect.any(Object),
        { origin: 'http://localhost', passkeyDomain: '' },
      ),
    );
  });

  it('should call start with the form origin when provided', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.pageContent = '<span>hey</span>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" form='{"origin": "https://custom.example.com"}'></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(startMock).toHaveBeenCalledWith(
        'sign-in',
        expect.any(Object),
        undefined,
        '',
        '1.2.3',
        expect.any(Object),
        expect.objectContaining({ origin: 'https://custom.example.com' }),
      ),
    );
  });

  it('should call start with outbound attributes when provided', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.configContent = {
      ...fixtures.configContent,
      flows: {
        'sign-in': { version: 1 },
      },
    };
    fixtures.pageContent = '<div>hey</div>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" outbound-app-id="app-id" outbound-app-scopes='["scope1", "scope2"]'></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(startMock).toHaveBeenCalledWith(
        'sign-in',
        expect.objectContaining({
          outboundAppId: 'app-id',
          outboundAppScopes: ['scope1', 'scope2'],
        }),
        undefined,
        '',
        '1.2.3',
        {
          'sign-in': 1,
        },
        { origin: 'http://localhost', passkeyDomain: '' },
      ),
    );
  });

  it('should call start with the third party app id attribute when provided', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.configContent = {
      ...fixtures.configContent,
      flows: {
        'sign-in': { version: 1 },
      },
    };
    fixtures.pageContent = '<div>hey</div>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" third-party-app-id="inbound-app-id"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(startMock).toHaveBeenCalledWith(
        'sign-in',
        expect.objectContaining({ thirdPartyAppId: 'inbound-app-id' }),
        undefined,
        '',
        '1.2.3',
        { 'sign-in': 1 },
        expect.objectContaining({ origin: 'http://localhost' }),
      ),
    );
  });

  it('should call start with the third party app id attribute over the url param when both are provided', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.configContent = {
      ...fixtures.configContent,
      flows: {
        'sign-in': { version: 1 },
      },
    };
    fixtures.pageContent = '<div>hey</div>';

    window.history.pushState(
      {},
      '',
      'http://localhost/?third_party_app_id=url-app-id',
    );
    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" third-party-app-id="inbound-app-id"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(startMock).toHaveBeenCalledWith(
        'sign-in',
        expect.objectContaining({ thirdPartyAppId: 'inbound-app-id' }),
        undefined,
        '',
        '1.2.3',
        { 'sign-in': 1 },
        expect.objectContaining({ origin: 'http://localhost' }),
      ),
    );

    window.history.pushState({}, '', 'http://localhost/');
  });

  it('should call start on init when the third party app id attribute is set and the flow has a start screen', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.configContent = {
      ...fixtures.configContent,
      flows: {
        'sign-in': { startScreenId: 'screen-0' },
      },
    };
    fixtures.pageContent = '<div>hey</div>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" third-party-app-id="inbound-app-id"></descope-wc>`;

    await waitFor(
      () =>
        expect(startMock).toHaveBeenCalledWith(
          'sign-in',
          expect.objectContaining({ thirdPartyAppId: 'inbound-app-id' }),
          undefined,
          '',
          '1.2.3',
          { 'sign-in': 0 },
          expect.objectContaining({ origin: 'http://localhost' }),
        ),
      { timeout: 20000 },
    );
  });

  it('should call start with refresh cookie name when provided', async () => {
    startMock.mockReturnValueOnce(generateSdkResponse());
    fixtures.configContent = {
      ...fixtures.configContent,
      flows: {
        'sign-in': { version: 1 },
      },
    };
    fixtures.pageContent = '<div>hey</div>';

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" refresh-cookie-name="cookie-1"></descope-wc>`;

    await waitFor(() => screen.findByShadowText('hey'), {
      timeout: 20000,
    });

    await waitFor(() =>
      expect(createSdk).toHaveBeenCalledWith(
        expect.objectContaining({
          refreshCookieName: 'cookie-1',
        }),
      ),
    );
  });

  describe('preview', () => {
    it('should send preview on the direct start (no start screen)', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      fixtures.pageContent = '<span>hey</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" preview="true"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('hey'), {
        timeout: WAIT_TIMEOUT,
      });

      expect(startMock).toHaveBeenCalledTimes(1);
      expect(startMock.mock.calls[0][1]).toEqual(
        expect.objectContaining({ preview: true }),
      );
    });

    it('should send preview on the deferred start (cached start screen)', async () => {
      startMock.mockReturnValueOnce(generateSdkResponse());
      fixtures.configContent = {
        ...fixtures.configContent,
        flows: {
          'sign-in': { startScreenId: 'screen-0' },
        },
      };
      fixtures.pageContent =
        '<descope-button id="submitterId">click</descope-button><span>hey</span>';

      document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="sign-in" project-id="1" preview="true"></descope-wc>`;

      await waitFor(() => screen.findByShadowText('hey'), {
        timeout: WAIT_TIMEOUT,
      });
      // the cached start screen renders without calling start
      expect(startMock).not.toHaveBeenCalled();

      fireEvent.click(screen.getByShadowText('click'));

      await waitFor(() => expect(startMock).toHaveBeenCalledTimes(1), {
        timeout: WAIT_TIMEOUT,
      });
      expect(startMock.mock.calls[0][1]).toEqual(
        expect.objectContaining({ preview: true }),
      );
    });
  });

  it('should update dynamic attribute values', async () => {
    fixtures.pageContent = `<input ${HAS_DYNAMIC_VALUES_ATTR_NAME}="" testAttr="{{form.varName}}" id="email" name="email" placeholder="email"></input>`;

    startMock.mockReturnValue(
      generateSdkResponse({
        screenState: {
          form: { varName: 'varValue' },
        },
      }),
    );

    document.body.innerHTML = `<h1>Custom element test</h1> <descope-wc flow-id="otpSignInEmail" project-id=1></descope-wc>`;

    const inputEle = await waitFor(
      () => screen.getByShadowPlaceholderText('email'),
      {
        timeout: WAIT_TIMEOUT,
      },
    );

    await waitFor(
      () => expect(inputEle).toHaveAttribute('testAttr', 'varValue'),
      { timeout: WAIT_TIMEOUT },
    );
  });
});
