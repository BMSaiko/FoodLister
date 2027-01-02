import { spawn, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';

export const PORT = Number(process.env.PWA_E2E_PORT ?? 3200);
export const ORIGIN = `http://localhost:${PORT}`;

export interface TestServer {
  stop: () => Promise<void>;
}

async function waitForServer() {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    try {
      if ((await fetch(`${ORIGIN}/health.json`)).ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Server did not start');
}

function killGroup(child: ChildProcess) {
  return new Promise<void>(resolve => {
    if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) return resolve();
    child.once('exit', () => resolve());
    process.kill(-child.pid, 'SIGKILL');
  });
}

export async function startApp(env: Record<string, string> = {}): Promise<TestServer> {
  const child = spawn(path.resolve('node_modules/.bin/next'), ['start', '-p', String(PORT)], {
    env: { ...process.env, ...env },
    stdio: 'ignore',
    detached: true,
  });
  await waitForServer();
  return { stop: () => killGroup(child) };
}

export async function startLegacyApp(): Promise<TestServer> {
  const fixture = (name: string) => readFileSync(path.resolve('e2e/fixtures', name));
  const server = createServer((request, response) => {
    const url = request.url ?? '/';
    const script = url.startsWith('/sw.js')
      ? fixture('legacy-sw.js.txt')
      : url.startsWith('/workbox-')
        ? fixture('legacy-workbox.js.txt')
        : null;
    response.setHeader('Content-Type', script ? 'application/javascript' : url === '/health.json' ? 'application/json' : 'text/html');
    response.end(script ?? (url === '/health.json' ? '{}' : '<!doctype html><title>legacy</title>'));
  });
  await new Promise<void>(resolve => server.listen(PORT, resolve));
  return {
    stop: () =>
      new Promise<void>(resolve => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}
