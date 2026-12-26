jest.mock('next/server', () => {
  function MockNextResponse(this: any) {}
  (MockNextResponse as any).json = (body: any, init?: { status?: number }) => ({
    status: init?.status || 200,
    json: () => Promise.resolve(body),
  });
  return { NextRequest: class {}, NextResponse: MockNextResponse };
});

const TARGET_ID = 'target-user';
const mockUser = { id: 'user-1', email: 'follower@example.com' };

interface FollowsState {
  existing: { id: string } | null;
  count: number;
  insertError?: { code: string; message: string } | null;
  deleteError?: { code: string; message: string } | null;
}

let followsState: FollowsState = { existing: null, count: 10 };
let currentUser: { id: string; email: string } | null = mockUser;

const makeUserFollowsTable = (state: FollowsState) =>
  jest.fn(() => {
    const chain: any = {};
    let head = false;
    let single = false;
    let op = 'select';
    ['select', 'insert', 'update', 'delete', 'upsert'].forEach(m => {
      chain[m] = jest.fn((...args: any[]) => {
        op = m;
        if (m === 'select' && args[1]?.head) head = true;
        return chain;
      });
    });
    ['eq', 'neq', 'order', 'range', 'in', 'limit'].forEach(m => {
      chain[m] = jest.fn(() => chain);
    });
    chain.maybeSingle = jest.fn(() => {
      single = true;
      return chain;
    });
    chain.single = jest.fn(() => {
      single = true;
      return chain;
    });
    chain.then = (resolve: any, reject: any) => {
      let result: any;
      if (head) result = { count: state.count, error: null };
      else if (single) result = { data: state.existing, error: null };
      else if (op === 'insert') {
        if (state.insertError) result = { data: null, error: state.insertError };
        else {
          state.existing = { id: 'follow-new' };
          state.count += 1;
          result = { data: null, error: null };
        }
      } else if (op === 'delete') {
        if (state.deleteError) result = { data: null, error: state.deleteError };
        else {
          state.existing = null;
          state.count = Math.max(0, state.count - 1);
          result = { data: null, error: null };
        }
      } else result = { data: null, error: null };
      return Promise.resolve(result).then(resolve, reject);
    };
    return chain;
  });

jest.mock('@/libs/supabase/server', () => ({
  getServerClient: jest.fn(async () => ({
    from: jest.fn((table: string) => {
      if (table === 'user_follows') return makeUserFollowsTable(followsState)();
      const chain: any = {};
      ['select', 'insert', 'update', 'delete', 'eq', 'neq', 'order', 'range', 'in', 'limit', 'maybeSingle', 'single'].forEach(m => {
        chain[m] = jest.fn(() => chain);
      });
      chain.then = (resolve: any, reject: any) => Promise.resolve({ data: null, error: null }).then(resolve, reject);
      return chain;
    }),
    auth: { getUser: jest.fn(async () => ({ data: { user: currentUser }, error: null })) },
  })),
}));

const noBodyRequest = (): any => ({
  json: async () => {
    throw new SyntaxError('Unexpected end of JSON input');
  },
});

const bodyRequest = (body: unknown): any => ({
  json: async () => body,
});

const post = async (request: any, id = TARGET_ID) => {
  const { POST } = await import('@/app/api/users/[id]/follow/route');
  return POST(request, { params: Promise.resolve({ id }) } as any);
};

beforeEach(() => {
  jest.clearAllMocks();
  followsState = { existing: null, count: 10 };
  currentUser = mockUser;
});

describe('POST /api/users/[id]/follow', () => {
  it('sem corpo segue o utilizador', async () => {
    const res = await post(noBodyRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ followers: 11, following: true });
    expect(followsState.existing).toEqual({ id: 'follow-new' });
  });

  it('sem corpo deixa de seguir um seguimento existente', async () => {
    followsState = { existing: { id: 'follow-1' }, count: 10 };
    const res = await post(noBodyRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ followers: 9, following: false });
    expect(followsState.existing).toBeNull();
  });

  it('corpo following:true quando já segue não escreve', async () => {
    followsState = { existing: { id: 'follow-1' }, count: 10 };
    const res = await post(bodyRequest({ following: true }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ followers: 10, following: true });
    expect(followsState.existing).toEqual({ id: 'follow-1' });
  });

  it('corpo following:false quando não segue não escreve', async () => {
    const res = await post(bodyRequest({ following: false }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ followers: 10, following: false });
    expect(followsState.existing).toBeNull();
  });

  it('corpo following:true segue', async () => {
    const res = await post(bodyRequest({ following: true }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ followers: 11, following: true });
  });

  it('corpo following:false deixa de seguir', async () => {
    followsState = { existing: { id: 'follow-1' }, count: 10 };
    const res = await post(bodyRequest({ following: false }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ followers: 9, following: false });
  });

  it('corpo não booleano altera como sem corpo', async () => {
    const res = await post(bodyRequest({ following: 'yes' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ followers: 11, following: true });
  });

  it('erro no insert devolve 500', async () => {
    followsState = { existing: null, count: 10, insertError: { code: '42501', message: 'denied' } };
    const res = await post(noBodyRequest());
    expect(res.status).toBe(500);
    expect(followsState.existing).toBeNull();
  });

  it('conflito de unicidade no insert conta como sucesso', async () => {
    followsState = { existing: null, count: 10, insertError: { code: '23505', message: 'duplicate' } };
    const res = await post(noBodyRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ followers: 10, following: true });
  });

  it('erro no delete devolve 500', async () => {
    followsState = { existing: { id: 'follow-1' }, count: 10, deleteError: { code: '42501', message: 'denied' } };
    const res = await post(noBodyRequest());
    expect(res.status).toBe(500);
    expect(followsState.existing).toEqual({ id: 'follow-1' });
  });

  it('sem sessão devolve 401', async () => {
    currentUser = null;
    const res = await post(noBodyRequest());
    expect(res.status).toBe(401);
  });

  it('seguir a si próprio devolve 400', async () => {
    const res = await post(noBodyRequest(), 'user-1');
    expect(res.status).toBe(400);
  });
});