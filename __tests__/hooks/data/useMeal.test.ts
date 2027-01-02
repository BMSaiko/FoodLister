import { act, renderHook, waitFor } from '@testing-library/react';
import { createTestClient, withClient } from '../../helpers/queryWrapper';
import { useMeal } from '@/hooks/data/useMeal';

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: jest.fn(() => 'user-1') }));

const meal = {
  id: 'meal-1',
  mealTime: '20:00',
  participantStatus: 'pending',
  participants: [
    { id: 'p1', userId: 'user-1', status: 'pending', profile: null },
    { id: 'p2', userId: 'user-2', status: 'pending', profile: null },
  ],
};

const reply = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const fetchMock = jest.fn();

function setup(client = createTestClient()) {
  return { client, ...renderHook(() => useMeal('meal-1'), { wrapper: withClient(client) }) };
}

describe('useMeal', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('shows a visited meal at once when coming back', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: meal }));
    const first = setup();
    await waitFor(() => expect(first.result.current.meal).toEqual(meal));
    first.unmount();
    const { result } = setup(first.client);
    expect(result.current.loading).toBe(false);
    expect(result.current.meal).toEqual(meal);
  });

  it('falls back to the scheduled meals when the meal request is refused', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith('/api/meals/scheduled') ? reply(200, { data: [{ id: 'other' }, meal] }) : reply(500, {})
    );
    const { result } = setup();
    await waitFor(() => expect(result.current.meal).toEqual(meal));
  });

  it('reports a missing meal without loading for ever', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith('/api/meals/scheduled') ? reply(200, { data: [] }) : reply(404, {})
    );
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.meal).toBeNull();
    expect(result.current.status).toBe('notFound');
  });

  it('reports a server failure as error, not as not found', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith('/api/meals/scheduled') ? reply(200, { data: [] }) : reply(500, {})
    );
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.meal).toBeNull();
    expect(result.current.status).toBe('error');
  });

  it('reports a forbidden meal as not found, not as error', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith('/api/meals/scheduled') ? reply(200, { data: [] }) : reply(403, {})
    );
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.meal).toBeNull();
    expect(result.current.status).toBe('notFound');
  });

  it('reports an expired session as not found', async () => {
    fetchMock.mockResolvedValue(reply(401, {}));
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.meal).toBeNull();
    expect(result.current.status).toBe('notFound');
  });

  it('reports a network failure as error', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const { result } = setup();
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.status).toBe('error');
  });

  it('recovers through retry after a server failure', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith('/api/meals/scheduled') ? reply(200, { data: [] }) : reply(500, {})
    );
    const { result } = setup();
    await waitFor(() => expect(result.current.status).toBe('error'));
    fetchMock.mockResolvedValue(reply(200, { data: meal }));
    await act(() => result.current.reload());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.meal).toEqual(meal);
  });

  it('keeps showing an edited meal while it is confirmed', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: meal }));
    const { result } = setup();
    await waitFor(() => expect(result.current.meal).toEqual(meal));
    fetchMock.mockReturnValue(new Promise(() => {}));
    await act(() => result.current.onEdited({ mealTime: '21:30' }));
    await waitFor(() => expect(result.current.meal?.mealTime).toBe('21:30'));
    expect(result.current.loading).toBe(false);
  });

});
