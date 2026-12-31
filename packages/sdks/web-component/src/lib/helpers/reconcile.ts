// Nodes the SDK rendered from a screen template, with the attributes it set on each
// (name -> value). Anything else in a mounted screen was added after mount: attributes
// a component sets on itself (has-value, invalid, ...), or nodes the SDK adds (e.g. the
// slots of external inputs for password managers). reconcileScreen leaves it alone
const rendered = new WeakMap<Node, ReadonlyMap<string, string>>();

const EMPTY_ATTRS: ReadonlyMap<string, string> = new Map();

const getAttrs = (ele: Element) =>
  new Map(
    ele.getAttributeNames().map((name) => [name, ele.getAttribute(name)]),
  );

/**
 * The attribute changes that bring a live element to the next render: what the next
 * render changed from the previous one. Only attributes the previous render set are
 * removed, so the ones a component sets on itself (has-value, invalid, ...) stay. An
 * attribute both renders set the same is not written again, so what the user changed
 * through it stays (e.g. a checkbox reflects being unchecked by removing `checked`)
 */
export const diffAttrs = (
  prev: ReadonlyMap<string, string>,
  live: ReadonlyMap<string, string>,
  next: ReadonlyMap<string, string>,
) => ({
  remove: [...prev.keys()].filter((name) => !next.has(name) && live.has(name)),
  set: [...next].filter(
    ([name, value]) => prev.get(name) !== value && live.get(name) !== value,
  ),
});

/**
 * Match the next render's children to the live ones by key. Returns, for each next
 * child, the index of the live child it matches (-1 for none), and the indexes of
 * the live children nothing matched. A key matches once, so duplicates do not share
 * a live child
 */
export const matchByKey = (
  liveKeys: readonly string[],
  nextKeys: readonly string[],
) => {
  const liveIndex = new Map(liveKeys.map((key, i) => [key, i]));
  const matches = nextKeys.map((key) => {
    const i = liveIndex.get(key) ?? -1;
    liveIndex.delete(key);
    return i;
  });
  const matched = new Set(matches);
  const extra = liveKeys.map((_, i) => i).filter((i) => !matched.has(i));
  return { matches, extra };
};

// template elements carry stable ids, so tag + id identifies the same element,
// wherever it is among its siblings. Nodes without an id (text) are keyed by their
// type and how many of that type came before them
const getKeys = (nodes: readonly Node[]) => {
  const counts = new Map<string, number>();
  return nodes.map((node) => {
    if (node instanceof Element && node.id)
      return `${node.nodeName}#${node.id}`;
    const count = counts.get(node.nodeName) ?? 0;
    counts.set(node.nodeName, count + 1);
    return `${node.nodeName}@${count}`;
  });
};

// the SDK moved this component's inputs out to the host (#updateExternalInputs)
const hasExternalInputs = (ele: Element) =>
  ele.getAttribute('external-input') === 'true';

// Elements the last render gave children
const renderedParents = new WeakSet<Node>();

// the component replaced the children the SDK rendered with its own, or cleared them
// (e.g. a combo box with `data` renders its items, maybe none, in place of the
// template's), so the template's children no longer apply to it. An element rendered
// empty still gets the children a new render gives it
const hasOwnChildren = (ele: Element) =>
  renderedParents.has(ele) &&
  !Array.from(ele.childNodes).some((node) => rendered.has(node));

// call on every screen fragment before it is mounted
export const trackRenderedNodes = (fragment: DocumentFragment) => {
  const walker = document.createTreeWalker(
    fragment,
    // eslint-disable-next-line no-bitwise
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    rendered.set(node, node instanceof Element ? getAttrs(node) : EMPTY_ATTRS);
    if (node.hasChildNodes()) renderedParents.add(node);
  }
};

const reconcileAttrs = (live: Element, next: Element) => {
  const nextAttrs = getAttrs(next);
  const { remove, set } = diffAttrs(
    rendered.get(live) || EMPTY_ATTRS,
    getAttrs(live),
    nextAttrs,
  );
  remove.forEach((name) => live.removeAttribute(name));
  set.forEach(([name, value]) => live.setAttribute(name, value));
  rendered.set(live, nextAttrs);
};

const reconcileNode = (live: Node, next: Node) => {
  if (!(live instanceof Element)) {
    // eslint-disable-next-line no-param-reassign
    if (live.nodeValue !== next.nodeValue) live.nodeValue = next.nodeValue;
    return;
  }
  reconcileAttrs(live, next as Element);
  // read first: reconcileScreen moves the new children out of next
  const hasRenderedChildren = next.hasChildNodes();
  if (!hasExternalInputs(live) && !hasOwnChildren(live))
    // eslint-disable-next-line @typescript-eslint/no-use-before-define
    reconcileScreen(live, next);
  if (hasRenderedChildren) renderedParents.add(live);
  else renderedParents.delete(live);
};

/**
 * Update a mounted screen to a newly rendered fragment of the same screen, keeping
 * the elements that match (same tag and id), so components keep their internal
 * state (typed values, focus, timers). Elements are matched wherever they are among
 * their siblings, as the screen can be rearranged after mount (the last auth badge
 * wraps the component it marks). Elements that do not match are replaced, as a full
 * render would
 */
export const reconcileScreen = (live: Node, next: Node) => {
  const liveNodes = Array.from(live.childNodes).filter((n) => rendered.has(n));
  const nextNodes = Array.from(next.childNodes);
  const { matches, extra } = matchByKey(getKeys(liveNodes), getKeys(nextNodes));
  extra.forEach((i) => live.removeChild(liveNodes[i]));

  // put each child in the next render's order, moving a kept one only when it is
  // out of order (a move reconnects the component). Nodes added after mount stay
  // where they are
  let ref = live.firstChild;
  nextNodes.forEach((nextNode, i) => {
    const kept = liveNodes[matches[i]];
    const node = kept || nextNode;
    while (ref && ref !== node && !rendered.has(ref)) ref = ref.nextSibling;
    if (ref === node) ref = node.nextSibling;
    else live.insertBefore(node, ref);
    if (kept) reconcileNode(kept, nextNode);
  });
};
