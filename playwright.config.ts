import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:8086',
  },
  webServer: {
    command: 'python3 serve.py',
    url: 'http://127.0.0.1:8086/board.html',
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});
