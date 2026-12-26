import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  // The first C# run in WebKit can take longer than the default 5 s on a busy CI machine.
  expect: { timeout: 20_000 },
  fullyParallel: true,
  // Every worker runs its own .NET, more would only slow each other down.
  workers: 3,
  // Only offline.spec.ts wants the service worker, elsewhere it would hide the network from the tests.
  use: { baseURL: 'http://localhost:4173', serviceWorkers: 'block', actionTimeout: 15_000 },
  webServer: { command: 'npm run serve', url: 'http://localhost:4173/', reuseExistingServer: true },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
});
