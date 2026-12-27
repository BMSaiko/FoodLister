jest.mock('next/server', () => {
  const MockNextRequest = class {
    public method = 'PUT';
    public nextUrl: URL;
    public url: string;
    public headers: Map<string, string>;
    public json: () => Promise<unknown> = async () => ({});
    constructor(input: string | URL) {
      const urlStr = input instanceof URL ? input.toString() : input;
      this.url = urlStr;
      this.nextUrl = new URL(urlStr);
    }
  };
  const NextResponse = class {
    public headers: Map<string, string>;
    constructor(_body?: unknown, _init?: unknown) {
      this.headers = new Map();
    }
  };
  (NextResponse as any).json = (body: unknown, init?: { status?: number }) => ({
    status: init?.status ?? 200,
    json: () => Promise.resolve(body),
  });
  (NextResponse as any).next = () => ({ headers: new Map() });
  return { NextRequest: MockNextRequest, NextResponse };
});

const mockUser = { id: 'user-123', email: 'test@example.com' };
const mockExistingProfile = { id: 'p1' };
let mockProfileUpdatePayload: unknown;

jest.mock('@/libs/supabase/server', () => ({
  getServerClient: jest.fn(async () => ({
    from: jest.fn((table: string) => {
      if (table === 'profiles') {
        return {
          select: jest.fn(() => ({
            eq: jest.fn(() => ({
              single: jest.fn(async () => ({ data: mockExistingProfile, error: null })),
            })),
          })),
          update: jest.fn((payload: unknown) => {
            mockProfileUpdatePayload = payload;
            return { eq: jest.fn(async () => ({ error: null })) };
          }),
          insert: jest.fn(async () => ({ error: null })),
        };
      }
      if (table === 'restaurants') {
        return {
          update: jest.fn(() => ({ eq: jest.fn(async () => ({ error: null })) })),
          select: jest.fn(() => ({
            eq: jest.fn(async () => ({ count: 2, error: null })),
          })),
        };
      }
      if (table === 'lists') {
        return {
          update: jest.fn(() => ({ eq: jest.fn(async () => ({ error: null })) })),
        };
      }
      return { select: jest.fn(() => ({ eq: jest.fn(async () => ({ data: [], error: null })) })) };
    }),
    auth: {
      getUser: jest.fn(async () => ({ data: { user: mockUser }, error: null })),
      updateUser: jest.fn(async () => ({ error: null })),
    },
  })),
}));

jest.mock('@/libs/auth', () => ({
  validateProfileAccess: jest.fn(async () => ({ canAccess: true })),
  getUserProfileData: jest.fn(async () => ({
    user_id: 'user-123', user_id_code: 'u123', display_name: 'Bruno', avatar_url: null,
    location: 'Lisboa', bio: 'bio', website: null, phone_number: null, public_profile: true,
    created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z',
    total_reviews: 1, total_lists: 2,
  })),
  getUserReviewsData: jest.fn(async () => ({ data: [] })),
  getUserListsData: jest.fn(async () => ({ data: [] })),
}));

describe('PUT /api/users/me privacy', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockProfileUpdatePayload = undefined;
  });

  async function putProfile(body: unknown) {
    const { PUT } = await import('@/app/api/users/me/route');
    const { NextRequest } = require('next/server');
    const request = new NextRequest('http://localhost:3000/api/users/me');
    (request as any).json = async () => body;
    return PUT(request);
  }

  it('envio parcial só envia public_profile e updated_at ao PostgREST', async () => {
    const response = await putProfile({ public_profile: false });
    expect(response.status).toBe(200);
    const wire = JSON.parse(JSON.stringify(mockProfileUpdatePayload));
    expect(Object.keys(wire).sort()).toEqual(['public_profile', 'updated_at']);
    expect(wire.public_profile).toBe(false);
  });

  it('envio completo envia todos os campos', async () => {
    await putProfile({
      display_name: 'Bruno', bio: 'b', avatar_url: 'a', phone_number: 'p',
      website: 'https://x.pt', location: 'L', public_profile: true,
    });
    const wire = JSON.parse(JSON.stringify(mockProfileUpdatePayload));
    expect(Object.keys(wire).sort()).toEqual([
      'avatar_url', 'bio', 'display_name', 'location', 'phone_number', 'public_profile', 'updated_at', 'website',
    ]);
  });
});