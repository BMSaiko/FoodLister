import React from 'react';
import { act, fireEvent, render as renderPage, screen } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import RoulettePage from '@/app/roulette/page';
import { createTestClient, withClient } from '../helpers/queryWrapper';

jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: null }) }));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));
jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});
jest.mock('@/hooks/restaurants/useNearbyRestaurants', () => ({
  useNearbyRestaurants: () => ({
    restaurants: [],
    loading: false,
    error: null,
    locationError: null,
    meta: null,
    requestLocation: jest.fn(),
  }),
}));
jest.mock('@/hooks/restaurants/useCuisineOptions', () => ({ useCuisineOptions: () => [] }));
jest.mock('@/utils/restaurantsVersion', () => ({ withRestaurantsVersion: (url: string) => url }));
jest.mock('@/components/ui/RestaurantCard', () => ({
  __esModule: true,
  default: ({ restaurant }: { restaurant: { name: string } }) => <div data-testid="card">{restaurant.name}</div>,
}));
jest.mock('@/components/ui/Filters/RestaurantFilters', () => ({
  __esModule: true,
  default: () => <div data-testid="filters" />,
}));
jest.mock('@/components/ui/Nearby/NearbyBar', () => ({
  __esModule: true,
  default: () => <div data-testid="nearby" />,
}));
jest.mock('@/components/loading/ToviSpinner', () => ({ __esModule: true, default: () => <span /> }));
jest.mock('@/components/ui/icons/Icon', () => ({ __esModule: true, default: () => <span data-testid="icon" /> }));
jest.mock('@/components/ui/RestaurantRoulette', () => ({
  __esModule: true,
  default: ({ onGetWinner }: { onGetWinner?: () => Promise<unknown> }) =>
    onGetWinner ? (
      <button data-testid="trigger-winner" onClick={() => onGetWinner()}>winner</button>
    ) : (
      <div data-testid="roulette-local" />
    ),
}));

const TOTAL = 57;
const pageRestaurants = Array.from({ length: 21 }, (_, i) => ({
  id: `r${i}`,
  name: `Rest ${i}`,
  cuisine_types: [],
}));

let client: QueryClient;
const render = (page: React.ReactElement) => renderPage(page, { wrapper: withClient(client) });

let fetchUrls: string[];
beforeEach(() => {
  client = createTestClient();
  fetchUrls = [];
  global.fetch = jest.fn(async (url: string) => {
    fetchUrls.push(String(url));
    const params = new URL(String(url), 'http://localhost').searchParams;
    if (params.get('limit') === '1') {
      return { ok: true, json: async () => ({ restaurants: [pageRestaurants[0]], pagination: { total: TOTAL } }) };
    }
    return { ok: true, json: async () => ({ restaurants: pageRestaurants, pagination: { total: TOTAL } }) };
  }) as unknown as typeof fetch;
});

describe('RoulettePage — fonte «all» em modo servidor', () => {
  it('fetcha a página 1 com limit 21 e mostra o total do servidor', async () => {
    render(<RoulettePage />);
    expect(await screen.findByRole('button', { name: /Todos \(57\)/ })).toBeInTheDocument();
    const first = fetchUrls.find((u) => u.includes('/api/restaurants'));
    expect(first).toBeTruthy();
    const params = new URL(first!, 'http://localhost').searchParams;
    expect(params.get('page')).toBe('1');
    expect(params.get('limit')).toBe('21');
    expect(params.get('sort_by')).toBe('name');
    expect(params.get('sort_direction')).toBe('asc');
  });

  it('mostra 9 cartões de pré-visualização a partir da página carregada', async () => {
    render(<RoulettePage />);
    await screen.findByRole('button', { name: /Todos \(57\)/ });
    expect(screen.getAllByTestId('card')).toHaveLength(9);
  });

  it('o sorteio busca uma posição aleatória dentro do total (limit=1)', async () => {
    render(<RoulettePage />);
    await screen.findByRole('button', { name: /Todos \(57\)/ });
    fireEvent.click(screen.getByRole('button', { name: /Girar roleta/i }));
    const trigger = await screen.findByTestId('trigger-winner');
    await act(async () => {
      fireEvent.click(trigger);
    });
    const winnerCall = fetchUrls.find((u) => u.includes('limit=1&'));
    expect(winnerCall).toBeTruthy();
    const page = Number(new URL(winnerCall!, 'http://localhost').searchParams.get('page'));
    expect(page).toBeGreaterThanOrEqual(1);
    expect(page).toBeLessThanOrEqual(TOTAL);
  });
});