/**
 * @jest-environment node
 */
import { NextRequest, NextResponse } from 'next/server';

const chain = () => {
  const query: Record<string, unknown> = {};
  for (const name of ['from', 'select', 'insert', 'update', 'delete', 'eq']) query[name] = () => query;
  query.single = async () => ({ data: null, error: null });
  return query;
};

const client = () => ({
  ...chain(),
  auth: { getUser: async () => ({ data: { user: { id: 'user-a' } }, error: null }) },
});

jest.mock('@/libs/supabase/server', () => ({
  requireUser: jest.fn(async () => ({ ok: true, user: { id: 'user-a' }, supabase: client() })),
  getServerClient: jest.fn(async () => client()),
  getPublicServerClient: jest.fn(async () => null),
}));

jest.mock('@/utils/googleMapsExtractor', () => ({
  OSMService: {
    reverseGeocode: jest.fn(async () => 'street'),
    forwardGeocode: jest.fn(async () => null),
  },
}));

type Handler = (request: NextRequest, context: unknown) => Promise<NextResponse>;

const context = { params: Promise.resolve({ id: 'abc' }) };

const cases = [
  { name: 'review POST', load: () => import('@/app/api/reviews/route'), method: 'POST', max: 1000, body: {} },
  { name: 'review PUT', load: () => import('@/app/api/reviews/[id]/route'), method: 'PUT', max: 1000, body: { rating: 4 } },
  { name: 'comment POST', load: () => import('@/app/api/lists/[id]/comments/route'), method: 'POST', max: 2000, body: {} },
  { name: 'comment PUT', load: () => import('@/app/api/lists/[id]/comments/route'), method: 'PUT', max: 2000, body: { commentId: 'c1' } },
] as const;

describe.each(cases)('$name text limit', ({ load, method, max, body }) => {
  beforeAll(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  const call = async (length: number) => {
    const handlers = (await load()) as unknown as Record<string, Handler>;
    const request = new NextRequest('http://localhost/api/x', {
      method,
      body: JSON.stringify({ ...body, comment: 'a'.repeat(length) }),
      headers: { 'content-type': 'application/json' },
    });
    const response = await handlers[method](request, context);
    return { status: response.status, json: await response.json() };
  };

  it('rejects text over the cap', async () => {
    const { status, json } = await call(max + 1);
    expect(status).toBe(400);
    expect(json.code).toBe('TEXT_TOO_LONG');
    expect(json.error).toContain(String(max));
  });

  it('lets text at the cap through', async () => {
    expect((await call(max)).json.code).not.toBe('TEXT_TOO_LONG');
  });
});

describe('geocode rate limit', () => {
  const call = async (ip: string) => {
    const { GET } = await import('@/app/api/osm/geocode/route');
    const request = new NextRequest('http://localhost/api/osm/geocode?lat=1&lon=2', {
      headers: { 'x-forwarded-for': ip },
    });
    return (await (GET as unknown as Handler)(request, context)).status;
  };

  it('returns 429 after 60 requests a minute from one IP', async () => {
    for (let i = 0; i < 60; i++) expect(await call('10.0.0.1')).toBe(200);
    expect(await call('10.0.0.1')).toBe(429);
    expect(await call('10.0.0.2')).toBe(200);
  });
});
