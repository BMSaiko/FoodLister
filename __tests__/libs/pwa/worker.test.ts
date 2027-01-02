/**
 * @jest-environment node
 */
import { classifyRequest } from '@/libs/pwa/classify';
import { disabledWorkerSource, workerSource } from '@/libs/pwa/worker-source';

const origin = 'https://app.test';
const request = (path: string, mode = 'cors', method = 'GET') => ({ url: new URL(path, origin).href, mode, method });

describe('classifyRequest', () => {
  it.each([
    ['/', 'navigate', 'navigation'],
    ['/lists/1', 'navigate', 'navigation'],
    ['/_next/static/chunks/a.js', 'cors', 'static'],
    ['/offline.css', 'no-cors', 'offline-asset'],
  ])('handles %s (%s)', (path, mode, kind) => {
    expect(classifyRequest(request(path, mode), origin)).toBe(kind);
  });

  it.each([
    '/api/restaurants',
    '/restaurants?_rsc=abc',
    '/_next/image?url=x',
    '/health.json',
    '/manifest.json',
    'https://x.supabase.co/rest/v1/lists',
    'https://res.cloudinary.com/a.jpg',
    'https://other.test/_next/static/a.js',
  ])('ignores %s', path => {
    expect(classifyRequest(request(path), origin)).toBe('ignore');
  });

  it('ignores writes, including form navigations', () => {
    expect(classifyRequest(request('/lists', 'navigate', 'POST'), origin)).toBe('ignore');
  });
});

describe('worker sources', () => {
  it('generates scripts that parse and carry the build id', () => {
    const source = workerSource('abc123');
    expect(() => new Function(source)).not.toThrow();
    expect(source).toContain('"abc123"');
    expect(() => new Function(disabledWorkerSource())).not.toThrow();
  });

  it('never skips waiting on a plain update', () => {
    const calls = workerSource('abc').split('skipWaiting()').length - 1;
    expect(calls).toBe(2);
  });
});
