import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import ListComments from '@/components/ui/lists/ListComments';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

const MOCK_USER = { id: 'u1', user_metadata: { display_name: 'Eu', avatar_url: null } };

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'anon' }));
jest.mock('@/hooks/auth/useAuthUser', () => ({ useAuthUser: () => ({ user: MOCK_USER }) }));
jest.mock('@/components/ui/Tooltip', () => ({ TooltipFast: ({ children }: any) => <>{children}</> }));
jest.mock('@/components/ui/common/MentionText', () => ({ __esModule: true, default: ({ text }: any) => <span>{text}</span> }));
jest.mock('@/components/ui/common/MentionInput', () => ({
  __esModule: true,
  default: ({ value, onChange, placeholder }: any) => (
    <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
  ),
}));
jest.mock('@/components/loading/ToviSpinner', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/icons/Icon', () => ({ __esModule: true, default: () => <i /> }));
jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => key, lang: 'pt', setLang: jest.fn() }),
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

const mockShowActionToast = jest.fn();
const mockDismissActionToast = jest.fn();
jest.mock('@/components/ui/common/actionToast', () => ({
  showActionToast: (...args: any[]) => mockShowActionToast(...args),
  dismissActionToast: (...args: any[]) => mockDismissActionToast(...args),
}));

const comment = (id: string, text: string, overrides: Record<string, unknown> = {}) => ({
  id,
  list_id: 'a',
  user_id: 'u1',
  comment: text,
  created_at: '2026-01-01T10:00:00.000Z',
  updated_at: '2026-01-01T10:00:00.000Z',
  profiles: { display_name: 'Eu', avatar_url: null, user_id_code: 'FL000001' },
  ...overrides,
});

