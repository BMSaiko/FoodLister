import React from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { toast } from 'react-toastify';
import UserProfilePage from '@/app/users/[id]/page';
import { createTestClient, withClient } from '../helpers/queryWrapper';

const get = jest.fn();
const mockFetch = jest.fn();
const toastMock = toast as unknown as jest.Mock;

const profile = {
  id: 'p1', userIdCode: 'u1', name: 'Bruno', profileImage: '', location: 'Lisboa', bio: '', website: '',
  phoneNumber: '', publicProfile: true, createdAt: '', updatedAt: '',
  stats: { totalReviews: 0, totalLists: 0, totalRestaurantsAdded: 0, joinedDate: '' },
  recentReviews: [], recentLists: [], accessLevel: 'OWNER', isOwnProfile: true,
};
const profileResponse = () => ({ ok: true, status: 200, json: async () => profile });

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), forward: jest.fn(), prefetch: jest.fn() }),
  useParams: () => ({ id: 'u1' }),
  usePathname: () => '/users/u1',
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: { id: 'u1' }, loading: false }) }));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'viewer' }));
jest.mock('@/hooks/auth/useApiClient', () => ({ useApiClient: () => ({ get }) }));
jest.mock('@/hooks/navigation/useUrlState', () => ({
  useUrlState: () => [{ tab: 'reviews' }, jest.fn()],
  choiceField: (name: string) => name,
}));
jest.mock('@/hooks/users/useFollow', () => ({ useFollow: () => ({ following: false, followers: 0, toggle: jest.fn() }) }));
jest.mock('@/hooks/users/useMealsCount', () => ({ useMealsCount: () => 0 }));
jest.mock('@/hooks/users/useProfileRestaurants', () => ({ useProfileRestaurants: () => ({ restaurants: [], complete: false, loading: false, loadingAll: false, error: null, loadAll: jest.fn() }) }));
jest.mock('@/contexts', () => ({ useLanguage: () => ({ lang: 'pt', setLang: jest.fn(), t: (key: string) => key }) }));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    success: jest.fn(),
    error: jest.fn(),
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));
jest.mock('@/components/ui/profile/UserProfileHeader', () => ({
  __esModule: true,
  default: ({ isPublic, onPrivacyToggle, isUpdatingPrivacy }: { isPublic: boolean; onPrivacyToggle: () => void; isUpdatingPrivacy: boolean }) => (
    <div>
      <span>{isPublic ? 'Perfil Público' : 'Perfil Privado'}</span>
      <button disabled={isUpdatingPrivacy} onClick={onPrivacyToggle}>toggle-privacy</button>
    </div>
  ),
}));
jest.mock('@/components/ui/profile/ProfileStats', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/profile/ProfileTabs', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/profile/sections/reviews/UserReviewsSection', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/profile/sections/lists/UserListsSection', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/profile/sections/restaurants/UserRestaurantsSection', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/profile/sections/meals/ScheduledMealsSection', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/common/ReportButton', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/common/ScrollToTopButton', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/icons/Icon', () => ({ __esModule: true, default: () => <i /> }));
jest.mock('@/app/users/[id]/loading', () => ({ __esModule: true, default: () => <div>loading</div> }));

describe('UserProfilePage privacy toggle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    toastMock.isActive.mockReturnValue(false);
    get.mockResolvedValue(profileResponse());
    global.fetch = mockFetch as unknown as typeof fetch;
    window.history.pushState({}, '', '/users/u1');
  });

  it('envia só public_profile e inverte o badge antes da resposta', async () => {
    let resolvePut!: (value: unknown) => void;
    mockFetch.mockImplementation(() => new Promise(resolve => { resolvePut = resolve; }));
    render(<UserProfilePage />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(screen.getByText('Perfil Público')).toBeInTheDocument());

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'toggle-privacy' })); });
    await waitFor(() => expect(mockFetch).toHaveBeenCalledTimes(1));
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toBe('/api/users/me');
    expect(options.method).toBe('PUT');
    expect(JSON.parse(options.body)).toEqual({ public_profile: false });
    expect(screen.getByText('Perfil Privado')).toBeInTheDocument();

    await act(async () => { resolvePut({ ok: true, status: 200, json: async () => ({}) }); });
    await act(async () => {
      for (let i = 0; i < 50; i++) await Promise.resolve();
    });
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('falha repõe o badge e avisa uma vez com retry', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: 'boom' }) });
    render(<UserProfilePage />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(screen.getByText('Perfil Público')).toBeInTheDocument());

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'toggle-privacy' })); });
    await act(async () => {
      for (let i = 0; i < 50; i++) await Promise.resolve();
    });
    expect(screen.getByText('Perfil Público')).toBeInTheDocument();
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:privacy-toggle:profile');
    expect(toastMock.mock.calls[0][0].props.retryable).toBe(true);
  });
});