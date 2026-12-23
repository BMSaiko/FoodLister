import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const env = {
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54999',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'perf-anon-key',
  SUPABASE_SERVICE_ROLE_KEY: 'perf-service-key',
  NEXT_PUBLIC_APP_URL: `http://localhost:${PORT}`,
};

export default defineConfig({
  testDir: './e2e/perf',
  fullyParallel: false,
  workers: 1,
  timeout: 300000,
  reporter: [['list']],
  use: {
    ...devices['Pixel 5'],
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    baseURL: `http://localhost:${PORT}`,
    serviceWorkers: 'block',
  },
  projects: [{ name: 'perf' }],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: Boolean(process.env.PERF_REUSE_SERVER),
    timeout: 600000,
    env,
  },
});
