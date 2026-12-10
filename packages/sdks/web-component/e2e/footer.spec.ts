import fs from 'fs';
import path from 'path';
import { expect, Page } from '@playwright/test';
import { test } from './fixtures/cspFixture.js';

// Layout guard for the flow footer (#footer next to #content-root).
// Main promise: a project without footer config renders pixel-identical to a
// wc without the footer, whether the empty footer is hidden or visible.
//
// Optional inputs (env):
// - FOOTER_E2E_BASELINE_URL: a server with a build:app output of the wc from
//   before the footer existed. Adds a before/after comparison across builds.
// - FOOTER_E2E_UI_DIST: a @descope/web-components-ui package dir whose dist
//   has descope-claim-banner. Enables the banner scenarios.
// - FOOTER_E2E_THEME: a theme.json ({light, dark} with globals/components).
// Without them, the default UI package and an empty theme are used.

const NEW_URL = 'http://localhost:5565';
const BASELINE_URL = process.env.FOOTER_E2E_BASELINE_URL;
const BANNER_UI_DIST = process.env.FOOTER_E2E_UI_DIST;
const DEFAULT_UI_DIST = path.dirname(
  require.resolve('@descope/web-components-ui/package.json'),
);
const THEME = process.env.FOOTER_E2E_THEME
  ? JSON.parse(fs.readFileSync(process.env.FOOTER_E2E_THEME, 'utf8'))
  : {
      light: { globals: '', components: {} },
      dark: { globals: '', components: {} },
    };

const UI_VERSION = '0.0.0-footer-e2e';
// what the backend publishes for an unclaimed project: the component, no attributes
const BANNER_FOOTER = {
  components: [{ name: 'descope-claim-banner' }],
};

const screenHtml = (fullHeight: boolean) => `
<descope-container id="ROOT" direction="column" st-host-width="100%" ${
  fullHeight ? 'st-host-height="100%"' : ''
} st-horizontal-padding="1rem" st-vertical-padding="2rem" st-gap="1rem" st-border-radius="md" shadow="md" bordered="true">
  <descope-text variant="h2" mode="primary" text-align="center" full-width="true">Welcome</descope-text>
  <descope-text variant="body1" mode="secondary" text-align="center" full-width="true">Sign in or sign up to continue</descope-text>
  <descope-text-field id="email" name="email" label="Email" full-width="true" size="md" bordered="true"></descope-text-field>
  <descope-button id="submit" variant="contained" mode="primary" size="md" full-width="true">Continue</descope-button>
  <descope-link href="https://example.com" text-align="center" full-width="true">Need help?</descope-link>
</descope-container>`;

type Layout = 'plain' | 'card' | 'full-height' | 'embedded' | 'narrow';
type ThemeName = 'light' | 'dark';

const LAYOUT_CSS: Record<Layout, string> = {
  plain: 'body { margin: 0; }',
  card: `body { margin: 0; display: flex; justify-content: center; padding: 40px 0; }
    .host { width: 400px; }`,
  'full-height': `html, body { height: 100%; margin: 0; }
    .host { height: 100vh; width: 420px; }
    descope-wc { height: 100%; }`,
  embedded: `body { margin: 0; font-family: serif; }
    header, footer { height: 60px; background: #eee; }
    .host { width: 380px; margin: 24px auto; }`,
  narrow: `body { margin: 0; }
    .host { width: 269px; }`,
};

const harnessHtml = (baseUrl: string, layout: Layout, theme: ThemeName) => `
<!doctype html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${LAYOUT_CSS[layout]}</style>
  </head>
  <body>
    ${layout === 'embedded' ? '<header>customer header</header>' : ''}
    <div class="host">
      <descope-wc project-id="pid" flow-id="flow1" theme="${theme}" auto-focus="false"></descope-wc>
    </div>
    ${
      layout === 'embedded' ? '<footer id="after">customer footer</footer>' : ''
    }
    <script type="module" src="${baseUrl}/index.js"></script>
  </body>
</html>`;

