import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ListCollaborators from '@/components/ui/lists/ListCollaborators';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

const mockCollab = {
  id: 'c1',
  list_id: 'l1',
  user_id: 'u1',
  role: 'editor' as const,
  created_at: '2026-12-26T00:00:00.000Z',
  profiles: { display_name: 'Ana', avatar_url: null },
};

const mockQueryKey = ['lists', 'l1', 'collaborators'];

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});
jest.mock('@/hooks/lists/useListPart', () => ({
  useListPart: () => ({
    data: { collaborators: [mockCollab] },
    loading: false,
    queryKey: mockQueryKey,
  }),
}));

jest.mock('@/components/ui/Tooltip', () => ({
  TooltipFast: ({ children }: any) => <>{children}</>,
}));

jest.mock('@/components/ui/icons/Icon', () => ({
  __esModule: true,
  default: () => <i />,
}));

jest.mock('@/components/loading/ToviLoader', () => ({
  __esModule: true,
  default: () => <div />,
}));

jest.mock('@/components/loading/ToviSpinner', () => ({
  __esModule: true,
  default: () => <div />,
}));

jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

const mockShowActionToast = jest.fn();
const mockDismissActionToast = jest.fn();
jest.mock('@/components/ui/common/actionToast', () => ({
  showActionToast: (...args: any[]) => mockShowActionToast(...args),
  dismissActionToast: (...args: any[]) => mockDismissActionToast(...args),
}));

function renderWithClient() {
  const client = createTestClient();
  client.setQueryData(mockQueryKey, { collaborators: [mockCollab] });
  render(<ListCollaborators listId="l1" isOwner />, { wrapper: withClient(client) });
  return client;
}

describe('ListCollaborators', () => {
  let fetchMock: jest.Mock;
  let confirmSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
    confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
  });

  afterEach(() => confirmSpy.mockRestore());

  it('restores the collaborator when the server answers 500', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: 'down' }) });
    const client = renderWithClient();

    fireEvent.click(screen.getByRole('button', { name: /Remover Ana/i }));

    await waitFor(() => expect(mockShowActionToast).toHaveBeenCalled());
    const data = client.getQueryData(mockQueryKey) as any;
    expect(data.collaborators).toHaveLength(1);
    expect(data.collaborators[0].id).toBe('c1');
  });

  it('restores the collaborator when there is no network', async () => {
    fetchMock.mockRejectedValue(new Error('Network request failed'));
    const client = renderWithClient();

    fireEvent.click(screen.getByRole('button', { name: /Remover Ana/i }));

    await waitFor(() => expect(mockShowActionToast).toHaveBeenCalled());
    const data = client.getQueryData(mockQueryKey) as any;
    expect(data.collaborators).toHaveLength(1);
    expect(data.collaborators[0].id).toBe('c1');
  });

  it('removes the optimistic collaborator when the add fails', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes('/api/users/search')) {
        return {
          ok: true,
          json: async () => ({
            data: [{ id: 'u2', name: 'Bruno', profileImage: null, userIdCode: 'FL000002' }],
          }),
        };
      }
      return { ok: false, status: 500, json: async () => ({ error: 'down' }) };
    });
    const client = renderWithClient();

    fireEvent.click(screen.getByRole('button', { name: /Convidar/i }));
    fireEvent.change(screen.getByPlaceholderText(/Pesquisar por nome ou código/), {
      target: { value: 'bruno' },
    });

    await waitFor(() => expect(screen.getByRole('button', { name: /Bruno/i })).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: /Bruno/i }));
    fireEvent.click(screen.getByRole('button', { name: /Adicionar/i }));

    await waitFor(() => expect(mockShowActionToast).toHaveBeenCalled());
    const data = client.getQueryData(mockQueryKey) as any;
    expect(data.collaborators).toHaveLength(1);
    expect(data.collaborators.some((c: any) => c.user_id === 'u2')).toBe(false);
  });
});