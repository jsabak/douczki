import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
const channel =
  process.env.CHROME_CHANNEL ??
  (existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ||
  existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    ? 'chrome'
    : undefined);
const baseURL = 'http://127.0.0.1:4186';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 20000,
  reporter: 'list',
  use: { baseURL, channel, viewport: { width: 1366, height: 768 }, trace: 'off' },
  globalSetup: './tests/setup.mjs',
});
