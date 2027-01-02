import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { AuthProvider } from '@/contexts/AuthContext';
import QueryProvider from '@/components/layouts/QueryProvider';
import { useApiClient } from '@/hooks/auth/useApiClient';
import { useViewerId } from '@/hooks/auth/useViewerId';
import { fetchJson } from '@/libs/query/fetcher';
import { queryKeys } from '@/libs/query/keys';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

let currentUser: { id: string } | null = null;
let listener: (event: string, session: unknown) => Promise<void> | void = () => {};
const session = () => (currentUser ? { user: currentUser, access_token: `tok-${currentUser.id}` } : null);
const supabaseMock = {
  auth: {
    getUser: jest.fn(async () => ({ data: { user: currentUser } })),
    getSession: jest.fn(async () => ({ data: { session: session() } })),
    onAuthStateChange: jest.fn((cb: typeof listener) => {
      listener = cb;
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    }),
  },
};
jest.mock('@/libs/supabase/client', () => ({ getClient: () => supabaseMock }));
jest.mock('@/libs/verification', () => ({ checkVerificationStatus: jest.fn(async () => null), sendVerificationEmail: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

let client: QueryClient;
let status = 200;
let hold: Promise<void> | null = null;
const calls: string[] = [];
const seen: string[] = [];

function Personal() {
  const viewer = useViewerId();
  const { get } = useApiClient();
  const signedIn = viewer !== undefined && viewer !== 'anon';
  const { data } = useQuery({
    queryKey: queryKeys.viewer(viewer ?? '', 'profile', 'me'),
    queryFn: ({ signal }) => fetchJson<{ owner: string }>('/api/users/me', { signal, request: get }),
    enabled: signedIn,
  });
  seen.push(`${viewer}:${data?.owner ?? 'none'}`);
  return <p data-testid="personal">{data?.owner ?? 'none'}</p>;
}

function Public() {
  client = useQueryClient();
  const { data } = useQuery({ queryKey: queryKeys.public('cuisines'), queryFn: ({ signal }) => fetchJson<{ owner: string }>('/api/cuisines', { signal }) });
  return <p data-testid="public">{data ? 'ready' : 'none'}</p>;
}

const tree = <AuthProvider><QueryProvider><Personal /><Public /></QueryProvider></AuthProvider>;
const emit = async (event: string, id: string | null) => {
  currentUser = id ? { id } : null;
  await act(async () => { await listener(event, session()); });
};
const show = (text: string) => waitFor(() => expect(screen.getByTestId('personal')).toHaveTextContent(text));
const count = (url: string) => calls.filter(call => call === url).length;

beforeEach(() => {
  currentUser = null;
  status = 200;
  hold = null;
  calls.length = 0;
  seen.length = 0;
  global.fetch = jest.fn(async (url: string, init: { headers?: Record<string, string> }) => {
    const owner = init.headers?.Authorization?.replace('Bearer tok-', '') ?? 'public';
    const code = status;
    calls.push(url);
    if (hold) await hold;
    return { ok: code === 200, status: code, json: async () => ({ owner }) };
  }) as unknown as typeof fetch;
});

const mixed = () => seen.filter(entry => {
  const [viewer, owner] = entry.split(':');
  return owner !== 'none' && owner !== viewer;
});

describe('QueryProvider', () => {
  it('does not repeat public requests when the session resolves', async () => {
    currentUser = { id: 'A' };
    render(tree);
    await show('A');
    expect(count('/api/cuisines')).toBe(1);
  });

  it('never shows data of A to B, and refreshes screens that stay mounted', async () => {
    currentUser = { id: 'A' };
    render(tree);
    await show('A');
    await emit('SIGNED_IN', 'B');
    await show('B');
    expect(mixed()).toEqual([]);
    expect(count('/api/users/me')).toBe(2);
    await waitFor(() => expect(count('/api/cuisines')).toBe(2));
    await waitFor(() => expect(screen.getByTestId('public')).toHaveTextContent('ready'));
    expect(JSON.stringify(client.getQueryCache().getAll().map(q => q.queryKey))).not.toContain('"A"');
  });

  it('empties the cache on SIGNED_OUT from another tab, and from anonymous to A', async () => {
    currentUser = { id: 'A' };
    render(tree);
    await show('A');
    await emit('SIGNED_OUT', null);
    await show('none');
    expect(client.getQueryCache().findAll({ predicate: q => q.queryKey.includes('A') })).toEqual([]);
    await emit('SIGNED_IN', 'A');
    await show('A');
    expect(count('/api/users/me')).toBe(2);
  });

  it('drops a request of A that answers after sign out', async () => {
    currentUser = { id: 'A' };
    let release: () => void = () => {};
    hold = new Promise(resolve => { release = resolve; });
    render(tree);
    await waitFor(() => expect(count('/api/users/me')).toBe(1));
    await emit('SIGNED_OUT', null);
    await emit('SIGNED_IN', 'B');
    hold = null;
    await act(async () => { release(); });
    await show('B');
    expect(mixed()).toEqual([]);
    expect(JSON.stringify(client.getQueryCache().getAll().map(q => q.state.data))).not.toContain('"A"');
  });

  it('an expired session clears the cache once and does not loop', async () => {
    currentUser = { id: 'A' };
    render(tree);
    await show('A');
    status = 401;
    await act(async () => { await client.invalidateQueries({ queryKey: queryKeys.viewer('A', 'profile') }); });
    await show('none');
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 50)); });
    expect(count('/api/users/me')).toBe(2);
    expect(client.getQueryCache().findAll({ predicate: q => q.queryKey.includes('A') })).toEqual([]);
  });
});
