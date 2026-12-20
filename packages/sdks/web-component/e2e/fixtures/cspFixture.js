import * as pw from '@playwright/test';

const cspErrorPatterns = [/^Refused to/];
const cspIgnoreBrowsers = ['webkit'];

const isMessageMatchPatterns = (message, patterns) => {
  return patterns.some((pattern) => pattern.test(message));
};

const getIsCspError = (message, browserName, cspIgnore) =>
  !cspIgnoreBrowsers.includes(browserName) &&
  message.type() === 'error' &&
  isMessageMatchPatterns(message.text(), cspErrorPatterns) &&
  !isMessageMatchPatterns(message.text(), cspIgnore);

// we are overriding the default test runner to add a check for console errors
// if any console errors are detected, the test will fail
// a spec can set `test.use({ cspIgnore: [/.../] })` for a known CSP error it accepts
const test = pw.test.extend({
  cspIgnore: [[], { option: true }],
  page: async ({ page, browserName, cspIgnore }, use) => {
    let isCspError = false;

    page.on('console', (message) => {
      if (getIsCspError(message, browserName, cspIgnore)) {
        isCspError = true;
      }
    });
    await use(page);

    if (isCspError)
      throw new Error(`CSP errors detected.  See console output for details.`);
  },
});

export { test };
