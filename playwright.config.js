import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  outputDir: '.local/playwright-results',
  forbidOnly: true,
  globalSetup: './e2e/start-app.js',
  use: { baseURL: 'http://127.0.0.1:3197' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
});
