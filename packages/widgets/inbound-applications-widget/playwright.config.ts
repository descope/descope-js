import { defineConfig, devices } from '@playwright/test';
import { getWidgetTestPorts } from '@descope/e2e-helpers';

export const [componentsPort, widgetPort] = getWidgetTestPorts();

export default defineConfig({
  testDir: './e2e',

  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : undefined,
  timeout: process.env.CI ? 60_000 : 30_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? 'html' : 'line',
  use: {
    baseURL: `http://localhost:${widgetPort}`,

    trace: 'on-first-retry',
  },

  snapshotPathTemplate: `{testDir}/__snapshots__/${
    process.env.CI ? 'ci' : 'local'
  }/{testFileName}-snapshots/{arg}-{projectName}-{platform}{ext}`,

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        browserName: 'chromium',
        screenshot: 'only-on-failure',
      },
    },

    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'],
        browserName: 'firefox',
        screenshot: 'only-on-failure',
      },
    },

    {
      name: 'webkit',
      use: {
        ...devices['Desktop Safari'],
        browserName: 'webkit',
        screenshot: 'only-on-failure',
      },
    },
  ],

  webServer: [
    {
      command: `npx serve node_modules/@descope/web-components-ui/dist -p ${componentsPort} -C --no-port-switching`,
      url: `http://localhost:${componentsPort}/umd/index.js`,
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
    },
    {
      command: `npx serve build -l ${widgetPort} --no-port-switching`,
      url: `http://localhost:${widgetPort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
    },
  ],
});