const setup = async (
  page: Page,
  {
    baseUrl = NEW_URL,
    layout = 'plain' as Layout,
    theme = 'light' as ThemeName,
    footer = undefined as unknown,
    uiDist = DEFAULT_UI_DIST,
  } = {},
) => {
  await page.route(`${baseUrl}/footer-harness`, (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: harnessHtml(baseUrl, layout, theme),
    }),
  );
  await page.route('*/**/config.json', (route) =>
    route.fulfill({
      json: {
        flows: { flow1: { version: 1 } },
        componentsVersion: UI_VERSION,
        ...(footer ? { footer } : {}),
      },
    }),
  );
  await page.route('*/**/theme.json', (route) =>
    route.fulfill({ json: THEME }),
  );
  await page.route('*/**/*.html', (route) =>
    route.fulfill({ body: screenHtml(layout === 'full-height') }),
  );
  await page.route(
    new RegExp(`.*/@descope/web-components-ui@${UI_VERSION}/`),
    (route) => {
      const filePath = route
        .request()
        .url()
        .replace(new RegExp(`.*@${UI_VERSION}`), '');
      return route.fulfill({ path: path.join(uiDist, filePath) });
    },
  );
  await page.route('**/start', (route) =>
    route.fulfill({
      json: {
        executionId: 'exec',
        stepId: '1',
        status: 'waiting',
        action: '',
        screen: { id: 'screen1', state: { project: { name: 'test' } } },
        stepName: 'Sign In',
      },
    }),
  );
  // block fonts and other external requests, they make screenshots flaky
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ body: '' }),
  );

  await page.goto(`${baseUrl}/footer-harness`);
  await page.waitForFunction(() => {
    const wc = document.querySelector('descope-wc');
    const card = wc?.shadowRoot?.querySelector('#ROOT');
    const button = wc?.shadowRoot?.querySelector('descope-button');
    return (
      !!card &&
      !!customElements.get('descope-button') &&
      (card as HTMLElement).getBoundingClientRect().height > 0 &&
      !!button
    );
  });
  // let fade transitions, theme and component upgrades settle
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
};

const waitForBanner = (page: Page) =>
  page.waitForFunction(() => {
    const banner = document
      .querySelector('descope-wc')
      ?.shadowRoot?.querySelector('#footer descope-claim-banner');
    return !!banner && banner.getBoundingClientRect().height > 0;
  });

const measure = (page: Page) =>
  page.evaluate(() => {
    const rect = (el: Element | null | undefined) => {
      if (!el) return null;
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height };
    };
    const wc = document.querySelector('descope-wc');
    const sr = wc.shadowRoot;
    const footer = sr.querySelector('#footer');
    return {
      wc: rect(wc),
      root: rect(sr.querySelector('#root')),
      contentRoot: rect(sr.querySelector('#content-root')),
      card: rect(sr.querySelector('#ROOT')),
      button: rect(sr.querySelector('descope-button')),
      after: rect(document.querySelector('#after')),
      docHeight: document.documentElement.scrollHeight,
      docWidth: document.documentElement.scrollWidth,
      footer: footer
        ? {
            rect: rect(footer),
            display: getComputedStyle(footer).display,
            hidden: footer.hasAttribute('hidden'),
            children: footer.childNodes.length,
          }
        : null,
    };
  });

// the layout and pixels of everything but the footer itself
const snapshot = async (page: Page) => {
  const { footer, ...layout } = await measure(page);
  const pixels = await page.screenshot({ fullPage: true });
  return { layout, pixels, footer };
};

const setFooterState = (page: Page, state: 'visible-empty' | 'removed') =>
  page.evaluate((s) => {
    const footer = document
      .querySelector('descope-wc')
      .shadowRoot.querySelector('#footer');
    if (s === 'removed') footer.remove();
    else {
      // the always-visible variant: no hidden attribute and no :empty rule
      footer.removeAttribute('hidden');
      (footer as HTMLElement).style.setProperty(
        'display',
        'block',
        'important',
      );
    }
  }, state);

