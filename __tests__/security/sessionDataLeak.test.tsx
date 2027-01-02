import React from 'react';
import { render, screen, act, waitFor, cleanup } from '@testing-library/react';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import QueryProvider from '@/components/layouts/QueryProvider';
import { useUserProfile } from '@/hooks/users/useUserProfile';
import { viewerOf } from '@/libs/query/keys';
import { useApiClient } from '@/hooks/auth/useApiClient';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

let currentUser: { id: string } | null = null;
let listener: (event: string, session: unknown) => Promise<void> | void = () => {};
let signOutError: Error | null = null;

const session = () => (currentUser ? { user: currentUser, access_token: `tok-${currentUser.id}` } : null);

const supabaseMock = {
  auth: {
    getUser: jest.fn(async () => ({ data: { user: currentUser } })),
    getSession: jest.fn(async () => ({ data: { session: session() } })),
    onAuthStateChange: jest.fn((cb: typeof listener) => {
      listener = cb;
      return { data: { subscription: { unsubscribe: jest.fn() } } };
    }),
    signOut: jest.fn(async () => {
      if (signOutError) return { error: signOutError };
      currentUser = null;
      await listener('SIGNED_OUT', null);
      return { error: null };
    }),
  },
};

jest.mock('@/libs/supabase/client', () => ({ getClient: () => supabaseMock }));
jest.mock('@/libs/verification', () => ({
  checkVerificationStatus: jest.fn(() => Promise.resolve(null)),
  sendVerificationEmail: jest.fn(),
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn(), info: jest.fn() } }));

const PHONE = '900000000';
const preferences = {
  foodlister_lang: 'en',
  'foodlister:directions-app': 'waze',
  'fl:release-seen': '0.4.2',
};

let status = 200;
let gate: Promise<void> | null = null;
const tokens: string[] = [];

const fetchMock = jest.fn(async (url: string, init: { headers: Record<string, string> }) => {
  const token = init.headers.Authorization.replace('Bearer ', '');
  tokens.push(token);
  const code = status;
  if (gate) await gate;
  const own = url.startsWith(`/api/users/${token.replace('tok-', '')}`);
  return {
    ok: code === 200,
    status: code,
    json: async () => ({ id: 'A', name: 'Ana', accessLevel: own ? 'OWNER' : 'PUBLIC', ...(own ? { phoneNumber: PHONE } : {}) }),
  };
});

let client: QueryClient;
let auth: ReturnType<typeof useAuth>;
let api: ReturnType<typeof useApiClient>;

function Profile() {
  const { profile } = useUserProfile('A');
  return <p data-testid="phone">{profile?.phoneNumber ?? (profile ? 'public' : 'none')}</p>;
}

function Harness({ show }: { show: boolean }) {
  client = useQueryClient();
  auth = useAuth();
  api = useApiClient();
  return show ? <Profile /> : null;
}

const tree = (show: boolean) => (
  <AuthProvider>
    <QueryProvider>
      <Harness show={show} />
    </QueryProvider>
  </AuthProvider>
);

const personal = () => client.getQueryCache().getAll()
  .filter(query => viewerOf(query.queryKey) !== null && query.state.data !== undefined);
const userKeys = () => personal().map(query => query.queryHash);
const stored = () => JSON.stringify(personal().map(query => query.state.data)) + JSON.stringify({ ...localStorage });
const expectPreferences = () => {
  for (const [key, value] of Object.entries(preferences)) expect(localStorage.getItem(key)).toBe(value);
};
const ready = () => waitFor(() => expect(auth.loading).toBe(false));
const emit = async (event: string, id: string | null) => {
  currentUser = id ? { id } : null;
  await act(async () => { await listener(event, session()); });
};

async function ownerVisit() {
  currentUser = { id: 'A' };
  const view = render(tree(true));
  await waitFor(() => expect(screen.getByTestId('phone')).toHaveTextContent(PHONE));
  expect(stored()).toContain(PHONE);
  return view;
}

async function visitAsB() {
  await emit('SIGNED_IN', 'B');
  render(tree(true));
  await waitFor(() => expect(screen.getByTestId('phone')).not.toHaveTextContent('none'));
  expect(screen.getByTestId('phone')).toHaveTextContent('public');
}

