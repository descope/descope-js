/* eslint-disable testing-library/no-node-access */
// eslint-disable-next-line import/no-extraneous-dependencies
import { createSdk } from '@descope/web-js-sdk';
import { fireEvent, render, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import React from 'react';
// eslint-disable-next-line import/no-named-default
import { default as DescopeWC } from '@descope/web-component';
import AuthProvider from '../../src/components/AuthProvider';
import Descope from '../../src/components/Descope';
import { baseHeaders } from '../../src';

Object.defineProperty(global, 'Response', {
  value: class {},
  configurable: true,
  writable: true,
});

jest.mock('@descope/web-component', () => ({ default: {} }));

jest.mock('@descope/web-js-sdk', () => {
  const sdk = {
    logout: jest.fn().mockName('logout'),
    onSessionTokenChange: jest
      .fn(() => () => {})
      .mockName('onSessionTokenChange'),
    onIsAuthenticatedChange: jest
      .fn(() => () => {})
      .mockName('onIsAuthenticatedChange'),
    onUserChange: jest.fn(() => () => {}).mockName('onUserChange'),
    onClaimsChange: jest.fn(() => () => {}).mockName('onClaimsChange'),
    refresh: jest.fn(),
    httpClient: {
      hooks: {
        beforeRequest: jest.fn().mockName('before-request-hook'),
        afterRequest: jest.fn().mockName('after-request-hook'),
      },
    },
  };
  return { createSdk: jest.fn(() => sdk) };
});

const renderWithProvider = (
  ui: React.ReactElement,
  projectId: string = 'project1',
  baseUrl?: string,
  refreshCookieName?: string,
  customStorage?: any,
) =>
  render(
    <AuthProvider
      projectId={projectId}
      baseUrl={baseUrl}
      refreshCookieName={refreshCookieName}
      customStorage={customStorage}
    >
      {ui}
    </AuthProvider>,
  );

const originalBaseHeaders = { ...baseHeaders };
describe('Descope', () => {
  afterEach(() => {
    // Reset baseHeaders
    Object.assign(baseHeaders, originalBaseHeaders);
    Object.keys(baseHeaders).forEach((key) => {
      if (!(key in originalBaseHeaders)) {
        // if key is not in original baseHeaders, delete it
        delete baseHeaders[key];
      }
    });
  });
  it('Should init sdk config', async () => {
    renderWithProvider(<Descope flowId="flow1" />, 'proj1', 'url1');

    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });

    // ensure the sdk was created with the correct config
    expect(DescopeWC.sdkConfigOverrides).toEqual({
      baseHeaders: {
        'x-descope-sdk-name': 'react',
        'x-descope-sdk-version': 'one.two.three',
      },
      persistTokens: false,
      hooks: {
        beforeRequest: expect.any(Function),
      },
    });

    // ensure beforeRequest hook was set with the correct value
    const { beforeRequest } = DescopeWC.sdkConfigOverrides.hooks;
    expect((beforeRequest as jest.Mock).getMockName()).toBe(
      'before-request-hook',
    );
  });

  it('Should be able to override headers', async () => {
    renderWithProvider(<Descope flowId="flow1" />, 'proj1', 'url1');
    baseHeaders['x-descope-sdk-name'] = 'foo';
    baseHeaders['x-some-property'] = 'bar';
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });

    // ensure the sdk was created with the correct config
    expect(DescopeWC.sdkConfigOverrides).toEqual({
      baseHeaders: {
        'x-descope-sdk-name': 'foo',
        'x-descope-sdk-version': 'one.two.three',
        'x-some-property': 'bar',
      },
      persistTokens: false,
      hooks: {
        beforeRequest: expect.any(Function),
      },
    });
  });

  it('should render the WC with the correct props', async () => {
    renderWithProvider(<Descope flowId="flow1" />, 'proj1', 'url1');

    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });

    expect(document.querySelector('descope-wc')).toHaveAttribute(
      'project-id',
      'proj1',
    );
    expect(document.querySelector('descope-wc')).toHaveAttribute(
      'flow-id',
      'flow1',
    );
    expect(document.querySelector('descope-wc')).toHaveAttribute(
      'base-url',
      'url1',
    );
  });

  it('should register to the error event when received an onError cb', async () => {
    const onError = jest.fn();
    renderWithProvider(<Descope flowId="flow-1" onError={onError} />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });
    fireEvent(document.querySelector('descope-wc'), new CustomEvent('error'));

    expect(onError).toHaveBeenCalled();
  });

  it('should pass logger and update web components logger', async () => {
    const logger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
    };
    renderWithProvider(<Descope flowId="flow-1" logger={logger} />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });
    fireEvent(document.querySelector('descope-wc'), new CustomEvent('log'));

    expect(document.querySelector('descope-wc')).toHaveProperty(
      `logger`,
      logger,
    );
  });

  it('should register to the success event when received an onSuccess cb', async () => {
    const onSuccess = jest.fn();
    renderWithProvider(<Descope flowId="flow-1" onSuccess={onSuccess} />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });
    fireEvent(
      document.querySelector('descope-wc'),
      new CustomEvent('success', {
        detail: { user: { name: 'user1' }, sessionJwt: 'session1' },
      }),
    );

    const sdk = createSdk({ projectId: '1' });
    const mockAfterRequest = sdk.httpClient.hooks.afterRequest as jest.Mock;
    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(mockAfterRequest).toHaveBeenCalled();
    expect(mockAfterRequest).toHaveBeenCalledBefore(onSuccess);
  });

  it('should register to the ready event when received an onReady cb', async () => {
    const onReady = jest.fn();
    renderWithProvider(<Descope flowId="flow-1" onReady={onReady} />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });
    fireEvent(
      document.querySelector('descope-wc'),
      new CustomEvent('ready', { detail: {} }),
    );

    await waitFor(() => expect(onReady).toHaveBeenCalled());
  });

  it('should pass the ref to the wc element', async () => {
    const ref = jest.fn();
    renderWithProvider(<Descope flowId="flow-1" ref={ref} />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });
    expect(ref).toHaveBeenCalledWith(document.querySelector('descope-wc'));
  });

  it('should pur error transformer on the component when passing it', async () => {
    const errorTransformer = jest.fn();
    renderWithProvider(
      <Descope flowId="flow-1" errorTransformer={errorTransformer} />,
    );
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });
    expect(document.querySelector('descope-wc')).toHaveProperty(
      `errorTransformer`,
      errorTransformer,
    );
  });

  it('should add descope headers to request', async () => {
    const ref = jest.fn();
    renderWithProvider(<Descope flowId="flow-1" ref={ref} />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });

    expect(createSdk).toHaveBeenCalledWith(
      expect.objectContaining({
        baseHeaders: {
          'x-descope-sdk-name': 'react',
          'x-descope-sdk-version': 'one.two.three',
        },
      }),
    );
  });

  it('should pass descope refresh cookie name', async () => {
    const ref = jest.fn();
    renderWithProvider(
      <Descope flowId="flow-1" ref={ref} />,
      'project1',
      undefined,
      'cookie1',
    );
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });

    expect(createSdk).toHaveBeenCalledWith(
      expect.objectContaining({
        refreshCookieName: 'cookie1',
      }),
    );
  });

  it('should render web-component with redirect-url when provided', async () => {
    renderWithProvider(
      <Descope flowId="flow-1" redirectUrl="http://custom.url" />,
    );
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toHaveAttribute(
        'redirect-url',
        'http://custom.url',
      );
    });
  });

  it('should pass allowed redirect origins as a web-component property', async () => {
    const allowedRedirectOrigins = ['https://idp.example.com'];
    renderWithProvider(
      <Descope
        flowId="flow-1"
        allowedRedirectOrigins={allowedRedirectOrigins}
      />,
    );

    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toHaveProperty(
        'allowedRedirectOrigins',
        allowedRedirectOrigins,
      );
    });
  });

  it('should render web-component with locale when provided', async () => {
    renderWithProvider(<Descope flowId="flow-1" locale="de" />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toHaveAttribute(
        'locale',
        'de',
      );
    });
  });

  it('should render web-component with style id when provided', async () => {
    renderWithProvider(<Descope flowId="flow-1" styleId="test" />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toHaveAttribute(
        'style-id',
        'test',
      );
    });
  });

  it('should render web-component with theme override as JSON', async () => {
    const themeOverride = {
      dark: {
        globals: {
          colors: {
            primary: {
              main: '#000',
              dark: '#000',
              light: '#fff',
              highlight: '#111',
              contrast: '#fff',
            },
          },
        },
      },
    };
    renderWithProvider(
      <Descope flowId="flow-1" themeOverride={themeOverride} />,
    );
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toHaveAttribute(
        'theme-override',
        JSON.stringify(themeOverride),
      );
    });
  });

  it('should render web-component with passkey-domain when provided', async () => {
    renderWithProvider(
      <Descope flowId="flow-1" passkeyDomain="app.example.com" />,
    );
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toHaveAttribute(
        'passkey-domain',
        'app.example.com',
      );
    });
  });

  it('should render web-component without passkey-domain by default', async () => {
    renderWithProvider(<Descope flowId="flow-1" />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });
    expect(document.querySelector('descope-wc')).not.toHaveAttribute(
      'passkey-domain',
    );
  });

  it('should render web-component with hosted-page when hostedPage is set', async () => {
    renderWithProvider(<Descope flowId="flow-1" hostedPage />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toHaveAttribute(
        'hosted-page',
        'true',
      );
    });
  });

  it('should render web-component without hosted-page by default', async () => {
    renderWithProvider(<Descope flowId="flow-1" />);
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toBeInTheDocument();
    });
    expect(document.querySelector('descope-wc')).not.toHaveAttribute(
      'hosted-page',
    );
  });

  it('should render web-component with store-last-authenticated-user', async () => {
    render(
      <AuthProvider projectId="project-1" storeLastAuthenticatedUser>
        <Descope flowId="flow-1" />
      </AuthProvider>,
    );
    await waitFor(() => {
      expect(document.querySelector('descope-wc')).toHaveAttribute(
        'store-last-authenticated-user',
        'true',
      );
    });
  });

  describe('customStorage', () => {
    const mockCustomStorage = {
      getItem: jest.fn((key: string) => `mocked_${key}`),
      setItem: jest.fn((key: string, value: string) => {}),
      removeItem: jest.fn((key: string) => {}),
    };

    it('should pass customStorage from AuthProvider to web-component', async () => {
      renderWithProvider(
        <Descope flowId="flow1" />,
        'proj1',
        'url1',
        undefined,
        mockCustomStorage,
      );

      await waitFor(() => {
        expect(document.querySelector('descope-wc')).toBeInTheDocument();
      });

      const wc = document.querySelector('descope-wc') as any;
      expect(wc.customStorage).toBe(mockCustomStorage);
    });

    it('should handle customStorage with async methods', async () => {
      const asyncCustomStorage = {
        getItem: jest.fn(async (key: string) =>
          Promise.resolve(`async_${key}`),
        ),
        setItem: jest.fn(async (key: string, value: string) =>
          Promise.resolve(),
        ),
        removeItem: jest.fn(async (key: string) => Promise.resolve()),
      };

      renderWithProvider(
        <Descope flowId="flow1" />,
        'proj1',
        'url1',
        undefined,
        asyncCustomStorage,
      );

      await waitFor(() => {
        expect(document.querySelector('descope-wc')).toBeInTheDocument();
      });

      const wc = document.querySelector('descope-wc') as any;
      expect(wc.customStorage).toBe(asyncCustomStorage);
    });

    it('should work without customStorage in AuthProvider', async () => {
      renderWithProvider(<Descope flowId="flow1" />, 'proj1', 'url1');

      await waitFor(() => {
        expect(document.querySelector('descope-wc')).toBeInTheDocument();
      });

      const wc = document.querySelector('descope-wc') as any;
      expect(wc.customStorage).toBeUndefined();
    });

    it('should use customStorage from AuthProvider', async () => {
      const { rerender } = renderWithProvider(
        <Descope flowId="flow1" />,
        'proj1',
        'url1',
        undefined,
        mockCustomStorage,
      );

      await waitFor(() => {
        expect(document.querySelector('descope-wc')).toBeInTheDocument();
      });

      const newCustomStorage = {
        getItem: jest.fn((key: string) => `new_${key}`),
        setItem: jest.fn(),
        removeItem: jest.fn(),
      };

      rerender(
        <AuthProvider
          projectId="proj1"
          baseUrl="url1"
          customStorage={newCustomStorage}
        >
          <Descope flowId="flow1" />
        </AuthProvider>,
      );

      await waitFor(() => {
        const wc = document.querySelector('descope-wc') as any;
        expect(wc.customStorage).toBe(newCustomStorage);
      });
    });
  });
});