const LAYOUTS: Layout[] = [
  'plain',
  'card',
  'full-height',
  'embedded',
  'narrow',
];
const THEMES: ThemeName[] = ['light', 'dark'];

test.describe('flow footer - empty footer changes nothing', () => {
  for (const layout of LAYOUTS) {
    for (const theme of THEMES) {
      test(`${layout} / ${theme}`, async ({ page }) => {
        await setup(page, { layout, theme });
        const withFooter = await snapshot(page);

        expect(withFooter.footer).toEqual({
          rect: { x: 0, y: 0, width: 0, height: 0 },
          display: 'none',
          hidden: true,
          children: 0,
        });

        // variant: footer always visible, zero footprint when empty
        await setFooterState(page, 'visible-empty');
        const visibleEmpty = await snapshot(page);
        expect(visibleEmpty.footer.hidden).toBe(false);
        expect(visibleEmpty.footer.display).toBe('block');
        expect(visibleEmpty.footer.rect.height).toBe(0);
        expect(visibleEmpty.layout).toEqual(withFooter.layout);
        expect(visibleEmpty.pixels.equals(withFooter.pixels)).toBe(true);

        await setFooterState(page, 'removed');
        const noFooter = await snapshot(page);
        expect(noFooter.footer).toBeNull();
        expect(noFooter.layout).toEqual(withFooter.layout);
        expect(noFooter.pixels.equals(withFooter.pixels)).toBe(true);
      });
    }
  }

  test('mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await setup(page, { layout: 'plain' });
    const withFooter = await snapshot(page);
    await setFooterState(page, 'visible-empty');
    const visibleEmpty = await snapshot(page);
    expect(visibleEmpty.layout).toEqual(withFooter.layout);
    expect(visibleEmpty.pixels.equals(withFooter.pixels)).toBe(true);
  });
});

test.describe('flow footer - before/after builds', () => {
  test.skip(!BASELINE_URL, 'FOOTER_E2E_BASELINE_URL is not set');

  for (const layout of LAYOUTS) {
    for (const theme of THEMES) {
      test(`${layout} / ${theme}`, async ({ page }) => {
        await setup(page, { baseUrl: BASELINE_URL, layout, theme });
        const before = await snapshot(page);
        expect(before.footer).toBeNull();

        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await setup(page, { layout, theme });
        const after = await snapshot(page);

        expect(after.layout).toEqual(before.layout);
        expect(after.pixels.equals(before.pixels)).toBe(true);
      });
    }
  }
});

