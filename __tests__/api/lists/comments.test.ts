// Mock next/server
jest.mock('next/server', () => {
  class MockNextRequest {
    constructor(input, init) {
      const urlStr = input instanceof URL ? input.toString() : input;
      this.url = urlStr;
      this.nextUrl = new URL(urlStr);
      this.method = (init && init.method) || 'GET';
      this.body = init && init.body;
    }
    async json() {
      return typeof this.body === 'string' ? JSON.parse(this.body) : this.body;
    }
  }
  function MockNextResponse(this: any) {}
  (MockNextResponse as any).json = (body: any, init?: { status?: number }) => ({
    status: init?.status || 200,
    json: () => Promise.resolve(body),
  });
  return { NextRequest: MockNextRequest, NextResponse: MockNextResponse };
});

const mockUser = { id: 'user-123', email: 'test@example.com' };
const mockComments = [{ id: 'c1', list_id: 'l1', comment: 'Great', profiles: { display_name: 'Test' } }];
const LIST_ID = '22222222-2222-4222-8222-222222222222';
const CLIENT_ID = '33333333-3333-4333-8333-333333333333';

// Mock @supabase/supabase-js for GET (createClient)
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    from: jest.fn(() => ({
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          order: jest.fn(() => Promise.resolve({ data: mockComments, error: null })),
        })),
      })),
    })),
  })),
}));

interface Outcome { data?: any; error?: any }

const chains: Array<{ table: string; log: Array<[string, any[]]> }> = [];
let resolver: (table: string, log: Array<[string, any[]]>) => Outcome;
let insertOutcome: Outcome;
let existingComment: Outcome;

const mockFrom = (table: string) => {
  const entry = { table, log: [] as Array<[string, any[]]> };
  chains.push(entry);
  const chain: any = {};
  for (const method of ['select', 'eq', 'single', 'insert', 'order', 'in', 'update', 'delete', 'upsert', 'maybeSingle']) {
    chain[method] = (...args: any[]) => {
      entry.log.push([method, args]);
      return chain;
    };
  }
  chain.then = (resolve: any, reject: any) => Promise.resolve(resolver(table, entry.log)).then(resolve, reject);
  return chain;
};

jest.mock('@/libs/supabase/server', () => ({
  getServerClient: jest.fn(async () => ({
    from: (table: string) => mockFrom(table),
    auth: { getUser: jest.fn(async () => ({ data: { user: mockUser }, error: null })) },
  })),
}));

const mockCreateNotification = jest.fn(() => Promise.resolve());
jest.mock('@/libs/notifications/service', () => ({
  createNotification: (...args: any[]) => mockCreateNotification(...args),
}));

const mockNotifyMentionedUsers = jest.fn(() => Promise.resolve());
jest.mock('@/libs/mentions', () => ({
  notifyMentionedUsers: (...args: any[]) => mockNotifyMentionedUsers(...args),
}));

function defaultResolver(table: string, log: Array<[string, any[]]>): Outcome {
  const methods = log.map(([m]) => m);
  if (table === 'profiles') return { data: { display_name: 'Ana', user_id_code: 'ana' }, error: null };
  if (table === 'lists') return { data: { creator_id: 'owner-1', name: 'Jantares' }, error: null };
  if (table === 'list_comments') {
    if (methods.includes('insert')) return insertOutcome;
    return existingComment;
  }
  return { data: null, error: null };
}

async function postComment(body: Record<string, unknown>) {
  const { POST } = await import('@/app/api/lists/[id]/comments/route');
  const { NextRequest } = require('next/server');
  const request = new NextRequest(`http://localhost:3000/api/lists/${LIST_ID}/comments`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ id: LIST_ID }) });
}

const insertPayloads = () =>
  chains
    .filter(entry => entry.table === 'list_comments' && entry.log.some(([m]) => m === 'insert'))
    .map(entry => entry.log.find(([m]) => m === 'insert')![1][0]);

describe('Lists Comments API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    chains.length = 0;
    insertOutcome = { data: { id: CLIENT_ID, list_id: LIST_ID, user_id: mockUser.id, comment: 'Boa!' }, error: null };
    existingComment = { data: null, error: null };
    resolver = defaultResolver;
  });

  describe('GET /api/lists/[id]/comments', () => {
    it('returns comments for a list', async () => {
      const { GET } = await import('@/app/api/lists/[id]/comments/route');
      const { NextRequest } = require('next/server');
      const request = new NextRequest(`http://localhost:3000/api/lists/${LIST_ID}/comments`);
      const response = await GET(request, { params: Promise.resolve({ id: LIST_ID }) });
      const data = await response.json();
      expect(response.status).toBe(200);
      expect(data.comments).toBeDefined();
    });
  });

  describe('POST /api/lists/[id]/comments', () => {
    it('creates a comment without a client id', async () => {
      const response = await postComment({ comment: 'Boa!' });
      expect(response.status).toBe(200);
      const payloads = insertPayloads();
      expect(payloads).toHaveLength(1);
      expect(payloads[0]).not.toHaveProperty('id');
      expect(mockCreateNotification).toHaveBeenCalled();
    });

    it('sends the client id to the insert', async () => {
      const response = await postComment({ comment: 'Boa!', id: CLIENT_ID });
      expect(response.status).toBe(200);
      const payloads = insertPayloads();
      expect(payloads[0]).toMatchObject({ id: CLIENT_ID, user_id: mockUser.id, comment: 'Boa!' });
    });

    it('rejects an invalid client id without inserting', async () => {
      const response = await postComment({ comment: 'Boa!', id: 'not-a-uuid' });
      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.code).toBe('VALIDATION_ERROR');
      expect(insertPayloads()).toHaveLength(0);
    });

    it('returns the existing comment when the first response was lost', async () => {
      insertOutcome = { error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
      existingComment = {
        data: { id: CLIENT_ID, user_id: mockUser.id, comment: 'Boa!', profiles: { display_name: 'Ana', avatar_url: null, user_id_code: 'ana' } },
        error: null,
      };
      const response = await postComment({ comment: 'Boa!', id: CLIENT_ID });
      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.comment.id).toBe(CLIENT_ID);
      expect(insertPayloads()).toHaveLength(1);
      expect(mockCreateNotification).not.toHaveBeenCalled();
      expect(mockNotifyMentionedUsers).not.toHaveBeenCalled();
    });

    it('conflicts when the client id belongs to another user', async () => {
      insertOutcome = { error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
      existingComment = {
        data: { id: CLIENT_ID, user_id: 'other-user', comment: 'Alheio', profiles: null },
        error: null,
      };
      const response = await postComment({ comment: 'Boa!', id: CLIENT_ID });
      expect(response.status).toBe(409);
      const data = await response.json();
      expect(data.code).toBe('VALIDATION_ERROR');
      expect(mockCreateNotification).not.toHaveBeenCalled();
      expect(mockNotifyMentionedUsers).not.toHaveBeenCalled();
    });
  });
});