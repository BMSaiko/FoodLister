import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const run = (command, args, options = {}) =>
  execFileSync(command, args, { stdio: 'inherit', ...options });

run('supabase', ['db', 'reset', '--local']);

run('docker', ['exec', '-i', 'supabase_db_foodlister', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q'], {
  input: readFileSync('supabase/e2e/seed.sql'),
  stdio: ['pipe', 'inherit', 'inherit'],
});

const status = Object.fromEntries(
  [...execFileSync('supabase', ['status', '-o', 'env'], { encoding: 'utf8' }).matchAll(/^(\w+)="(.*)"$/gm)].map(
    ([, key, value]) => [key, value],
  ),
);

const env = {
  ...process.env,
  CI: 'true',
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
  E2E_EMAIL: 'e2e.user@example.test',
  E2E_PASSWORD: 'e2e-local-password',
  E2E_ADMIN_EMAIL: 'e2e.admin@example.test',
  E2E_ADMIN_PASSWORD: 'e2e-local-password',
};

run('npm', ['run', 'build'], { env });
run('npx', ['--no-install', 'playwright', 'test', '--project=chromium', ...process.argv.slice(2)], { env });
