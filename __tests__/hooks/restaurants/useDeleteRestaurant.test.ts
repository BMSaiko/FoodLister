import { renderHook as render, act } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { useDeleteRestaurant } from '@/hooks/restaurants/useDeleteRestaurant';
import { queryKeys } from '@/libs/query/keys';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'viewer' }));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    success: jest.fn(),
    error: jest.fn(),
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));

const toastMock = toast as unknown as jest.Mock;
const fetchMock = jest.fn();
const INFINITE = queryKeys.public('restaurants');
const NEARBY = queryKeys.public('restaurants-nearby');
const MAP = queryKeys.public('restaurants-map');
const PROFILE = queryKeys.viewer('viewer', 'profile-restaurants', 'u1');

const restaurant = (id: string) => ({ id, name: `Rest ${id}` });
const json = (data: unknown, ok = true, status = ok ? 200 : 500) => ({ ok, status, json: async () => data });

let client: QueryClient;

function seed() {
  client.setQueryData(INFINITE, { pages: [{ restaurants: [restaurant('r1'), restaurant('r2')] }], pageParams: [0] });
  client.setQueryData(NEARBY, { restaurants: [restaurant('r1'), restaurant('r3')] });
  client.setQueryData(MAP, [restaurant('r1'), restaurant('r4')]);
  client.setQueryData(PROFILE, { items: [restaurant('r1'), restaurant('r5')] });
}

const idsOf = (key: readonly unknown[], list: (data: any) => any[]) => list(client.getQueryData(key)).map((entry: any) => entry.id);

async function settle() {
  await act(async () => {
    for (let i = 0; i < 50; i++) await Promise.resolve();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
  client = createTestClient();
  seed();
  global.fetch = fetchMock as unknown as typeof fetch;
});

describe('useDeleteRestaurant', () => {
  it('remove o restaurante dos quatro shapes antes da resposta e sem toast no sucesso', async () => {
    let resolveDelete!: (value: unknown) => void;
    fetchMock.mockImplementation(() => new Promise(resolve => { resolveDelete = resolve; }));
    const { result } = render(() => useDeleteRestaurant(), { wrapper: withClient(client) });

    act(() => { result.current.deleteRestaurant('r1'); });
    await settle();
    expect(idsOf(INFINITE, data => data.pages[0].restaurants)).toEqual(['r2']);
    expect(idsOf(NEARBY, data => data.restaurants)).toEqual(['r3']);
    expect(idsOf(MAP, data => data)).toEqual(['r4']);
    expect(idsOf(PROFILE, data => data.items)).toEqual(['r5']);

    await act(async () => { resolveDelete(json({})); });
    await settle();
    expect(fetchMock).toHaveBeenCalledWith('/api/restaurants/r1', expect.objectContaining({ method: 'DELETE' }));
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('500 repõe o restaurante no índice original e avisa uma vez com retry', async () => {
    fetchMock.mockResolvedValue(json({}, false, 500));
    const { result } = render(() => useDeleteRestaurant(), { wrapper: withClient(client) });

    await act(async () => { result.current.deleteRestaurant('r1'); });
    await settle();
    expect(idsOf(INFINITE, data => data.pages[0].restaurants)).toEqual(['r1', 'r2']);
    expect(idsOf(NEARBY, data => data.restaurants)).toEqual(['r1', 'r3']);
    expect(idsOf(MAP, data => data)).toEqual(['r1', 'r4']);
    expect(idsOf(PROFILE, data => data.items)).toEqual(['r1', 'r5']);
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:delete-restaurant:restaurant:r1');
    expect(toastMock.mock.calls[0][0].props.retryable).toBe(true);
  });

  it('revert não duplica quando o restaurante já voltou ao cache', async () => {
    let resolveDelete!: (value: unknown) => void;
    fetchMock.mockImplementation(() => new Promise(resolve => { resolveDelete = resolve; }));
    const { result } = render(() => useDeleteRestaurant(), { wrapper: withClient(client) });

    act(() => { result.current.deleteRestaurant('r1'); });
    await settle();
    act(() => {
      client.setQueryData(INFINITE, { pages: [{ restaurants: [restaurant('r1'), restaurant('r2')] }], pageParams: [0] });
    });
    await act(async () => { resolveDelete(json({}, false, 500)); });
    await settle();
    expect(idsOf(INFINITE, data => data.pages[0].restaurants)).toEqual(['r1', 'r2']);
  });

  it('404 conta como eliminado sem toast', async () => {
    fetchMock.mockResolvedValue(json({}, false, 404));
    const { result } = render(() => useDeleteRestaurant(), { wrapper: withClient(client) });

    await act(async () => { result.current.deleteRestaurant('r1'); });
    await settle();
    expect(idsOf(INFINITE, data => data.pages[0].restaurants)).toEqual(['r2']);
    expect(idsOf(MAP, data => data)).toEqual(['r4']);
    expect(toastMock).not.toHaveBeenCalled();
  });
});