test.describe('flow footer - claim banner', () => {
  test.skip(!BANNER_UI_DIST, 'FOOTER_E2E_UI_DIST is not set');

  for (const layout of LAYOUTS) {
    for (const theme of THEMES) {
      test(`${layout} / ${theme}`, async ({ page }) => {
        await setup(page, { layout, theme, uiDist: BANNER_UI_DIST });
        const plain = await measure(page);

        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await setup(page, {
          layout,
          theme,
          uiDist: BANNER_UI_DIST,
          footer: BANNER_FOOTER,
        });
        await waitForBanner(page);
        await page.waitForTimeout(300);
        const withBanner = await measure(page);

        const banner = await page.evaluate(() => {
          const sr = document.querySelector('descope-wc').shadowRoot;
          const ele = sr.querySelector('#footer descope-claim-banner');
          const inner = ele.shadowRoot.querySelector('[role="note"]');
          const { x, y, width, height } = ele.getBoundingClientRect();
          const innerStyle = getComputedStyle(inner);
          return {
            rect: { x, y, width, height },
            radius: innerStyle.borderTopLeftRadius,
            background: innerStyle.backgroundColor,
            color: innerStyle.color,
            links: ele.shadowRoot.querySelectorAll('a, button, [href]').length,
          };
        });

        // the card keeps its position and size; the banner sits below it
        expect(withBanner.card).toEqual(plain.card);
        expect(withBanner.button).toEqual(plain.button);
        expect(banner.rect.y).toBeGreaterThanOrEqual(
          plain.card.y + plain.card.height,
        );
        expect(banner.rect.x).toBe(withBanner.root.x);
        expect(banner.rect.width).toBe(withBanner.root.width);
        expect(withBanner.footer.display).toBe('block');
        expect(withBanner.footer.hidden).toBe(false);
        // no horizontal scroll, also at 269px
        expect(withBanner.docWidth).toBe(plain.docWidth);

        // styled by the component, from theme values
        expect(banner.radius).not.toBe('0px');
        expect(banner.background).not.toBe('rgba(0, 0, 0, 0)');
        // informational only: no link or button in the public flow
        expect(banner.links).toBe(0);

        if (layout === 'embedded') {
          // content after the flow moves down by the banner, nothing else
          expect(withBanner.after.y).toBeGreaterThan(plain.after.y);
        }
      });
    }
  }

  test('banner colors follow the theme', async ({ page }) => {
    const colors: Record<string, any> = {};
    for (const theme of THEMES) {
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await setup(page, {
        theme,
        uiDist: BANNER_UI_DIST,
        footer: BANNER_FOOTER,
      });
      await waitForBanner(page);
      colors[theme] = await page.evaluate(() => {
        const ele = document
          .querySelector('descope-wc')
          .shadowRoot.querySelector('descope-claim-banner');
        // resolve any CSS color (incl. color-mix) to sRGB through a canvas
        const ctx = document.createElement('canvas').getContext('2d');
        const toRgb = (color: string) => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
        };
        const luminance = (rgb: number[]) => {
          const [r, g, b] = rgb.map((v) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const contrast = (a: number[], b: number[]) => {
          const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
          return (l1 + 0.05) / (l2 + 0.05);
        };
        const style = (sel: string) =>
          getComputedStyle(ele.shadowRoot.querySelector(sel));
        const background = toRgb(style('[role="note"]').backgroundColor);
        const text = toRgb(style('.content').color);
        return {
          text: text.join(','),
          background: background.join(','),
          textContrast: contrast(text, background),
        };
      });
    }
    expect(colors['light'].text).not.toEqual(colors['dark'].text);
    expect(colors['light'].background).not.toEqual(colors['dark'].background);
    for (const theme of THEMES) {
      // WCAG AA for 14px text
      expect(colors[theme].textContrast).toBeGreaterThanOrEqual(4.5);
    }
  });
});

test.describe('flow footer - compatibility', () => {
  test('old Component UI without the banner: no banner, no error', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    // An old Component UI, whatever version is installed: the loaded DescopeUI
    // has no claim banner
    await page.addInitScript(() => {
      let descopeUI: unknown;
      Object.defineProperty(window, 'DescopeUI', {
        configurable: true,
        get: () => descopeUI,
        set: (value) => {
          descopeUI =
            value &&
            new Proxy(value, {
              get: (target, key) =>
                key === 'descope-claim-banner' ? undefined : target[key],
              has: (target, key) =>
                key !== 'descope-claim-banner' && key in target,
              ownKeys: (target) =>
                Reflect.ownKeys(target).filter(
                  (key) => key !== 'descope-claim-banner',
                ),
            });
        },
      });
    });
    await setup(page, { footer: BANNER_FOOTER, uiDist: DEFAULT_UI_DIST });
    await page.waitForTimeout(500);
    const m = await measure(page);
    expect(m.footer.hidden).toBe(true);
    expect(m.footer.children).toBe(0);
    expect(errors.filter((e) => e.includes('claim-banner'))).toEqual([]);
  });
});
