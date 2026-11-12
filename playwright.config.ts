import { defineConfig } from '@playwright/test';

// A dedicated port so a dev/preview server on 4321 is never mistaken for the test build.
const PORT = 4329;
export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: `http://localhost:${PORT}` },
  webServer: { command: `npm run build && npx astro preview --port ${PORT} --ignore-lock`, url: `http://localhost:${PORT}`, reuseExistingServer: false, timeout: 300000 },
});
