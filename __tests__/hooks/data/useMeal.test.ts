import { act, renderHook, waitFor } from '@testing-library/react';
import { createTestClient, withClient } from '../../helpers/queryWrapper';
import { queryKeys } from '@/libs/query/keys';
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
const calls = (path: string) => fetchMock.mock.calls.filter(([url]) => String(url).startsWith(path)).length;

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
  });

  it('answers for the viewer only and refreshes the agenda', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: meal }));
    const { client, result } = setup();
    const agenda = queryKeys.viewer('user-1', 'meals');
    client.setQueryData(agenda, []);
    await waitFor(() => expect(result.current.meal).toEqual(meal));
    fetchMock.mockReturnValue(new Promise(() => {}));
    await act(() => result.current.onAnswered('accepted'));
    await waitFor(() => expect(result.current.meal?.participantStatus).toBe('accepted'));
    expect(result.current.meal?.participants.map(({ status }) => status)).toEqual(['accepted', 'pending']);
    expect(client.getQueryState(agenda)?.isInvalidated).toBe(true);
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

  it('does not request a deleted meal again and marks the agenda stale', async () => {
    fetchMock.mockResolvedValue(reply(200, { data: meal }));
    const { client, result } = setup();
    const agenda = queryKeys.viewer('user-1', 'meals');
    client.setQueryData(agenda, []);
    await waitFor(() => expect(result.current.meal).toEqual(meal));
    const before = calls('/api/meals/meal-1');
    act(() => result.current.onRemoved());
    await waitFor(() => expect(client.getQueryState(agenda)?.isInvalidated).toBe(true));
    expect(calls('/api/meals/meal-1')).toBe(before);
    expect(result.current.meal).toEqual(meal);
  });
});
