import React from 'react';
import { fireEvent, render as renderPage, screen } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import MealsPage from '@/app/meals/page';
import { createTestClient, withClient } from '../helpers/queryWrapper';

let viewerId: string | undefined;
jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text, lang: 'pt', setLang: jest.fn() }) }));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => viewerId }));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));

const meals = [
  { id: '1', organizer_id: 'me', restaurant: { name: 'Mine' } },
  { id: '2', organizer_id: 'other', restaurant: { name: 'Theirs' } },
];

let client: QueryClient;
let failing: boolean;
const render = () => renderPage(<MealsPage />, { wrapper: withClient(client) });

describe('MealsPage', () => {
  beforeEach(() => {
    client = createTestClient();
    viewerId = 'me';
    failing = false;
    window.history.replaceState(null, '', '/meals');
    global.fetch = jest.fn(async () => ({
      ok: !failing, status: failing ? 500 : 200, json: async () => ({ meals }),
    })) as unknown as typeof fetch;
  });

  it('restores the chosen role from the address and writes the next one', async () => {
    window.history.replaceState(null, '', '/meals?role=participating');
    render();
    expect(await screen.findByText('Theirs')).toBeTruthy();
    expect(screen.queryByText('Mine')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Organizo' }));
    expect(window.location.search).toBe('?role=organized');
  });

  it('comes back with the meals in the first render and no request', async () => {
    const first = render();
    await screen.findByText('Mine');
    first.unmount();
    render();
    expect(screen.getByText('Mine')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('never shows the meals of one viewer to another', async () => {
    const first = render();
    await screen.findByText('Mine');
    first.unmount();
    viewerId = 'anon';
    render();
    expect(screen.queryByText('Mine')).toBeNull();
    expect(screen.getByText('Precisas de estar autenticado para ver as tuas refeições.')).toBeTruthy();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('offers a retry that loads the meals', async () => {
    failing = true;
    render();
    expect(await screen.findByRole('alert')).toBeTruthy();
    failing = false;
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Mine')).toBeTruthy();
  });
});