function jsonResponse(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

describe('ListComments fetch', () => {
  let fetchMock: jest.Mock;
  beforeEach(() => {
    fetchMock = jest.fn(() => Promise.resolve(jsonResponse(200, { comments: [] })));
    (global as any).fetch = fetchMock;
  });

  it('faz um só fetch por listId e outro quando muda', async () => {
    const { rerender } = render(<ListComments listId="a" isOwner={false} />, { wrapper: withClient(createTestClient()) });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    rerender(<ListComments listId="a" isOwner={false} highlightCommentId="x" />);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    rerender(<ListComments listId="b" isOwner={false} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock).toHaveBeenLastCalledWith('/api/lists/b/comments', expect.anything());
  });
});

describe('ListComments writes', () => {
  let fetchMock: jest.Mock;
  let serverComments: Array<ReturnType<typeof comment>>;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(global.crypto, 'randomUUID', {
      value: jest.fn(() => 'uuid-1'),
      configurable: true,
      writable: true,
    });
    serverComments = [comment('c1', 'Boa!')];
    fetchMock = jest.fn(async (url: string, options: any) => {
      const method = options?.method ?? 'GET';
      if (method === 'GET') return jsonResponse(200, { comments: serverComments });
      if (method === 'POST') return jsonResponse(200, { comment: comment('c-new', 'novo') });
      if (method === 'PUT') return jsonResponse(200, {});
      if (method === 'DELETE') return jsonResponse(200, {});
      return jsonResponse(200, {});
    });
    (global as any).fetch = fetchMock;
  });

  function renderComments(isOwner = true) {
    return render(<ListComments listId="a" isOwner={isOwner} />, { wrapper: withClient(createTestClient()) });
  }

  it('mostra o comentário como «a enviar» e confirma sem aviso', async () => {
    let resolvePost!: (value: unknown) => void;
    fetchMock.mockImplementation(async (url: string, options: any) => {
      const method = options?.method ?? 'GET';
      if (method === 'GET') return jsonResponse(200, { comments: serverComments });
      if (method === 'POST') {
        serverComments = [comment('c-new', 'novo'), ...serverComments];
        return new Promise(resolve => { resolvePost = resolve; });
      }
      return jsonResponse(200, {});
    });
    renderComments();
    await waitFor(() => expect(screen.getByText('Boa!')).toBeDefined());
    fireEvent.change(screen.getByPlaceholderText(/Escrever comentário/), { target: { value: 'novo' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar/ }));
    await waitFor(() => expect(screen.getByText('a enviar...')).toBeDefined());
    await act(async () => {
      resolvePost(jsonResponse(200, { comment: comment('c-new', 'novo') }));
    });
    await waitFor(() => expect(screen.queryByText('a enviar...')).toBeNull());
    expect(mockShowActionToast).not.toHaveBeenCalled();
  });

  it('marca «não enviado» com Tentar e Descartar quando o POST dá 500', async () => {
    fetchMock.mockImplementation(async (url: string, options: any) => {
      const method = options?.method ?? 'GET';
      if (method === 'GET') return jsonResponse(200, { comments: serverComments });
      if (method === 'POST') return jsonResponse(500, { error: 'down' });
      return jsonResponse(200, {});
    });
    renderComments();
    await waitFor(() => expect(screen.getByText('Boa!')).toBeDefined());
    fireEvent.change(screen.getByPlaceholderText(/Escrever comentário/), { target: { value: 'novo' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar/ }));
    await waitFor(() => expect(screen.getByText('não enviado')).toBeDefined());
    expect(mockShowActionToast).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Tentar' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Descartar' })).toBeDefined();
  });

  it('Tentar reenvia o mesmo id de cliente e limpa o estado de falha', async () => {
    let postCount = 0;
    const postedIds: string[] = [];
    fetchMock.mockImplementation(async (url: string, options: any) => {
      const method = options?.method ?? 'GET';
      if (method === 'GET') return jsonResponse(200, { comments: serverComments });
      if (method === 'POST') {
        postCount += 1;
        postedIds.push(JSON.parse(options.body).id);
        if (postCount === 1) return jsonResponse(500, { error: 'down' });
        serverComments = [comment('c-new', 'novo'), ...serverComments];
        return jsonResponse(200, { comment: comment('c-new', 'novo') });
      }
      return jsonResponse(200, {});
    });
    renderComments();
    await waitFor(() => expect(screen.getByText('Boa!')).toBeDefined());
    fireEvent.change(screen.getByPlaceholderText(/Escrever comentário/), { target: { value: 'novo' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar/ }));
    await waitFor(() => expect(screen.getByText('não enviado')).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Tentar' }));
    await waitFor(() => expect(screen.queryByText('não enviado')).toBeNull());
    expect(postCount).toBe(2);
    expect(postedIds[0]).toBe(postedIds[1]);
  });

  it('Descartar remove o comentário falhado', async () => {
    fetchMock.mockImplementation(async (url: string, options: any) => {
      const method = options?.method ?? 'GET';
      if (method === 'GET') return jsonResponse(200, { comments: serverComments });
      if (method === 'POST') return jsonResponse(500, { error: 'down' });
      return jsonResponse(200, {});
    });
    renderComments();
    await waitFor(() => expect(screen.getByText('Boa!')).toBeDefined());
    fireEvent.change(screen.getByPlaceholderText(/Escrever comentário/), { target: { value: 'novo' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar/ }));
    await waitFor(() => expect(screen.getByText('não enviado')).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    await waitFor(() => expect(screen.queryByText('não enviado')).toBeNull());
    expect(screen.queryByText('novo')).toBeNull();
  });

  it('repõe o comentário quando o DELETE dá 500', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    fetchMock.mockImplementation(async (url: string, options: any) => {
      const method = options?.method ?? 'GET';
      if (method === 'GET') return jsonResponse(200, { comments: serverComments });
      if (method === 'DELETE') return jsonResponse(500, { error: 'down' });
      return jsonResponse(200, {});
    });
    renderComments();
    await waitFor(() => expect(screen.getByText('Boa!')).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar comentário' }));
    await waitFor(() => expect(mockShowActionToast).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText('Boa!')).toBeDefined());
    confirmSpy.mockRestore();
  });

  it('repõe o texto quando o PUT dá 500', async () => {
    fetchMock.mockImplementation(async (url: string, options: any) => {
      const method = options?.method ?? 'GET';
      if (method === 'GET') return jsonResponse(200, { comments: serverComments });
      if (method === 'PUT') return jsonResponse(500, { error: 'down' });
      return jsonResponse(200, {});
    });
    renderComments();
    await waitFor(() => expect(screen.getByText('Boa!')).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Editar comentário' }));
    const textarea = screen.getByRole('textbox', { name: 'Editar comentário' });
    fireEvent.change(textarea, { target: { value: 'editado' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await waitFor(() => expect(mockShowActionToast).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText('Boa!')).toBeDefined());
  });
});