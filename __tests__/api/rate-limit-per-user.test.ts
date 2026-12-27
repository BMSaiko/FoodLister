/**
 * @jest-environment node
 */
import { NextRequest, NextResponse } from 'next/server';

let currentUser = 'user-a';

jest.mock('@/libs/supabase/server', () => ({
  requireUser: jest.fn(async () => ({ ok: true, user: { id: currentUser } })),
  getServerClient: jest.fn(async () => ({
    auth: { getUser: async () => ({ data: { user: { id: currentUser } }, error: null }) },
  })),
  getPublicServerClient: jest.fn(async () => null),
  getAuthUserResult: jest.fn(async () => ({ data: { user: { id: currentUser } }, error: null })),
}));

const routes = [
  { name: 'upload POST', load: () => import('@/app/api/upload/route'), method: 'POST', path: 'upload', limit: 10 },
  { name: 'reviews POST', load: () => import('@/app/api/reviews/route'), method: 'POST', path: 'reviews', limit: 10 },
  { name: 'scheduled meals GET', load: () => import('@/app/api/meals/scheduled/route'), method: 'GET', path: 'meals/scheduled', limit: 30 },
  { name: 'participants POST', load: () => import('@/app/api/meals/participants/route'), method: 'POST', path: 'meals/participants', limit: 20 },
  { name: 'participants DELETE', load: () => import('@/app/api/meals/participants/route'), method: 'DELETE', path: 'meals/participants', limit: 10 },
] as const;

describe.each(routes)('$name rate limit', ({ load, method, path, limit }) => {
  const call = async (user: string, ip: string) => {
    currentUser = user;
    const handlers = (await load()) as unknown as Record<string, (req: NextRequest) => Promise<NextResponse>>;
    const request = new NextRequest(`http://localhost/api/${path}`, {
      method,
      headers: { 'x-forwarded-for': ip, 'content-type': 'text/plain' },
    });
    return (await handlers[method](request)).status;
  };

  beforeAll(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('counts per user, whatever the IP', async () => {
    for (let i = 0; i < limit; i++) {
      expect(await call('user-a', '10.0.0.1')).not.toBe(429);
    }
    expect(await call('user-a', '10.0.0.2')).toBe(429);
    expect(await call('user-b', '10.0.0.1')).not.toBe(429);
  });
});
