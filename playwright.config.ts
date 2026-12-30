import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  // Temporarily defer dedicated audio tests at Pete's request (2026-12-30).
  testIgnore: ['**/sound.spec.ts'],
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:4174/out-for-berries/', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'phone-chromium', use: { ...devices['Pixel 7'], launchOptions: { args: ['--mute-audio'] } } },
    { name: 'phone-webkit', use: { ...devices['iPhone 13'] } },
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'], launchOptions: { firefoxUserPrefs: { 'media.volume_scale': '0.0' } } } },
  ],
  webServer: { command: 'npm run preview', url: 'http://127.0.0.1:4174/out-for-berries/', reuseExistingServer: !process.env.CI, timeout: 60000 },
});
