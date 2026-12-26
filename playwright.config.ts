import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4320',
    trace: 'on-first-retry',
    ...(process.env['MARKORA_CHROMIUM_PATH'] ? {
      launchOptions: { executablePath: process.env['MARKORA_CHROMIUM_PATH'] },
    } : {}),
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: process.env['MARKORA_PRODUCTION_E2E']
      ? 'npm run build && python3 -m http.server 4320 --bind 127.0.0.1 --directory dist/markora/browser'
      : 'npx ng serve --host 127.0.0.1 --port 4320',
    url: 'http://127.0.0.1:4320',
    reuseExistingServer: !process.env['CI'],
    timeout: 120000,
  },
});
