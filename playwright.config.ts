import { defineConfig } from '@playwright/test';
// Real Chrome on the real GPU: software rendering would score a different shadow. One worker, because the GPU is what is measured.
export default defineConfig({
  testDir: 'e2e', workers: 1, timeout: 60000, reporter: [['list']], outputDir: 'test-results',
  use: { baseURL: 'http://localhost:4173', channel: 'chrome', viewport: { width: 1280, height: 800 }, launchOptions: { args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'].slice(process.platform === 'win32' ? 0 : 1) } },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: true },
});
