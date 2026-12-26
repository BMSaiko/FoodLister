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
const RESTAURANT_ID = '44444444-4444-4444-8444-444444444444';
const CLIENT_ID = '55555555-5555-4555-8555-555555555555';

function futureDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    from: jest.fn((table: string) => ({
      insert: jest.fn((rows: any) => {
        mockNotificationsLog.push({ table, rows });
        return Promise.resolve({ error: null });
      }),
    })),
  })),
}));

jest.mock('@/utils/googleCalendar', () => ({
  generateGoogleCalendarUrl: jest.fn(() => 'https://calendar.google.com/test'),
}));

interface Outcome { data?: any; error?: any }

const chains: Array<{ table: string; log: Array<[string, any[]]> }> = [];
const mockNotificationsLog: Array<{ table: string; rows: any }> = [];
let resolver: (table: string, log: Array<[string, any[]]>) => Outcome;
let mealInsertOutcome: Outcome;
let existingMealOutcome: Outcome;
let participantsExisting: Outcome;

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

function defaultResolver(table: string, log: Array<[string, any[]]>): Outcome {
  const methods = log.map(([m]) => m);
  if (table === 'restaurants') {
    return { data: { id: RESTAURANT_ID, name: 'Tarasca', location: 'Lisboa' }, error: null };
  }
  if (table === 'profiles') {
    return { data: { display_name: 'Ana', user_id_code: 'ana' }, error: null };
  }
  if (table === 'scheduled_meals') {
    if (methods.includes('insert')) return mealInsertOutcome;
    if (methods.includes('update')) return { data: null, error: null };
    return existingMealOutcome;
  }
  if (table === 'meal_participants') {
    if (methods.includes('insert')) return { data: null, error: null };
    return participantsExisting;
  }
  return { data: null, error: null };
}

function existingMealRow(overrides: Record<string, unknown> = {}) {
  return {
    id: CLIENT_ID,
    restaurant_id: RESTAURANT_ID,
    organizer_id: mockUser.id,
    meal_date: futureDate(),
    meal_time: '19:00',
    meal_type: 'jantar',
    duration_minutes: 90,
    google_calendar_link: null,
    ...overrides,
  };
}

async function postSchedule(body: Record<string, unknown>) {
  const { POST } = await import('@/app/api/meals/schedule/route');
  const { NextRequest } = require('next/server');
  const request = new NextRequest('http://localhost:3000/api/meals/schedule', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return POST(request);
}

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    restaurantId: RESTAURANT_ID,
    mealDate: futureDate(),
    mealTime: '19:00',
    mealType: 'jantar',
    durationMinutes: 90,
    participantUserIds: [],
    ...overrides,
  };
}

const mealInsertPayloads = () =>
  chains
    .filter(entry => entry.table === 'scheduled_meals' && entry.log.some(([m]) => m === 'insert'))
    .map(entry => entry.log.find(([m]) => m === 'insert')![1][0]);

const participantInsertPayloads = () =>
  chains
    .filter(entry => entry.table === 'meal_participants' && entry.log.some(([m]) => m === 'insert'))
    .map(entry => entry.log.find(([m]) => m === 'insert')![1][0]);

const calendarUpdates = () =>
  chains.filter(entry => entry.table === 'scheduled_meals' && entry.log.some(([m]) => m === 'update'));

describe('Meals Schedule API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    chains.length = 0;
    mockNotificationsLog.length = 0;
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
    mealInsertOutcome = {
      data: existingMealRow({ id: 'meal-1', google_calendar_link: null }),
      error: null,
    };
    existingMealOutcome = { data: null, error: null };
    participantsExisting = { data: [], error: null };
    resolver = defaultResolver;
  });

  it('creates a meal without a client id', async () => {
    const response = await postSchedule(validBody());
    expect(response.status).toBe(200);
    const payloads = mealInsertPayloads();
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).not.toHaveProperty('id');
    const data = await response.json();
    expect(data.message).toBe('Meal scheduled successfully');
  });

  it('sends the client id to the insert', async () => {
    const response = await postSchedule(validBody({ id: CLIENT_ID }));
    expect(response.status).toBe(200);
    expect(mealInsertPayloads()[0]).toMatchObject({ id: CLIENT_ID });
  });

  it('rejects an invalid client id without inserting', async () => {
    const response = await postSchedule(validBody({ id: 'not-a-uuid' }));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.code).toBe('VALIDATION_ERROR');
    expect(mealInsertPayloads()).toHaveLength(0);
  });

  it('returns the existing meal before insert when the first response was lost', async () => {
    existingMealOutcome = { data: existingMealRow(), error: null };
    const response = await postSchedule(validBody({ id: CLIENT_ID }));
    expect(response.status).toBe(200);
    expect(mealInsertPayloads()).toHaveLength(0);
    const data = await response.json();
    expect(data.data.id).toBe(CLIENT_ID);
    expect(data.data.restaurant.name).toBe('Tarasca');
    expect(data.data.googleCalendarLink).toBe('https://calendar.google.com/test');
    expect(calendarUpdates()).toHaveLength(1);
  });

  it('keeps the existing google calendar link on repetition', async () => {
    existingMealOutcome = {
      data: existingMealRow({ google_calendar_link: 'https://calendar.google.com/existing' }),
      error: null,
    };
    const response = await postSchedule(validBody({ id: CLIENT_ID }));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.data.googleCalendarLink).toBe('https://calendar.google.com/existing');
    expect(calendarUpdates()).toHaveLength(0);
  });

  it('conflicts when the existing meal belongs to another organizer', async () => {
    existingMealOutcome = { data: existingMealRow({ organizer_id: 'other-user' }), error: null };
    const response = await postSchedule(validBody({ id: CLIENT_ID }));
    expect(response.status).toBe(409);
    const data = await response.json();
    expect(data.code).toBe('VALIDATION_ERROR');
    expect(mealInsertPayloads()).toHaveLength(0);
  });

  it('treats a 23505 on insert as a repetition', async () => {
    mealInsertOutcome = { error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
    existingMealOutcome = { data: existingMealRow(), error: null };
    const response = await postSchedule(validBody({ id: CLIENT_ID }));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.data.id).toBe(CLIENT_ID);
  });

  it('conflicts when the 23505 re-select finds another organizer', async () => {
    mealInsertOutcome = { error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
    existingMealOutcome = { data: existingMealRow({ organizer_id: 'other-user' }), error: null };
    const response = await postSchedule(validBody({ id: CLIENT_ID }));
    expect(response.status).toBe(409);
  });

  it('inserts and notifies only missing participants on repetition', async () => {
    existingMealOutcome = { data: existingMealRow(), error: null };
    participantsExisting = { data: [{ user_id: 'u1' }], error: null };
    const response = await postSchedule(validBody({ id: CLIENT_ID, participantUserIds: ['u1', 'u2'] }));
    expect(response.status).toBe(200);
    const payloads = participantInsertPayloads();
    expect(payloads).toHaveLength(1);
    expect(payloads[0].map((p: any) => p.user_id)).toEqual(['u2']);
    expect(mockNotificationsLog).toHaveLength(1);
    expect(mockNotificationsLog[0].rows.map((n: any) => n.user_id)).toEqual(['u2']);
  });
});