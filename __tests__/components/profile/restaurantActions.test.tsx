import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import UserRestaurantsSection from '@/components/ui/profile/sections/restaurants/UserRestaurantsSection';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'viewer' }));
const mockNavigate = jest.fn();
const mockGet = jest.fn();
jest.mock('@/hooks/navigation/useAppNavigation', () => ({ __esModule: true, default: () => ({ navigate: mockNavigate }) }));
jest.mock('@/hooks/auth/useApiClient', () => ({ useApiClient: () => ({ get: mockGet, del: jest.fn() }) }));
jest.mock('@/hooks/utilities/useShare', () => ({ useShare: () => ({ share: jest.fn() }) }));
jest.mock('@/components/ui/profile/sections/restaurants/RestaurantCard', () => ({
  __esModule: true,
  default: ({ onEdit }: { onEdit: () => void }) => <button onClick={onEdit}>edit</button>,
}));

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

const base = { userId: 'u1', initialTotal: 1, isOwnProfile: true };

describe('profile restaurant actions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.history.pushState({}, '', '/users/u1?tab=restaurants');
  });

  it('edits through the router', async () => {
    mockGet.mockResolvedValue({ ok: true, status: 200, json: async () => ({ data: [{ id: 'r1', name: 'Tasca' }], total: 1 }) });
    render(<UserRestaurantsSection {...base} />, { wrapper: withClient(createTestClient()) });
    fireEvent.click(await screen.findByRole('button', { name: 'edit' }));
    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/r1/edit?source=profile&userId=u1&tab=restaurants&restaurantId=r1');
  });

  it('retries by asking for the data again', async () => {
    mockGet.mockRejectedValue(new Error('offline'));
    render(<UserRestaurantsSection {...base} initialTotal={0} />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(mockGet.mock.calls.some(([url]) => String(url).includes('loadAll=true'))).toBe(true));
    const retry = await screen.findByRole('button', { name: 'Tentar Novamente' });
    const calls = mockGet.mock.calls.length;
    fireEvent.click(retry);
    await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(calls));
  });
});
