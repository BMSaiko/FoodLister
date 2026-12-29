import { fireEvent, render, screen } from '@testing-library/react';
import UserListsSection from '@/components/ui/profile/sections/lists/UserListsSection';
import UserRestaurantsSection from '@/components/ui/profile/sections/restaurants/UserRestaurantsSection';
import UserReviewsSection from '@/components/ui/profile/sections/reviews/UserReviewsSection';
import { createTestClient, withClient } from '../../helpers/queryWrapper';
import { queryKeys } from '@/libs/query/keys';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'viewer' }));
const mockNavigate = jest.fn();
jest.mock('@/hooks/navigation/useAppNavigation', () => ({ __esModule: true, default: () => ({ navigate: mockNavigate }) }));
jest.mock('@/hooks/auth/useApiClient', () => ({ useApiClient: () => ({ get: jest.fn(), del: jest.fn() }) }));
jest.mock('@/hooks/utilities/useShare', () => ({ useShare: () => ({ share: jest.fn() }) }));

const base = { userId: 'u1', initialTotal: 0, isOwnProfile: true };

describe('profile empty states', () => {
  beforeEach(() => mockNavigate.mockClear());

  it.each([
    ['lists', <UserListsSection key="lists" {...base} initialLists={[]} />, 'Criar primeira lista', '/lists/create'],
    ['restaurants', <UserRestaurantsSection key="restaurants" {...base} />, 'Explorar restaurantes', '/restaurants'],
    ['reviews', <UserReviewsSection key="reviews" {...base} initialReviews={[]} />, 'Explorar restaurantes', '/restaurants'],
  ])('%s navigates in the client', (_name, section, label, href) => {
    const client = createTestClient();
    client.setQueryData(queryKeys.viewer('viewer', 'profile-restaurants', 'u1'), { items: [], complete: true });
    render(section, { wrapper: withClient(client) });
    fireEvent.click(screen.getByRole('button', { name: new RegExp(label) }));
    expect(mockNavigate).toHaveBeenCalledWith(href);
  });
});
