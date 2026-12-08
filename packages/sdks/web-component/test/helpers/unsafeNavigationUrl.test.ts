/* eslint-disable no-script-url */
import {
  isUnsafeNavigationUrl,
  injectSamlIdpForm,
  injectWsFedIdpForm,
} from '../../src/lib/helpers';

describe('isUnsafeNavigationUrl', () => {
  it.each([
    'javascript:alert(1)//',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    '\tjavascript:alert(1)',
    '\njavascript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<b>x</b>',
    'vbscript:msgbox(1)',
    'blob:https://example.com/uuid',
    'file:///etc/passwd',
  ])('rejects %p', (url) => {
    expect(isUnsafeNavigationUrl(url)).toBe(true);
  });

  it.each([
    'https://example.com/cb',
    'http://example.com/cb',
    '/relative/path?x=1',
    'relative',
    'myapp://cb',
  ])('allows %p', (url) => {
    expect(isUnsafeNavigationUrl(url)).toBe(false);
  });

  it('does not submit idp forms to an unsafe url', () => {
    const cb = jest.fn();
    injectSamlIdpForm('javascript:alert(1)', 'r', 's', cb);
    injectWsFedIdpForm('data:text/html,x', 'r', 's', cb);
    expect(cb).not.toHaveBeenCalled();
    injectSamlIdpForm('https://example.com/acs', 'r', 's', cb);
    expect(cb).toHaveBeenCalledTimes(1);
  });
});
