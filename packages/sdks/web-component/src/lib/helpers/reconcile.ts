// Nodes the SDK rendered from a screen template, with the attribute names it set on
// each. Anything else in a mounted screen was added after mount: attributes a
// component sets on itself (has-value, invalid, ...), or nodes the SDK adds (e.g. the
// slots of external inputs for password managers). reconcileScreen leaves it alone
const rendered = new WeakMap<Node, ReadonlySet<string>>();

const EMPTY_ATTR_NAMES: ReadonlySet<string> = new Set();

const getAttrs = (ele: Element) =>
  new Map(
    ele.getAttributeNames().map((name) => [name, ele.getAttribute(name)]),
  );

/**
 * The attribute changes that bring a live element to the next render. Only
 * attributes the previous render set (owned) are removed, so the ones a component
 * sets on itself (has-value, invalid, ...) stay
 */
export const diffAttrs = (
  owned: ReadonlySet<string>,
  live: ReadonlyMap<string, string>,
  next: ReadonlyMap<string, string>,
) => ({
  remove: [...owned].filter((name) => !next.has(name)),
  set: [...next].filter(([name, value]) => live.get(name) !== value),
});

/**
 * Pair the next render's children with the live ones by position. A pair is kept
 * (reconciled) when isSame says both are the same node, otherwise the live one is
 * replaced, or the next one appended when there is no live one at that position.
 * Live children past the end of the next ones are extra
 */
export const pairChildren = <T>(
  live: readonly T[],
  next: readonly T[],
  isSame: (a: T, b: T) => boolean,
) => ({
  pairs: next.map((nextNode, i) => {
    const liveNode = live[i];
    return {
      liveNode,
      nextNode,
      keep: !!liveNode && isSame(liveNode, nextNode),
    };
  }),
  extra: live.slice(next.length),
});

// template elements carry stable ids, so tag + id identifies the same component
const isSameNode = (a: Node, b: Node) =>
  a.nodeType === b.nodeType &&
  (!(a instanceof Element) ||
    (a.localName === (b as Element).localName && a.id === (b as Element).id));

// the SDK moved this component's inputs out to the host (#updateExternalInputs)
const hasExternalInputs = (ele: Element) =>
  ele.getAttribute('external-input') === 'true';

// call on every screen fragment before it is mounted
export const trackRenderedNodes = (fragment: DocumentFragment) => {
  const walker = document.createTreeWalker(
    fragment,
    // eslint-disable-next-line no-bitwise
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    rendered.set(
      node,
      node instanceof Element
        ? new Set(node.getAttributeNames())
        : EMPTY_ATTR_NAMES,
    );
  }
};

const reconcileAttrs = (live: Element, next: Element) => {
  const nextAttrs = getAttrs(next);
  const { remove, set } = diffAttrs(
    rendered.get(live) || EMPTY_ATTR_NAMES,
    getAttrs(live),
    nextAttrs,
  );
  remove.forEach((name) => live.removeAttribute(name));
  set.forEach(([name, value]) => live.setAttribute(name, value));
  rendered.set(live, new Set(nextAttrs.keys()));
};

const reconcileNode = (live: Node, next: Node) => {
  if (!(live instanceof Element)) {
    // eslint-disable-next-line no-param-reassign
    if (live.nodeValue !== next.nodeValue) live.nodeValue = next.nodeValue;
    return;
  }
  reconcileAttrs(live, next as Element);
  // eslint-disable-next-line @typescript-eslint/no-use-before-define
  if (!hasExternalInputs(live)) reconcileScreen(live, next);
};

/**
 * Update a mounted screen to a newly rendered fragment of the same screen, keeping
 * the elements that match (same tag and id at the same position), so components
 * keep their internal state (typed values, focus, timers). Elements that do not
 * match are replaced, as a full render would
 */
export const reconcileScreen = (live: Node, next: Node) => {
  const { pairs, extra } = pairChildren(
    Array.from(live.childNodes).filter((n) => rendered.has(n)),
    Array.from(next.childNodes),
    isSameNode,
  );
  pairs.forEach(({ liveNode, nextNode, keep }) => {
    if (keep) reconcileNode(liveNode, nextNode);
    else if (liveNode) live.replaceChild(nextNode, liveNode);
    else live.appendChild(nextNode);
  });
  extra.forEach((n) => live.removeChild(n));
};
