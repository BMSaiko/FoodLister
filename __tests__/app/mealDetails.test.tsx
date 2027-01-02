import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import MealDetailsPage from '@/app/meals/[id]/page';
import { queryKeys } from '@/libs/query/keys';
import { createTestClient, withClient } from '../helpers/queryWrapper';
import type { AgendaMeal } from '@/libs/meals/agenda';

const mockPush = jest.fn();

jest.mock('next/navigation', () => ({
  useParams: () => ({ id: 'meal-1' }),
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/hooks/navigation/useSmartBackNavigation', () => ({
  useSmartBackNavigation: () => ({ navigateBack: jest.fn() }),
}));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));
jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'user-1' }));
jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text, lang: 'pt', setLang: jest.fn() }) }));
jest.mock('@/components/ui/Modal', () => ({
  __esModule: true,
  default: ({ isOpen, children }: any) => (isOpen ? <div>{children}</div> : null),
}));
jest.mock('@/components/loading/ToviLoader', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/ui/icons/Icon', () => ({ __esModule: true, default: () => <i /> }));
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

const meal = (overrides: Record<string, unknown> = {}) => ({
  id: 'meal-1',
  restaurantId: 'rest-1',
  organizerId: 'user-2',
  mealDate: '2030-01-15',
  mealTime: '19:00',
  mealType: 'jantar',
  durationMinutes: 120,
  googleCalendarLink: null,
  createdAt: '2026-01-01T00:00:00Z',
  restaurant: { id: 'rest-1', slug: 'rest-1', name: 'Restaurante A', location: 'Lisboa', description: null, image: null },
  organizer: { userId: 'user-2', displayName: 'Organizador', avatarUrl: null, userIdCode: 'USR-002' },
  participants: [
    { id: 'p1', userId: 'user-1', status: 'pending', profile: { userId: 'user-1', displayName: 'Eu', avatarUrl: null, userIdCode: 'USR-001' } },
    { id: 'p2', userId: 'user-2', status: 'pending', profile: { userId: 'user-2', displayName: 'Organizador', avatarUrl: null, userIdCode: 'USR-002' } },
  ],
  isOrganizer: false,
  participantStatus: 'pending',
  ...overrides,
});

const agendaEntry = (id: string, name: string): AgendaMeal => ({
  id,
  role: 'organized',
  mealType: 'jantar',
  date: '2030-01-15',
  time: '19:00',
  participants: 2,
  name,
  location: null,
  image: null,
});

const json = (body: unknown, ok = true, status = 200) => ({ ok, status, json: async () => body });

async function settle() {
  await act(async () => {
    for (let i = 0; i < 50; i++) await Promise.resolve();
  });
}

function setup(currentMeal: ReturnType<typeof meal>, replies: { patch?: any; del?: any } = {}) {
  const client = createTestClient();
  client.setQueryData(queryKeys.viewer('user-1', 'meals'), [agendaEntry('meal-1', 'Restaurante A'), agendaEntry('meal-2', 'Restaurante B')]);
  const fetchMock = jest.fn(async (url: string, opts: any = {}) => {
    const method = opts?.method ?? 'GET';
    if (method === 'GET') return json({ data: currentMeal });
    if (method === 'PATCH') return replies.patch ?? json({ data: { user_id: 'user-1' } });
    if (method === 'DELETE') return replies.del ?? json({ message: 'ok' });
    return json({ error: 'not found' }, false, 404);
  });
  (global as any).fetch = fetchMock;
  const utils = render(<MealDetailsPage />, { wrapper: withClient(client) });
  return { client, fetchMock, ...utils };
}

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
  mockPush.mockReset();
});

describe('MealDetailsPage — resposta a convite', () => {
  it('marca a presença no instante do toque, sem aviso de sucesso', async () => {
    let resolvePatch!: (value: unknown) => void;
    const gate = new Promise(resolve => { resolvePatch = resolve; });
    setup(meal(), { patch: gate });
    await screen.findAllByText('Confirmar Presença');
    fireEvent.click(screen.getAllByText('Confirmar Presença')[0].closest('button')!);
    await waitFor(() => expect(screen.getAllByText('Aceite ✓')).toHaveLength(2));
    expect(toast.success).not.toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
    resolvePatch(json({ data: { user_id: 'user-1' } }));
    await settle();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('500 ao aceitar reverte o botão e avisa uma vez', async () => {
    setup(meal(), { patch: json({ error: 'no' }, false, 500) });
    await screen.findAllByText('Confirmar Presença');
    fireEvent.click(screen.getAllByText('Confirmar Presença')[0].closest('button')!);
    await settle();
    await waitFor(() => expect(screen.getAllByText('Confirmar Presença')).toHaveLength(2));
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:meal-rsvp:meal:meal-1');
  });

  it('sem rede ao recusar repõe o estado e avisa', async () => {
    const offline = Promise.reject(new TypeError('Failed to fetch'));
    offline.catch(() => {});
    setup(meal(), { patch: offline });
    await screen.findAllByText('Recusar');
    fireEvent.click(screen.getAllByText('Recusar')[0].closest('button')!);
    await settle();
    await waitFor(() => expect(screen.getAllByText('Recusar')).toHaveLength(2));
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:meal-rsvp:meal:meal-1');
  });
});

describe('MealDetailsPage — eliminar refeição', () => {
  it('navega logo, remove da lista no toque e não avisa', async () => {
    const { client } = setup(meal({ isOrganizer: true }));
    await screen.findByText('Eliminar refeição');
    fireEvent.click(screen.getByText('Eliminar refeição'));
    fireEvent.click(screen.getByText('Eliminar'));
    await settle();
    expect(mockPush).toHaveBeenCalledWith('/meals');
    const list = client.getQueryData<AgendaMeal[]>(queryKeys.viewer('user-1', 'meals'));
    expect(list?.map(entry => entry.id)).toEqual(['meal-2']);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('500 ao eliminar repõe a refeição na lista e avisa', async () => {
    const { client } = setup(meal({ isOrganizer: true }), { del: json({ error: 'no' }, false, 500) });
    await screen.findByText('Eliminar refeição');
    fireEvent.click(screen.getByText('Eliminar refeição'));
    fireEvent.click(screen.getByText('Eliminar'));
    await settle();
    expect(mockPush).toHaveBeenCalledWith('/meals');
    await waitFor(() => {
      const list = client.getQueryData<AgendaMeal[]>(queryKeys.viewer('user-1', 'meals'));
      expect(list?.map(entry => entry.id)).toEqual(['meal-1', 'meal-2']);
    });
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:delete-meal:meal:meal-1');
  });
});