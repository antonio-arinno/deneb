import { defineConfig } from '@playwright/test';

const browserExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: {
    baseURL: process.env.DENEB_E2E_BASE_URL ?? 'http://localhost:4200',
    browserName: 'chromium',
    launchOptions: browserExecutable ? { executablePath: browserExecutable } : {},
    screenshot: 'only-on-failure',
    trace: 'off',
  },
  webServer: {
    command: 'npm start -- --host localhost --port 4200',
    url: 'http://localhost:4200/auth/login',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
