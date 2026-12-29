import React from 'react';
import { render, waitFor, act, screen, fireEvent } from '@testing-library/react';
import { toast } from 'react-toastify';
import UserRestaurantsSection from '@/components/ui/profile/sections/restaurants/UserRestaurantsSection';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

const empty = { ok: true, status: 200, json: async () => ({ data: [], total: 0 }) };
const withData = { ok: true, status: 200, json: async () => ({ data: [{ id: 'r1', name: 'Tasca' }, { id: 'r2', name: 'Mar' }], total: 2 }) };
const get = jest.fn();
const mockFetch = jest.fn();
const toastMock = toast as unknown as jest.Mock;
const confirmMock = jest.spyOn(window, 'confirm');
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'viewer' }));
jest.mock('@/hooks/auth/useApiClient', () => ({ useApiClient: () => ({ get }) }));
jest.mock('@/hooks/utilities/useShare', () => ({ useShare: () => ({ share: jest.fn() }) }));
jest.mock('@/utils/scrollLock', () => ({ useScrollLock: jest.fn() }));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    success: jest.fn(),
    error: jest.fn(),
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));
jest.mock('@/components/ui/icons/Icon', () => ({ __esModule: true, default: () => <i /> }));
jest.mock('@/components/ui/profile/sections/restaurants/RestaurantCard', () => ({
  __esModule: true,
  default: ({ restaurant, onDelete }: { restaurant: { id: string }; onDelete?: () => void }) => (
    <div data-restaurant-id={restaurant.id}>
      {onDelete && <button onClick={onDelete}>delete-{restaurant.id}</button>}
    </div>
  ),
}));
jest.mock('@/components/ui/profile/sections/restaurants/RestaurantSkeletonLoader', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/profile/sections/shared', () => ({ SkeletonLoader: () => <div />, EmptyState: () => <div /> }));

const base = { userId: 'u1', initialTotal: 0, isOwnProfile: true };

describe('UserRestaurantsSection tab=restaurants', () => {
  const loadAllCalls = () => get.mock.calls.filter(([url]) => String(url).includes('loadAll=true')).length;

  beforeEach(() => {
    get.mockReset();
    mockFetch.mockReset();
    toastMock.isActive.mockReturnValue(false);
    global.fetch = mockFetch as unknown as typeof fetch;
    confirmMock.mockReturnValue(true);
    window.history.pushState({}, '', '/users/u1?tab=restaurants');
  });

  it('não chama loadAll enquanto o primeiro pedido está pendente', async () => {
    let answer: (value: unknown) => void = () => {};
    get.mockImplementation((url: string) => url.includes('loadAll') ? Promise.resolve(empty) : new Promise(resolve => { answer = resolve; }));
    render(<UserRestaurantsSection {...base} />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(get).toHaveBeenCalledTimes(1));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(loadAllCalls()).toBe(0);
    await act(async () => { answer(empty); });
    await waitFor(() => expect(loadAllCalls()).toBe(1));
  });

  it('não repete o loadAll quando o hook termina sem dados', async () => {
    get.mockResolvedValue(empty);
    const { rerender } = render(<UserRestaurantsSection {...base} />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(loadAllCalls()).toBe(1));
    rerender(<UserRestaurantsSection {...base} />);
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(loadAllCalls()).toBe(1);
  });

  it('remove o restaurante na hora e repõe com toast quando o DELETE falha', async () => {
    get.mockResolvedValue(withData);
    let resolveDelete!: (value: unknown) => void;
    mockFetch.mockImplementation(() => new Promise(resolve => { resolveDelete = resolve; }));
    render(<UserRestaurantsSection {...base} />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(screen.getByRole('button', { name: 'delete-r1' })).toBeInTheDocument());

    act(() => { fireEvent.click(screen.getByRole('button', { name: 'delete-r1' })); });
    await waitFor(() => expect(mockFetch).toHaveBeenCalledWith('/api/restaurants/r1', expect.objectContaining({ method: 'DELETE' })));
    expect(screen.queryByRole('button', { name: 'delete-r1' })).not.toBeInTheDocument();

    await act(async () => { resolveDelete({ ok: false, status: 500, json: async () => ({ error: 'boom' }) }); });
    await waitFor(() => expect(screen.getByRole('button', { name: 'delete-r1' })).toBeInTheDocument());
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:delete-restaurant:restaurant:r1');
    expect(toastMock.mock.calls[0][0].props.retryable).toBe(true);
  });

  it('não apaga nada quando o confirm é recusado', async () => {
    get.mockResolvedValue(withData);
    confirmMock.mockReturnValue(false);
    render(<UserRestaurantsSection {...base} />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(screen.getByRole('button', { name: 'delete-r1' })).toBeInTheDocument());

    act(() => { fireEvent.click(screen.getByRole('button', { name: 'delete-r1' })); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
    expect(mockFetch).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'delete-r1' })).toBeInTheDocument();
  });
});