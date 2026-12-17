import { defineConfig, devices } from '@playwright/test';

// Specs that talk to a real local backend. Build the bundle first (`pnpm build`),
// and see e2e/liveConditions.live.spec.ts for the env vars.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.live.spec.ts',
  retries: 0,
  workers: 1,
  reporter: 'line',
  use: {
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], browserName: 'chromium' },
    },
  ],
});
