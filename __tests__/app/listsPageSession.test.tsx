import React from 'react';
import { render as renderPage, screen } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import ListsPage from '@/app/lists/page';
import { createTestClient, withClient } from '../helpers/queryWrapper';

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text }) }));

let mockUser: { id: string } | null = null;
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: mockUser }) }));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'viewer-1' }));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));
jest.mock('@/components/ui/RestaurantManagement/ListCard', () => ({
  __esModule: true,
  default: ({ list }: { list: { name: string } }) => <article>{list.name}</article>,
}));
jest.mock('motion/react', () => ({
  m: { div: ({ children }: { children: React.ReactNode }) => <div>{children}</div> },
}));

let client: QueryClient;
const render = (page: React.ReactElement) => renderPage(page, { wrapper: withClient(client) });

const respond = (body: unknown) => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => body }) as unknown as typeof fetch;
};

describe('ListsPage consoante a sessão', () => {
  beforeEach(() => {
    client = createTestClient();
    mockUser = null;
    window.history.replaceState(null, '', '/lists');
  });

  it('sem sessão o título é «Listas públicas»', async () => {
    respond({ lists: [{ id: '1', name: 'Pública', created_at: '2026-01-01' }] });
    render(<ListsPage />);
    expect(await screen.findByRole('heading', { name: 'Listas públicas' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'As Tuas Listas' })).not.toBeInTheDocument();
  });

  it('com sessão as listas de outros ficam fora de «As Tuas Listas»', async () => {
    mockUser = { id: 'u1' };
    respond({
      lists: [
        { id: '1', name: 'Minha', created_at: '2026-02-01', userRole: 'owner', creator_id: 'u1' },
        { id: '2', name: 'Dele', created_at: '2026-01-01', userRole: 'none', creator_id: 'u2' },
      ],
    });
    render(<ListsPage />);
    await screen.findAllByRole('article');
    const mainSection = screen.getByRole('heading', { name: 'As Tuas Listas' }).closest('section');
    expect(mainSection).toContainElement(screen.getByText('Minha'));
    const publicRegion = screen.getByRole('region', { name: 'Listas públicas' });
    expect(publicRegion).toContainElement(screen.getByText('Dele'));
    expect(publicRegion).not.toContainElement(screen.getByText('Minha'));
  });

  it('com sessão só por colaborador conta como lista de outros', async () => {
    mockUser = { id: 'u1' };
    respond({
      lists: [{ id: '1', name: 'Colaborada', created_at: '2026-01-01', userRole: 'editor', creator_id: 'u2' }],
    });
    render(<ListsPage />);
    await screen.findAllByRole('article');
    expect(screen.queryByRole('heading', { name: 'As Tuas Listas' })).toBeInTheDocument();
    const publicRegion = screen.getByRole('region', { name: 'Listas públicas' });
    expect(publicRegion).toContainElement(screen.getByText('Colaborada'));
  });

  it('com sessão sem listas de outros não mostra a secção pública', async () => {
    mockUser = { id: 'u1' };
    respond({ lists: [{ id: '1', name: 'Minha', created_at: '2026-02-01', userRole: 'owner', creator_id: 'u1' }] });
    render(<ListsPage />);
    await screen.findAllByRole('article');
    expect(screen.queryByRole('region', { name: 'Listas públicas' })).not.toBeInTheDocument();
  });
});