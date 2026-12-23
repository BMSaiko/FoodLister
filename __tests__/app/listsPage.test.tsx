import React from 'react';
import { render, screen } from '@testing-library/react';
import ListsPage from '@/app/lists/page';

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text }) }));
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: null }) }));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));
jest.mock('@/components/ui/RestaurantManagement/ListCard', () => ({
  __esModule: true,
  default: ({ list }: { list: { name: string } }) => <article>{list.name}</article>,
}));
jest.mock('motion/react', () => ({
  m: { div: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
}));

const respond = (body: unknown, ok = true) => {
  global.fetch = jest.fn().mockResolvedValue({ ok, json: async () => body }) as unknown as typeof fetch;
};

describe('ListsPage', () => {
  it('shows the newest lists first', async () => {
    respond({
      lists: [
        { id: '1', name: 'Middle', created_at: '2026-02-01T10:00:00+00:00' },
        { id: '2', name: 'Oldest', created_at: '2025-12-31T23:59:59+00:00' },
        { id: '3', name: 'Newest', created_at: '2026-02-01T10:00:00.5+00:00' },
      ],
    });
    render(<ListsPage />);
    const cards = await screen.findAllByRole('article');
    expect(cards.map((card) => card.textContent)).toEqual(['Newest', 'Middle', 'Oldest']);
  });

  it('replaces the skeleton with an error when the request fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    respond({}, false);
    const { container } = render(<ListsPage />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(container.querySelector('[aria-busy="true"]')).toBeNull();
  });
});
