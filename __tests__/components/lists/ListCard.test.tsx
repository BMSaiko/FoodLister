import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import ListCard from '@/components/ui/RestaurantManagement/ListCard';
import { queryKeys } from '@/libs/query/keys';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

jest.mock('@/hooks/auth/useViewerId',() => ({ useViewerId: () => 'A' }));
jest.mock('@/hooks/data/useAfterWrite', () => ({ useAfterWrite: () => jest.fn(() => Promise.resolve()) }));
jest.mock('@/components/ui/icons/Icon', () => ({ __esModule: true, default: () => <i /> }));
jest.mock('@/components/ui/lists/ListCardCover', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    success: jest.fn(),
    error: jest.fn(),
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));

const toastMock = toast as unknown as jest.Mock;

const KEY = queryKeys.viewer('A', 'list', 'a', 'like');

const jsonResponse = (body: unknown, ok = true, status = 200) => ({
  ok,
  status,
  json: () => Promise.resolve(body),
});

const list = {
  id: 'a',
  name: 'Jantar',
  like_count: 5,
  created_at: '2026-01-15T00:00:00Z',
  is_public: true,
  creator_id: 'u1',
  creator_display_name: 'Bruno',
};

let serverState = { count: 5, liked: false };

function setupFetch() {
  serverState = { count: 5, liked: false };
  const fetchMock = jest.fn((url: string, opts: any) => {
    if (opts?.method === 'POST') {
      const body = JSON.parse(opts.body);
      serverState = {
        count: Math.max(0, serverState.count + (body.liked === serverState.liked ? 0 : body.liked ? 1 : -1)),
        liked: body.liked,
      };
      return Promise.resolve(jsonResponse(serverState));
    }
    return Promise.resolve(jsonResponse(serverState));
  });
  (global as any).fetch = fetchMock;
  return fetchMock;
}

function renderCard() {
  const client = createTestClient();
  render(<ListCard list={list as any} />, { wrapper: withClient(client) });
  return { client, button: screen.getByLabelText('Gostar de Jantar') };
}

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
});

describe('ListCard like', () => {
  it('aplica o gosto no instante do toque, semeia da contagem e envia o estado desejado', async () => {
    const fetchMock = setupFetch();
    const { client, button } = renderCard();
    await act(async () => {
      fireEvent.click(button);
    });
    expect(client.getQueryData(KEY)).toMatchObject({ liked: true, count: 6 });
    const post = fetchMock.mock.calls.find(([, opts]: any) => opts?.method === 'POST');
    expect(post).toBeDefined();
    expect(JSON.parse(post![1].body)).toEqual({ liked: true });
  });

  it('um 500 reverte o coração e a contagem e avisa', async () => {
    setupFetch();
    (global as any).fetch = jest.fn((url: string, opts: any) =>
      opts?.method === 'POST'
        ? Promise.resolve(jsonResponse({ error: 'no' }, false, 500))
        : Promise.resolve(jsonResponse(serverState))
    );
    const { client, button } = renderCard();
    await act(async () => {
      fireEvent.click(button);
    });
    expect(client.getQueryData(KEY)).toMatchObject({ liked: false, count: 5 });
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:like:list:a');
  });
});

describe('ListCard delete', () => {
  const renderAdminCard = () => {
    const client = createTestClient();
    render(<ListCard list={list as any} isAdmin />, { wrapper: withClient(client) });
    return { client, button: screen.getByLabelText('Eliminar lista Jantar') };
  };

  it('um 500 avisa e mantém o cartão', async () => {
    setupFetch();
    (global as any).fetch = jest.fn((url: string, opts: any) =>
      opts?.method === 'DELETE'
        ? Promise.resolve(jsonResponse({ error: 'no' }, false, 500))
        : Promise.resolve(jsonResponse(serverState))
    );
    const { button } = renderAdminCard();
    await act(async () => {
      fireEvent.click(button);
    });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Erro ao eliminar lista'));
    expect(screen.getByLabelText('Eliminar lista Jantar')).toBeTruthy();
    expect(button.disabled).toBe(false);
  });

  it('a falha de rede avisa e mantém o cartão', async () => {
    setupFetch();
    (global as any).fetch = jest.fn((url: string, opts: any) =>
      opts?.method === 'DELETE'
        ? Promise.reject(new TypeError('NetworkError'))
        : Promise.resolve(jsonResponse(serverState))
    );
    const { button } = renderAdminCard();
    await act(async () => {
      fireEvent.click(button);
    });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Erro ao eliminar lista'));
    expect(button.disabled).toBe(false);
  });
});