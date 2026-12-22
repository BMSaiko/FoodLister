import { GET } from '@/app/api/users/[id]/restaurants/route';

let viewer: { id: string } | null = null;

const query = (result: unknown) => {
  const chain: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'order', 'range']) chain[method] = () => chain;
  chain.single = async () => result;
  chain.then = (resolve: (value: unknown) => unknown) => resolve({ data: [], error: null });
  return chain;
};

const client = {
  from: (table: string) => query(table === 'profiles' ? { data: { user_id: 'A', public_profile: true }, error: null } : null),
};

jest.mock('@/libs/supabase/server', () => ({
  getServerClient: jest.fn(async () => client),
  getPublicServerClient: jest.fn(async () => client),
  getAuthUserResult: jest.fn(async () => ({ data: { user: viewer }, error: null })),
}));

jest.mock('next/server', () => {
  class NextResponse {
    headers: Map<string, string>;
    status: number;
    constructor(_body?: unknown, init?: { status?: number; headers?: Record<string, string> }) {
      this.headers = new Map(Object.entries(init?.headers ?? {}));
      this.status = init?.status ?? 200;
    }
    static json(body: unknown, init?: { status?: number; headers?: Record<string, string> }) {
      return new NextResponse(body, init);
    }
  }
  return { NextResponse, NextRequest: class {} };
});

const call = async () => {
  const response = await GET({ url: 'http://localhost/api/users/A/restaurants' } as never, { params: Promise.resolve({ id: 'A' }) });
  return (response as unknown as { headers: Map<string, string> }).headers.get('Cache-Control');
};

describe('GET /api/users/[id]/restaurants cache policy', () => {
  it('is private when there is a session', async () => {
    viewer = { id: 'A' };
    expect(await call()).toBe('private, no-store');
  });

  it('keeps the public header without a session', async () => {
    viewer = null;
    expect(await call()).toBe('public, max-age=300, stale-while-revalidate=600');
  });
});
