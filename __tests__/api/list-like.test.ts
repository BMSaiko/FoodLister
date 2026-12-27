import { createNotification } from '@/libs/notifications/service';

jest.mock('next/server', () => {
  function MockNextResponse(this: any) {}
  (MockNextResponse as any).json = (body: any, init?: { status?: number }) => ({
    status: init?.status || 200,
    json: () => Promise.resolve(body),
  });
  return { NextRequest: class {}, NextResponse: MockNextResponse };
});

const LIST_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
const mockUser = { id: 'user-1', email: 'liker@example.com' };

interface LikesState {
  existing: { id: string } | null;
  count: number;
  insertError?: { code: string; message: string } | null;
  deleteError?: { code: string; message: string } | null;
}

let likesState: LikesState = { existing: null, count: 5 };
let currentUser: { id: string; email: string } | null = mockUser;
let creatorId: string | null = 'owner-1';

const makeListLikesTable = (state: LikesState) =>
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
          state.existing = { id: 'like-new' };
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

const staticTable = (data: unknown) =>
  jest.fn(() => {
    const chain: any = {};
    ['select', 'insert', 'update', 'delete', 'eq', 'neq', 'order', 'range', 'in', 'limit', 'maybeSingle', 'single'].forEach(m => {
      chain[m] = jest.fn(() => chain);
    });
    chain.then = (resolve: any, reject: any) => Promise.resolve({ data, error: null }).then(resolve, reject);
    return chain;
  });

jest.mock('@/libs/supabase/server', () => ({
  getServerClient: jest.fn(async () => ({
    from: jest.fn((table: string) => {
      if (table === 'list_likes') return makeListLikesTable(likesState)();
      if (table === 'profiles') return staticTable({ display_name: 'Liker' })();
      if (table === 'lists') return staticTable({ creator_id: creatorId, name: 'Jantar' })();
      return staticTable(null)();
    }),
    auth: { getUser: jest.fn(async () => ({ data: { user: currentUser }, error: null })) },
  })),
}));

jest.mock('@/libs/notifications/service', () => ({
  createNotification: jest.fn(() => Promise.resolve({ success: true })),
}));

const noBodyRequest = (): any => ({
  json: async () => {
    throw new SyntaxError('Unexpected end of JSON input');
  },
});

const bodyRequest = (body: unknown): any => ({
  json: async () => body,
});

const post = async (request: any) => {
  const { POST } = await import('@/app/api/lists/[id]/like/route');
  return POST(request, { params: Promise.resolve({ id: LIST_ID }) } as any);
};

beforeEach(() => {
  jest.clearAllMocks();
  likesState = { existing: null, count: 5 };
  currentUser = mockUser;
  creatorId = 'owner-1';
});

describe('POST /api/lists/[id]/like', () => {
  it('sem corpo cria o gosto, conta e notifica o dono', async () => {
    const res = await post(noBodyRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 6, liked: true });
    expect(likesState.existing).toEqual({ id: 'like-new' });
    expect(createNotification).toHaveBeenCalledTimes(1);
    expect(createNotification).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'owner-1', type: 'like', link: `/lists/${LIST_ID}` })
    );
  });

  it('sem corpo remove um gosto existente sem notificar', async () => {
    likesState = { existing: { id: 'like-1' }, count: 5 };
    const res = await post(noBodyRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 4, liked: false });
    expect(likesState.existing).toBeNull();
    expect(createNotification).not.toHaveBeenCalled();
  });

  it('corpo liked:true quando já gosta não escreve nem notifica', async () => {
    likesState = { existing: { id: 'like-1' }, count: 5 };
    const res = await post(bodyRequest({ liked: true }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 5, liked: true });
    expect(likesState.existing).toEqual({ id: 'like-1' });
    expect(createNotification).not.toHaveBeenCalled();
  });

  it('corpo liked:false quando não gosta não escreve', async () => {
    const res = await post(bodyRequest({ liked: false }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 5, liked: false });
    expect(likesState.existing).toBeNull();
    expect(createNotification).not.toHaveBeenCalled();
  });

  it('corpo liked:true cria o gosto e notifica', async () => {
    const res = await post(bodyRequest({ liked: true }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 6, liked: true });
    expect(createNotification).toHaveBeenCalledTimes(1);
  });

  it('corpo liked:false remove o gosto', async () => {
    likesState = { existing: { id: 'like-1' }, count: 5 };
    const res = await post(bodyRequest({ liked: false }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 4, liked: false });
    expect(likesState.existing).toBeNull();
  });

  it('corpo não booleano altera como sem corpo', async () => {
    const res = await post(bodyRequest({ liked: 'yes' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 6, liked: true });
  });

  it('erro no insert devolve 500', async () => {
    likesState = { existing: null, count: 5, insertError: { code: '42501', message: 'denied' } };
    const res = await post(noBodyRequest());
    expect(res.status).toBe(500);
    expect(likesState.existing).toBeNull();
    expect(createNotification).not.toHaveBeenCalled();
  });

  it('conflito de unicidade no insert conta como sucesso sem notificar', async () => {
    likesState = { existing: null, count: 5, insertError: { code: '23505', message: 'duplicate' } };
    const res = await post(noBodyRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 5, liked: true });
    expect(createNotification).not.toHaveBeenCalled();
  });

  it('erro no delete devolve 500', async () => {
    likesState = { existing: { id: 'like-1' }, count: 5, deleteError: { code: '42501', message: 'denied' } };
    const res = await post(noBodyRequest());
    expect(res.status).toBe(500);
    expect(likesState.existing).toEqual({ id: 'like-1' });
  });

  it('sem sessão devolve 401', async () => {
    currentUser = null;
    const res = await post(noBodyRequest());
    expect(res.status).toBe(401);
  });

  it('o dono a gostar da própria lista não é notificado', async () => {
    creatorId = 'user-1';
    const res = await post(noBodyRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ count: 6, liked: true });
    expect(createNotification).not.toHaveBeenCalled();
  });
});