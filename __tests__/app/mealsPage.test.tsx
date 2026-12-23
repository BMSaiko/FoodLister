import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import MealsPage from '@/app/meals/page';

const mockUser = { id: 'me' };
jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text }) }));
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: mockUser, loading: false }) }));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));

it('restores the chosen role from the address and writes the next one', async () => {
  window.history.replaceState(null, '', '/meals?role=participating');
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      meals: [
        { id: '1', organizer_id: 'me', restaurant: { name: 'Mine' } },
        { id: '2', organizer_id: 'other', restaurant: { name: 'Theirs' } },
      ],
    }),
  }) as unknown as typeof fetch;
  render(<MealsPage />);
  expect(await screen.findByText('Theirs')).toBeTruthy();
  expect(screen.queryByText('Mine')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Organizo' }));
  expect(window.location.search).toBe('?role=organized');
});
