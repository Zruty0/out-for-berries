import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.', testMatch: 'split-rocks.spec.ts', workers: 1, reporter: 'list',
  outputDir: '../.local/art-results',
  use: { browserName: 'chromium', launchOptions: { args: ['--mute-audio'] } },
});
