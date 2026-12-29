import React from 'react';
import { act, fireEvent, render as renderPage, screen, waitFor } from '@testing-library/react';
import type { QueryClient } from '@tanstack/react-query';
import FeedPage from '@/app/feed/page';
import { createTestClient, withClient } from '../helpers/queryWrapper';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

let reachEnd: () => void;
jest.mock('@/hooks/ui/useInfiniteScroll', () => ({
  useInfiniteScroll: ({ onLoadMore }: { onLoadMore: () => void }) => {
    reachEnd = onLoadMore;
    return { current: null };
  },
}));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'u1' }));

const item = (id: string) => ({
  id, type: 'follow', actor: { name: `Actor ${id}`, avatar: null, user_id_code: null },
  targetName: `Alvo ${id}`, link: `/users/${id}`, images: [], createdAt: '2026-12-01T10:00:00Z',
});

let client: QueryClient;
let failing: boolean;
const render = () => renderPage(<FeedPage />, { wrapper: withClient(client) });

describe('FeedPage', () => {
  beforeEach(() => {
    client = createTestClient();
    failing = false;
    global.fetch = jest.fn(async (url: string) => {
      const second = url.includes('page=2');
      const body = second ? { data: [item('a'), item('b')], hasMore: false } : { data: [item('a')], hasMore: true };
      return { ok: !failing, status: failing ? 500 : 200, json: async () => body };
    }) as unknown as typeof fetch;
  });

  it('comes back with every loaded page and no request', async () => {
    const first = render();
    await screen.findByText('Actor a');
    act(() => reachEnd());
    await screen.findByText('Actor b');
    expect(screen.getAllByText('Actor a')).toHaveLength(1);
    first.unmount();
    render();
    expect(screen.getByText('Actor b')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('keeps the feed and offers a retry when the next page fails', async () => {
    render();
    await screen.findByText('Actor a');
    failing = true;
    act(() => reachEnd());
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Actor a')).toBeTruthy();
    failing = false;
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await screen.findByText('Actor b');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('recovers from a failed first load', async () => {
    failing = true;
    render();
    const retry = await screen.findByRole('button', { name: 'Tentar novamente' });
    failing = false;
    fireEvent.click(retry);
    expect(await screen.findByText('Actor a')).toBeTruthy();
  });
});
