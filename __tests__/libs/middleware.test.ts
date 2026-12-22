/** @jest-environment node */
import { NextRequest } from 'next/server';

const getUser = jest.fn();
const maybeSingle = jest.fn();
const createServerClient = jest.fn(() => ({
  auth: { getUser },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
}));

jest.mock('@supabase/ssr', () => ({ createServerClient: (...a: unknown[]) => (createServerClient as any)(...a) }));

import { middleware, config } from '../../middleware';

const req = (path: string, method = 'GET', origin?: string) =>
  new NextRequest(`http://localhost${path}`, { method, headers: origin ? { origin } : {} });

beforeEach(() => {
  jest.clearAllMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://sb';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'anon';
});

describe('middleware', () => {
  it('matcher só cobre /admin e /api', () => {
    expect(config.matcher).toEqual(['/admin/:path*', '/api/:path*']);
  });

  it('admin sem sessão → redirect para signin', async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const res = await middleware(req('/admin/users'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toContain('/auth/signin');
  });

  it('não-admin → /unauthorized', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    maybeSingle.mockResolvedValue({ data: { is_admin: false }, error: null });
    const res = await middleware(req('/admin'));
    expect(res.headers.get('location')).toContain('/unauthorized');
  });

  it('admin passa', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
    maybeSingle.mockResolvedValue({ data: { is_admin: true }, error: null });
    const res = await middleware(req('/admin'));
    expect(res.status).toBe(200);
  });

  it('/api does not touch Supabase', async () => {
    await middleware(req('/api/restaurants'));
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it.each(['https://food-lister.vercel.app', 'https://preview.example.com'])('/api allows %s', async (origin) => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://preview.example.com/';
    const res = await middleware(req('/api/restaurants', 'GET', origin));
    expect(res.headers.get('access-control-allow-origin')).toBe(origin);
    expect(res.headers.get('vary')).toContain('Origin');
  });

  it.each(['https://evil.com', 'null', undefined])('/api sends no allow-origin for %s', async (origin) => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    const res = await middleware(req('/api/restaurants', 'OPTIONS', origin));
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('/api tolerates a malformed app URL', async () => {
    process.env.NEXT_PUBLIC_APP_URL = 'not a url';
    const res = await middleware(req('/api/restaurants', 'GET', 'https://food-lister.vercel.app'));
    expect(res.headers.get('access-control-allow-origin')).toBe('https://food-lister.vercel.app');
  });

  it('preflight OPTIONS em /api → 204', async () => {
    const res = await middleware(req('/api/restaurants', 'OPTIONS'));
    expect(res.status).toBe(204);
  });
});
