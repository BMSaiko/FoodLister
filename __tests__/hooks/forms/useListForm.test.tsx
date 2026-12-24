import { act, renderHook } from '@testing-library/react';
import { useListForm } from '@/hooks/forms/useListForm';
import { queryKeys } from '@/libs/query/keys';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const mockInsert = jest.fn();
const mockSupabase = {
  from: (table: string) => ({
    select: async () => ({ data: [], error: null }),
    insert: (rows: unknown) => {
      const outcome = mockInsert(table, rows);
      return Object.assign(Promise.resolve(outcome), { select: async () => outcome });
    },
  }),
};
jest.mock('@/libs/supabase/client', () => ({ createClient: () => mockSupabase }));

const lists = queryKeys.viewer('u1', 'lists');

async function save(outcomes: Record<string, { data?: unknown; error: { message: string } | null }>) {
  mockInsert.mockImplementation((table: string) => outcomes[table]);
  const client = createTestClient();
  client.setQueryData(lists, {});
  const onSuccess = jest.fn();
  const { result } = renderHook(() => useListForm({ onSuccess }), { wrapper: withClient(client) });
  await act(async () => {
    result.current.setFieldValue('name', 'Jantares');
    result.current.addRestaurant({ id: 'r1', name: 'Tasca' });
  });
  await act(async () => { await result.current.saveList('u1', 'Ana'); });
  return { stale: client.getQueryState(lists)?.isInvalidated, onSuccess };
}

describe('useListForm', () => {
  let errorLog: jest.SpyInstance;
  beforeEach(() => { errorLog = jest.spyOn(console, 'error').mockImplementation(() => undefined); });
  afterEach(() => errorLog.mockRestore());

  it('refreshes the lists after a save', async () => {
    const { stale, onSuccess } = await save({ lists: { data: [{ id: 'l1' }], error: null }, list_restaurants: { error: null } });
    expect(onSuccess).toHaveBeenCalledWith('l1');
    expect(stale).toBe(true);
  });

  it('refreshes the lists when the list was created but its restaurants were not', async () => {
    const { stale, onSuccess } = await save({
      lists: { data: [{ id: 'l1' }], error: null },
      list_restaurants: { error: { message: 'down' } },
    });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(stale).toBe(true);
  });

  it('leaves the lists alone when nothing was written', async () => {
    const { stale, onSuccess } = await save({ lists: { error: { message: 'down' } } });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(stale).toBe(false);
  });
});
