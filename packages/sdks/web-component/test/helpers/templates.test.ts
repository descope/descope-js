/* eslint-disable no-script-url */
import '@testing-library/jest-dom';
import { waitFor } from '@testing-library/dom';
import { screen } from 'shadow-dom-testing-library';
import {
  setNOTPVariable,
  updateScreenFromScreenState,
  updateTemplateFromScreenState,
} from '../../src/lib/helpers/templates';

const renderTemplate = (html: string, user: Record<string, unknown>) => {
  const template = document.createElement('template');
  template.innerHTML = html;
  updateTemplateFromScreenState(template.content, { user }, {});
  return template.content.firstElementChild.textContent;
};

describe('templates', () => {
  afterEach(() => {
    document.getElementsByTagName('html')[0].innerHTML = '';
    jest.resetAllMocks();
    window.location.search = '';
  });

  it('should handle descope inputs', async () => {
    document.body.innerHTML = `<div>
			<input class="descope-input" name="email">
		</div>`;

    updateScreenFromScreenState(document.body, {
      inputs: { email: 'email1', description: 'description1' },
    });
    await waitFor(() => screen.getByShadowDisplayValue('email1'));
  });

  it('should handle descope form', async () => {
    document.body.innerHTML = `<div>
			<input class="descope-input" name="email"></input>
		</div>`;

    updateScreenFromScreenState(document.body, {
      form: { email: 'email2' },
    });
    await waitFor(() => screen.getByShadowDisplayValue('email2'));
  });

  describe('enriched text templates', () => {
    const enriched = (value: unknown) =>
      renderTemplate(
        '<descope-enriched-text>Hi {{user.value}}!</descope-enriched-text>',
        { value },
      );

    it('should escape a string value', () => {
      expect(enriched('a\\b *x*')).toEqual('Hi a\\\\b \\*x\\*!');
    });

    it('should escape an array value', () => {
      expect(enriched(['a_b', '*c*'])).toEqual('Hi a\\_b,\\*c\\*!');
    });

    it('should keep newlines', () => {
      expect(enriched('a\nb')).toEqual('Hi a\nb!');
    });

    it('should keep an email as is', () => {
      expect(enriched('dana.cohen@acme-corp.com')).toEqual(
        'Hi dana.cohen@acme-corp.com!',
      );
    });

    it('should keep the value as is in plain text', () => {
      expect(
        renderTemplate('<descope-text>Hi {{user.value}}</descope-text>', {
          value: 'a\\b\n*c*',
        }),
      ).toEqual('Hi a\\b\n*c*');
    });
  });

  it('should set NOTP variable', async () => {
    document.body.innerHTML = `<div> </div>`;
    const image = 'image';
    const urlVar = 'url-var';

    // Mock customElements.get
    const originalGet = customElements.get;
    customElements.get = jest.fn().mockReturnValue({
      cssVarList: {
        url: urlVar,
      },
    });

    // Mock HTMLElement.style.setProperty
    const setPropertySpy = jest.spyOn(
      CSSStyleDeclaration.prototype,
      'setProperty',
    );

    setNOTPVariable(document.body, image);

    expect(customElements.get).toHaveBeenCalledWith('descope-notp-image');
    expect(setPropertySpy).toHaveBeenCalledWith(
      urlVar,
      `url(data:image/jpg;base64,${image})`,
    );

    // Restore original functions
    customElements.get = originalGet;
    setPropertySpy.mockRestore();
  });

  describe('templated URL attributes', () => {
    const render = (html: string, screenState: Record<string, unknown>) => {
      const template = document.createElement('template');
      template.innerHTML = html;
      updateTemplateFromScreenState(template.content, screenState, {});
      document.body.replaceChildren(template.content);
      return document.body.firstElementChild;
    };

    const link = (value: unknown) =>
      render('<descope-link href="{{form.url}}">Continue</descope-link>', {
        form: { url: value },
      });

    it.each([
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      ' javascript:alert(1)',
      '\u0001javascript:alert(1)',
      'java\tscript:alert(1)',
      'vbscript:msgbox(1)',
      'data:text/html,<script>alert(1)</script>',
    ])('should drop a link href that resolves to %p', (value) => {
      expect(link(value)).not.toHaveAttribute('href');
    });

    it.each([
      'https://example.com/cb',
      '/relative/path',
      'mailto:a@example.com',
      'tel:+15555555555',
      'otpauth://totp/x?secret=y',
    ])('should keep a link href that resolves to %p', (value) => {
      expect(link(value)).toHaveAttribute('href', value);
    });

    it('should drop an href built from a prefix and a template', () => {
      const ele = render(
        '<descope-link href="java{{form.rest}}">x</descope-link>',
        { form: { rest: 'script:alert(1)' } },
      );
      expect(ele).not.toHaveAttribute('href');
    });

    it('should keep a static href without templates', () => {
      const ele = render(
        '<descope-link href="mailto:a@example.com">x</descope-link>',
        {},
      );
      expect(ele).toHaveAttribute('href', 'mailto:a@example.com');
    });

    it('should drop a static unsafe href without templates', () => {
      const ele = render(
        '<descope-link href="javascript:alert(1)">x</descope-link>',
        {},
      );
      expect(ele).not.toHaveAttribute('href');
    });

    it('should drop a static unsafe dynamic URL attribute', () => {
      const ele = render(
        '<descope-button data-has-dynamic-attr-values="true" formaction="javascript:alert(1)" title="{{form.v}}"></descope-button>',
        { form: { v: 'hi' } },
      );
      expect(ele).not.toHaveAttribute('formaction');
      expect(ele).toHaveAttribute('title', 'hi');
    });

    it('should drop unsafe dynamic URL attributes and keep the others', () => {
      const ele = render(
        '<descope-image data-has-dynamic-attr-values="true" src="{{form.v}}" title="{{form.v}}" formaction="{{form.v}}"></descope-image>',
        { form: { v: 'javascript:alert(1)' } },
      );
      expect(ele).not.toHaveAttribute('src');
      expect(ele).not.toHaveAttribute('formaction');
      expect(ele).toHaveAttribute('title', 'javascript:alert(1)');
    });

    it('should keep a dynamic image src with a data image', () => {
      const src = 'data:image/png;base64,AAAA';
      const ele = render(
        '<descope-image data-has-dynamic-attr-values="true" src="{{form.src}}"></descope-image>',
        { form: { src } },
      );
      expect(ele).toHaveAttribute('src', src);
    });

    it('should drop unsafe URL attributes from components config', () => {
      const ele = render('<descope-link name="link1">x</descope-link>', {
        componentsConfig: {
          link1: { href: 'javascript:alert(1)', title: 'javascript:alert(1)' },
          componentsDynamicAttrs: {
            'descope-link': { attributes: { formaction: 'vbscript:1' } },
          },
        },
      });
      expect(ele).not.toHaveAttribute('href');
      expect(ele).not.toHaveAttribute('formaction');
      expect(ele).toHaveAttribute('title', 'javascript:alert(1)');
    });

    it('should keep safe URL attributes from components config', () => {
      const ele = render('<descope-link name="link1">x</descope-link>', {
        componentsConfig: { link1: { href: 'https://example.com/cb' } },
      });
      expect(ele).toHaveAttribute('href', 'https://example.com/cb');
    });

    it('should drop an unsafe totp link href', () => {
      const ele = render('<a data-type="totp-link" href="x">x</a>', {
        totp: { provisionUrl: 'javascript:alert(1)' },
      });
      expect(ele).not.toHaveAttribute('href');
    });
  });
});