beforeEach(() => {
  localStorage.clear();
  for (const [key, value] of Object.entries(preferences)) localStorage.setItem(key, value);
  currentUser = null;
  signOutError = null;
  status = 200;
  gate = null;
  tokens.length = 0;
  fetchMock.mockClear();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe('session data does not survive an identity change', () => {
  it('A opens own profile, signs out, B does not receive the phone of A', async () => {
    const view = await ownerVisit();
    view.rerender(tree(false));
    await act(async () => { await auth.signOut(); });
    expect(userKeys()).toEqual([]);
    expectPreferences();
    await emit('SIGNED_IN', 'B');
    view.rerender(tree(true));
    await waitFor(() => expect(screen.getByTestId('phone')).toHaveTextContent('public'));
  });

  it('SIGNED_OUT from another tab clears the data', async () => {
    const view = await ownerVisit();
    await emit('SIGNED_OUT', null);
    expect(userKeys()).toEqual([]);
    expect(screen.getByTestId('phone')).toHaveTextContent('none');
    expectPreferences();
    view.unmount();
  });

  it('a 401 clears the data and keeps preferences', async () => {
    await ownerVisit();
    status = 401;
    await act(async () => { await api.get('/api/anything').catch(() => {}); });
    expect(userKeys()).toEqual([]);
    expectPreferences();
  });

  it('a direct switch from A to B clears the data on screen and in storage', async () => {
    await ownerVisit();
    await emit('SIGNED_IN', 'B');
    await waitFor(() => expect(screen.getByTestId('phone')).toHaveTextContent('public'));
    expect(stored()).not.toContain(PHONE);
    expectPreferences();
  });

  it('clears the data even when Supabase sign out fails, and returns the error', async () => {
    const view = await ownerVisit();
    view.rerender(tree(false));
    signOutError = new Error('network');
    let result: { error: unknown } | undefined;
    await act(async () => { result = await auth.signOut(); });
    expect(result?.error).toBe(signOutError);
    expect(userKeys()).toEqual([]);
    expectPreferences();
  });

  it('still signs out when storage throws', async () => {
    const view = await ownerVisit();
    view.rerender(tree(false));
    const spy = jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });
    let result: { error: unknown } | undefined;
    await act(async () => { result = await auth.signOut(); });
    spy.mockRestore();
    expect(result?.error).toBeNull();
  });

  it.each([['as B', 'B'], ['signed out', null]])('cache of A is not shown when the app starts %s', async (_label, id) => {
    await ownerVisit();
    cleanup();
    currentUser = id ? { id } : null;
    render(tree(false));
    await ready();
    expect(stored()).not.toContain(PHONE);
    expectPreferences();
  });

  it('removes entries written before keys carried the viewer', async () => {
    localStorage.setItem('user_profile_A', JSON.stringify({ data: { phoneNumber: PHONE }, timestamp: Date.now(), ttl: 300000 }));
    currentUser = { id: 'B' };
    render(tree(true));
    await waitFor(() => expect(screen.getByTestId('phone')).toHaveTextContent('public'));
    expect(stored()).not.toContain(PHONE);
  });

  it('a request of A that answers after sign out writes nothing and B gets its own request', async () => {
    currentUser = { id: 'A' };
    let release: () => void = () => {};
    gate = new Promise<void>(resolve => { release = resolve; });
    const view = render(tree(true));
    await waitFor(() => expect(tokens).toEqual(['tok-A']));
    view.rerender(tree(false));
    await act(async () => { await auth.signOut(); });
    gate = null;
    await emit('SIGNED_IN', 'B');
    view.rerender(tree(true));
    await waitFor(() => expect(screen.getByTestId('phone')).toHaveTextContent('public'));
    await act(async () => { release(); });
    expect(screen.getByTestId('phone')).toHaveTextContent('public');
    expect(stored()).not.toContain(PHONE);
    expect(tokens).toEqual(['tok-A', 'tok-B']);
  });

  it('a screen that stays mounted uses the token of B after the switch', async () => {
    currentUser = { id: 'A' };
    render(tree(false));
    await ready();
    await act(async () => { await api.get('/api/anything'); });
    await emit('SIGNED_IN', 'B');
    await act(async () => { await api.get('/api/anything'); });
    expect(tokens).toEqual(['tok-A', 'tok-B']);
  });

  it('TOKEN_REFRESHED and SIGNED_IN of the same user keep the cache and repeat nothing', async () => {
    await ownerVisit();
    const keys = userKeys();
    expect(keys).toHaveLength(1);
    const calls = fetchMock.mock.calls.length;
    await emit('TOKEN_REFRESHED', 'A');
    await emit('SIGNED_IN', 'A');
    expect(userKeys()).toEqual(keys);
    expect(fetchMock.mock.calls.length).toBe(calls);
  });
});
