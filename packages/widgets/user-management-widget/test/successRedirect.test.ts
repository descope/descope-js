import {
  getSuccessRedirectUrl,
  leavesPage,
} from '../src/lib/widget/mixins/initMixin/initComponentsMixins/initGenericFlowButtonMixin';

const successEvent = (flowOutput?: Record<string, unknown>) =>
  ({ detail: { flowOutput } }) as unknown as CustomEvent;

describe('getSuccessRedirectUrl', () => {
  it('returns an https onSuccessRedirectUrl', () => {
    expect(
      getSuccessRedirectUrl(
        successEvent({ onSuccessRedirectUrl: 'https://app.example/home' }),
      ),
    ).toBe('https://app.example/home');
  });

  it('allows http', () => {
    expect(
      getSuccessRedirectUrl(
        successEvent({ onSuccessRedirectUrl: 'http://localhost:3000/' }),
      ),
    ).toBe('http://localhost:3000/');
  });

  it.each([
    // the payloads under test - nothing is navigated or evaluated
    // eslint-disable-next-line no-script-url
    'javascript:alert(1)',
    // eslint-disable-next-line no-script-url
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'blob:https://app.example/uuid',
    // eslint-disable-next-line no-script-url
    ' java\tscript:alert(1)',
  ])('rejects the unsafe url %s', (url) => {
    expect(
      getSuccessRedirectUrl(successEvent({ onSuccessRedirectUrl: url })),
    ).toBeNull();
  });

  it.each(['myapp://cb', 'com.acme.app:/oauth2redirect'])(
    'follows the approved custom app scheme %s',
    (url) => {
      expect(
        getSuccessRedirectUrl(successEvent({ onSuccessRedirectUrl: url })),
      ).toBe(url);
    },
  );

  it.each([
    ['no detail', {} as unknown as CustomEvent],
    ['no flow output', successEvent()],
    ['no redirect key', successEvent({ other: 'x' })],
    ['empty string', successEvent({ onSuccessRedirectUrl: '' })],
    ['non-string', successEvent({ onSuccessRedirectUrl: 42 })],
  ])('returns null for %s', (_, e) => {
    expect(getSuccessRedirectUrl(e)).toBeNull();
  });
});

describe('leavesPage', () => {
  it.each(['https://app.example/home', 'http://localhost:3000/', '/profile'])(
    'treats %s as leaving the page',
    (url) => {
      expect(leavesPage(url)).toBe(true);
    },
  );

  it.each(['myapp://cb', 'com.acme.app:/oauth2redirect'])(
    'keeps the widget on screen for %s, so the user list refreshes',
    (url) => {
      expect(leavesPage(url)).toBe(false);
    },
  );
});
