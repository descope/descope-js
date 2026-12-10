import { FooterComponentConfig } from '../types';

export const FOOTER_ID = 'footer';

// Footer children come from config.json, which is published by Descope (the
// same trust level as the screen HTML). Still, the footer only renders the
// components listed here, with only the attributes listed for each, so a
// config value cannot render arbitrary elements (e.g. a nested descope-wc) or
// set links, sources, URLs or inline event handlers. Attributes are set with
// setAttribute (never innerHTML). A new footer component needs an entry here.
const FOOTER_COMPONENT_ATTRIBUTES: Readonly<Record<string, readonly string[]>> =
  Object.freeze({
    'descope-claim-banner': Object.freeze(['text']),
  });

// never rendered in the footer, even if added to the allowlist by mistake
const REFUSED_COMPONENTS = new Set(['descope-wc']);

const getAllowedAttributes = (name: string): readonly string[] | undefined =>
  !REFUSED_COMPONENTS.has(name) &&
  Object.prototype.hasOwnProperty.call(FOOTER_COMPONENT_ATTRIBUTES, name)
    ? FOOTER_COMPONENT_ATTRIBUTES[name]
    : undefined;

export type FooterComponent = {
  name: string;
  attributes: Record<string, string>;
};

// Returns the allowed footer components from the project config, with only
// their allowed attributes. Anything else is dropped silently: an old or new
// config must never break the flow.
export const getFooterComponents = (
  footerComponents: unknown,
): FooterComponent[] => {
  if (!Array.isArray(footerComponents)) return [];

  return footerComponents.reduce<FooterComponent[]>(
    (acc, item: FooterComponentConfig) => {
      const name = item?.name;
      const allowedAttributes =
        typeof name === 'string' ? getAllowedAttributes(name) : undefined;
      if (!allowedAttributes) return acc;

      const attributes: Record<string, string> = {};
      if (item.attributes && typeof item.attributes === 'object') {
        allowedAttributes.forEach((attrName) => {
          if (!Object.prototype.hasOwnProperty.call(item.attributes, attrName))
            return;
          const value = item.attributes[attrName];
          if (
            typeof value === 'string' ||
            typeof value === 'number' ||
            typeof value === 'boolean'
          ) {
            attributes[attrName] = String(value);
          }
        });
      }

      acc.push({ name, attributes });
      return acc;
    },
    [],
  );
};

export const createFooterComponentElement = ({
  name,
  attributes,
}: FooterComponent): HTMLElement => {
  const ele = document.createElement(name);
  Object.entries(attributes).forEach(([attrName, value]) =>
    ele.setAttribute(attrName, value),
  );
  return ele;
};
