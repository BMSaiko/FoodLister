/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';

const inserts: Array<{ table: string; payload: any }> = [];

const client = () => ({
  from: (table: string) => {
    const chain: any = {};
    chain.select = () => chain;
    chain.eq = () => chain;
    chain.insert = (payload: any) => {
      inserts.push({ table, payload });
      return chain;
    };
    chain.single = async () =>
      table === 'profiles'
        ? { data: { display_name: 'Bruno' }, error: null }
        : { data: { id: 'r1', ...inserts[inserts.length - 1].payload }, error: null };
    return chain;
  },
});

jest.mock('@/libs/supabase/server', () => ({
  requireUser: jest.fn(async () => ({ ok: true, user: { id: 'user-a' }, supabase: client() })),
  getServerClient: jest.fn(async () => null),
  getPublicServerClient: jest.fn(async () => null),
}));
jest.mock('@/libs/cache', () => ({
  cacheOrSet: jest.fn(async (_key: string, fn: any) => fn()),
  cacheInvalidatePrefix: jest.fn(),
}));

import { POST } from '@/app/api/restaurants/route';

const post = async (body: unknown) => {
  const request = new NextRequest('http://localhost/api/restaurants', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json' },
  });
  const response = await POST(request as any);
  return { status: response.status, json: await response.json() };
};

const restaurantInserts = () => inserts.filter((i) => i.table === 'restaurants');

describe('POST /api/restaurants: localização obrigatória', () => {
  beforeEach(() => {
    inserts.length = 0;
  });

  it('recusa criação sem localização com 400', async () => {
    const { status, json } = await post({ name: 'Tasca' });
    expect(status).toBe(400);
    expect(json.code).toBe('VALIDATION_ERROR');
    expect(restaurantInserts()).toHaveLength(0);
  });

  it('recusa localização só com espaços com 400', async () => {
    const { status, json } = await post({ name: 'Tasca', location: '   ' });
    expect(status).toBe(400);
    expect(json.code).toBe('VALIDATION_ERROR');
    expect(restaurantInserts()).toHaveLength(0);
  });

  it('aceita criação com localização', async () => {
    const { status } = await post({ name: 'Tasca', location: 'Lisboa' });
    expect(status).toBe(201);
    expect(restaurantInserts()).toHaveLength(1);
  });
});