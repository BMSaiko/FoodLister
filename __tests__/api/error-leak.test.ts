/** @jest-environment node */
import { NextRequest } from 'next/server';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';

const requireAdmin = jest.fn();
const createAdminClient = jest.fn();
jest.mock('@/libs/supabase/server', () => ({ requireAdmin: (...a: unknown[]) => requireAdmin(...a) }));
jest.mock('@/libs/supabase/admin', () => ({ createAdminClient: () => createAdminClient() }));

import { GET } from '@/app/api/admin/users/route';

const secret = 'column profiles.secret_col does not exist';

const failingClient = () => {
  const chain: any = {
    select: () => chain,
    order: () => chain,
    range: () => chain,
    ilike: () => chain,
    then: (resolve: any) => resolve({ data: null, count: null, error: { message: secret, hint: 'public.profiles' } }),
  };
  return { from: () => chain };
};

const call = () => GET(new NextRequest('http://localhost/api/admin/users'));

const routeFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return routeFiles(path);
    return name === 'route.ts' ? [path] : [];
  });

beforeEach(() => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  requireAdmin.mockResolvedValue({ ok: true });
});

describe('error responses', () => {
  it.each([
    ['query error', failingClient],
    ['thrown error', () => ({ from: () => { throw new Error(secret); } })],
    ['missing service role', () => null],
  ])('are generic on %s', async (_name, client) => {
    createAdminClient.mockImplementation(client as any);
    const res = await call();
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Internal server error' });
    expect(console.error).toHaveBeenCalled();
  });

  it('no API route puts internal error text in a response', () => {
    const leak = /NextResponse\.json\(\s*\{[^}]*?(\.message\b|\bdetails:|SUPABASE_SERVICE_ROLE_KEY)/;
    const offenders = routeFiles(join(process.cwd(), 'app/api')).filter((file) => leak.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
