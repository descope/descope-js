import '@testing-library/jest-dom';
import {
  diffAttrs,
  pairChildren,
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
  it('diffAttrs removes only owned attributes and sets changed ones', () => {
    expect(
      diffAttrs(
        new Set(['id', 'disabled']),
        new Map([
          ['id', 'a'],
          ['disabled', 'true'],
          ['has-value', ''],
        ]),
        new Map([
          ['id', 'a'],
          ['label', 'Email'],
        ]),
      ),
    ).toEqual({ remove: ['disabled'], set: [['label', 'Email']] });
  });

  it('pairChildren keeps same nodes, replaces others and returns extras', () => {
    const { pairs, extra } = pairChildren(
      ['a', 'b', 'c'],
      ['a', 'x'],
      (l, n) => l === n,
    );
    expect(pairs.map((p) => p.keep)).toEqual([true, false]);
    expect(extra).toEqual(['c']);
  });

  it('keeps matching elements and what components added at runtime', () => {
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
  ])('$name', ({ before, after, mutate, check }) => {
    const root = mount(before);
    const old = root.firstElementChild;
    mutate?.(root);
    reconcileScreen(root, render(after));
    check(root, old);
  });
});
