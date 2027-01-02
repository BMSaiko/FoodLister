import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

process.env.NEXT_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54999';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= 'pwa-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ??= 'pwa-service-key';

export default defineConfig({
  ...base,
  testIgnore: [],
  testMatch: ['pwa.spec.ts', 'offline-queue.spec.ts'],
  fullyParallel: false,
  workers: 1,
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: undefined,
});
