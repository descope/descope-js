import '@testing-library/jest-dom';
import {
  diffAttrs,
  matchByKey,
  reconcileScreen,
  trackRenderedNodes,
} from '../../src/lib/helpers/reconcile';

const render = (html: string) => {
  const template = document.createElement('template');
  template.innerHTML = html;
  const fragment = template.content.cloneNode(true) as DocumentFragment;
  trackRenderedNodes(fragment);
  return fragment;
};

describe('reconcile', () => {
  it('diffAttrs removes only owned attributes and sets what the next render changed', () => {
    expect(
      diffAttrs(
        new Map([
          ['id', 'a'],
          ['disabled', 'true'],
          ['checked', 'true'],
          ['mode', 'primary'],
        ]),
        // the user unchecked it, so the component removed `checked`
        new Map([
          ['id', 'a'],
          ['disabled', 'true'],
          ['mode', 'primary'],
          ['has-value', ''],
        ]),
        new Map([
          ['id', 'a'],
          ['checked', 'true'],
          ['mode', 'secondary'],
          ['label', 'Email'],
        ]),
      ),
    ).toEqual({
      remove: ['disabled'],
      set: [
        ['mode', 'secondary'],
        ['label', 'Email'],
      ],
    });
  });

  it('matchByKey matches keys wherever they are and returns the unmatched', () => {
    expect(matchByKey(['a', 'b', 'c', 'c'], ['b', 'x', 'a', 'c', 'c'])).toEqual(
      {
        matches: [1, -1, 0, 3, -1],
        extra: [2],
      },
    );
  });

  it('keeps matching elements and what was added after mount', () => {
    const root = document.createElement('div');
    root.replaceChildren(
      render(
        '<descope-text id="t">hi a</descope-text><descope-password id="p" name="password" disabled="true"></descope-password>',
      ),
    );
    const password = root.querySelector('#p') as HTMLElement;
    password.setAttribute('has-value', '');
    password.appendChild(document.createElement('slot'));

    reconcileScreen(
      root,
      render(
        '<descope-text id="t">hi b</descope-text><descope-password id="p" name="password"></descope-password>',
      ),
    );

    expect(root.querySelector('#p')).toBe(password);
    expect(password).toBeEnabled();
    expect(password).toHaveAttribute('has-value');
    expect(password.querySelector('slot')).not.toBeNull();
    expect(root.querySelector('#t')).toHaveTextContent('hi b');
  });

  const mount = (html: string) => {
    const root = document.createElement('div');
    root.replaceChildren(render(html));
    return root;
  };

  it.each([
    {
      name: 'replaces an element whose id changed',
      before: '<descope-text id="a">x</descope-text>',
      after: '<descope-text id="b">x</descope-text>',
      check: (root: HTMLElement, old: Element) => {
        expect(root.firstElementChild).not.toBe(old);
        expect(root.firstElementChild).toHaveAttribute('id', 'b');
      },
    },
    {
      name: 'replaces an element whose tag changed',
      before: '<descope-text id="a">x</descope-text>',
      after: '<descope-link id="a">x</descope-link>',
      check: (root: HTMLElement, old: Element) => {
        expect(root.firstElementChild).not.toBe(old);
        expect(root.firstElementChild.localName).toBe('descope-link');
      },
    },
    {
      name: 'replaces a text node with an element',
      before: 'x',
      after: '<descope-text id="a">x</descope-text>',
      check: (root: HTMLElement) => {
        expect(root.childNodes).toHaveLength(1);
        expect(root.firstElementChild).toHaveAttribute('id', 'a');
      },
    },
    {
      name: 'sets an attribute whose value changed',
      before: '<descope-text id="a" mode="primary">x</descope-text>',
      after: '<descope-text id="a" mode="secondary">x</descope-text>',
      check: (root: HTMLElement, old: Element) => {
        expect(root.firstElementChild).toBe(old);
        expect(old).toHaveAttribute('mode', 'secondary');
      },
    },
    {
      name: 'keeps an attribute the user changed when the next render sets the same value',
      before: '<descope-checkbox id="a" checked="true"></descope-checkbox>',
      after: '<descope-checkbox id="a" checked="true"></descope-checkbox>',
      // the checkbox reflects being unchecked by removing `checked`
      mutate: (root: HTMLElement) =>
        root.firstElementChild.removeAttribute('checked'),
      check: (root: HTMLElement, old: Element) => {
        expect(root.firstElementChild).toBe(old);
        // a custom element, not a checkbox input
        // eslint-disable-next-line jest-dom/prefer-checked
        expect(old).not.toHaveAttribute('checked');
      },
    },
    {
      name: 'appends children the next render adds',
      before: '<descope-text id="a">x</descope-text>',
      after:
        '<descope-text id="a">x</descope-text><descope-text id="b">y</descope-text>',
      check: (root: HTMLElement, old: Element) => {
        expect(root.firstElementChild).toBe(old);
        expect(root.lastElementChild).toHaveAttribute('id', 'b');
      },
    },
    {
      name: 'removes rendered children the next render drops, keeps runtime ones',
      before:
        '<descope-text id="a">x</descope-text><descope-text id="b">y</descope-text>',
      after: '<descope-text id="a">x</descope-text>',
      mutate: (root: HTMLElement) =>
        root.appendChild(document.createElement('slot')),
      check: (root: HTMLElement, old: Element) => {
        expect(root.querySelector('#b')).toBeNull();
        expect(root.firstElementChild).toBe(old);
        expect(root.querySelector('slot')).not.toBeNull();
      },
    },
    {
      name: 'keeps the siblings after an element inserted in the middle',
      before:
        '<descope-text id="a">x</descope-text><descope-password id="p"></descope-password>',
      after:
        '<descope-text id="a">x</descope-text><descope-text id="n">new</descope-text><descope-password id="p"></descope-password>',
      check: (
        root: HTMLElement,
        old: Element,
        mounted: Record<string, Element>,
      ) => {
        expect(root.firstElementChild).toBe(old);
        expect(root.querySelector('#p')).toBe(mounted.p);
        expect(root.querySelector('#n').nextElementSibling).toBe(mounted.p);
      },
    },
    {
      // what #applyLastAuthBadge does after mount: the badge wraps the component it marks
      name: 'keeps the other elements when the last auth badge wrapped a component',
      before:
        '<descope-last-auth-badge id="b"></descope-last-auth-badge><descope-button id="g">go</descope-button><descope-password id="p"></descope-password>',
      after:
        '<descope-last-auth-badge id="b"></descope-last-auth-badge><descope-button id="g">go</descope-button><descope-password id="p"></descope-password>',
      mutate: (root: HTMLElement) => {
        const badge = root.querySelector('#b');
        const target = root.querySelector('#g');
        target.replaceWith(badge);
        badge.appendChild(target);
      },
      check: (
        root: HTMLElement,
        _old: Element,
        mounted: Record<string, Element>,
      ) => {
        expect(root.querySelector('#p')).toBe(mounted.p);
        expect(Array.from(root.children).map((ele) => ele.id)).toEqual([
          'b',
          'g',
          'p',
        ]);
        expect(root.querySelector('#b').children).toHaveLength(0);
      },
    },
    {
      name: 'reconciles nested children',
      before:
        '<descope-container id="c"><descope-text id="t">x</descope-text></descope-container>',
      after:
        '<descope-container id="c"><descope-text id="t">y</descope-text></descope-container>',
      check: (root: HTMLElement, old: Element) => {
        const text = old.querySelector('#t');
        expect(root.firstElementChild).toBe(old);
        expect(text).toHaveTextContent('y');
      },
    },
    {
      name: 'leaves the children of an external-input component alone',
      before:
        '<descope-email-field id="e" external-input="true"><input slot="a"></descope-email-field>',
      after:
        '<descope-email-field id="e" external-input="true"><input slot="a"></descope-email-field>',
      // the SDK moves the input out to the host after mount
      mutate: (root: HTMLElement) => root.querySelector('input').remove(),
      check: (root: HTMLElement, old: Element) => {
        expect(root.firstElementChild).toBe(old);
        expect(old.querySelector('input')).toBeNull();
      },
    },
    {
      name: 'leaves the children of a component that replaced them alone',
      before:
        '<descope-combo-box id="c" data="[]"><span data-name="a">A</span></descope-combo-box>',
      after:
        '<descope-combo-box id="c" data="[]"><span data-name="a">A</span></descope-combo-box>',
      // a combo box with `data` renders its items in place of the template's
      mutate: (root: HTMLElement) => {
        const span = document.createElement('span');
        span.setAttribute('data-name', 'x');
        root.querySelector('#c').replaceChildren(span);
      },
      check: (root: HTMLElement, old: Element) => {
        expect(root.firstElementChild).toBe(old);
        expect(
          Array.from(old.children).map((ele) => ele.getAttribute('data-name')),
        ).toEqual(['x']);
      },
    },
    {
      name: 'leaves a component that cleared its children empty',
      before:
        '<descope-combo-box id="c" data="[]"><span data-name="a">A</span></descope-combo-box>',
      after:
        '<descope-combo-box id="c" data="[]"><span data-name="a">A</span></descope-combo-box>',
      // a combo box with an empty `data` renders no items
      mutate: (root: HTMLElement) => {
        root.querySelector('#c').replaceChildren();
      },
      check: (root: HTMLElement, old: Element) => {
        expect(root.firstElementChild).toBe(old);
        expect(old.childNodes).toHaveLength(0);
      },
    },
    {
      name: 'leaves a component alone that replaced children the last render inserted',
      before: '<descope-combo-box id="c" data="[]"></descope-combo-box>',
      after:
        '<descope-combo-box id="c" data="[]"><span data-name="a">A</span></descope-combo-box>',
      // a second render with the same template, after the component replaced the
      // children the first reconcile inserted
      check: (root: HTMLElement, old: Element) => {
        old.replaceChildren();
        const again = document.createElement('template');
        again.innerHTML =
          '<descope-combo-box id="c" data="[]"><span data-name="a">A</span></descope-combo-box>';
        trackRenderedNodes(again.content);
        reconcileScreen(root, again.content);
        expect(root.firstElementChild).toBe(old);
        expect(old.childNodes).toHaveLength(0);
      },
    },
    {
      name: 'gives an element rendered empty the children of the next render',
      before: '<descope-container id="c"></descope-container>',
      after:
        '<descope-container id="c"><span id="s">S</span></descope-container>',
      check: (root: HTMLElement, old: Element) => {
        expect(root.firstElementChild).toBe(old);
        expect(old.querySelector('#s')).not.toBeNull();
      },
    },
  ])('$name', ({ before, after, mutate, check }) => {
    const root = mount(before);
    const old = root.firstElementChild;
    const mounted = Object.fromEntries(
      Array.from(root.querySelectorAll('[id]')).map((ele) => [ele.id, ele]),
    );
    mutate?.(root);
    reconcileScreen(root, render(after));
    check(root, old, mounted);
  });
});
