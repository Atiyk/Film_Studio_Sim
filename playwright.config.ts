import { defineConfig, devices } from '@playwright/test';

// Tests run against the production build, so service worker, worker bundle and fonts are the real ones.
export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4174', trace: 'off', serviceWorkers: 'block', actionTimeout: 6_000 },
  webServer: { command: 'npx vite build && npx vite preview --port 4174 --host 127.0.0.1', url: 'http://127.0.0.1:4174', reuseExistingServer: !process.env.CI, timeout: 60_000 },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } } },
  ],
});
