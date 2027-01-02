import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ScheduleMealModal from '@/components/ui/RestaurantDetails/ScheduleMealModal';

jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => key, lang: 'pt', setLang: jest.fn() }),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('@/components/ui/Modal', () => ({
  __esModule: true,
  default: ({ children }: any) => <div>{children}</div>,
}));

jest.mock('@/components/ui/icons/Icon', () => ({
  __esModule: true,
  default: () => <i />,
}));

jest.mock('@/hooks/auth/useAuthUser', () => ({
  useAuthUser: () => ({ user: { id: 'u1' } }),
}));

jest.mock('@/hooks/auth/useViewerId', () => ({
  useViewerId: () => null,
}));

jest.mock('@/hooks/data/useAfterWrite', () => ({
  useAfterWrite: () => jest.fn(),
}));

jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    success: jest.fn(),
    error: jest.fn(),
  }),
}));

jest.mock('@/components/ui/RestaurantDetails/steps/MealDetailsStep', () => ({
  __esModule: true,
  default: ({ onChange }: any) => (
    <input data-testid="date" onChange={(e) => onChange('date', e.target.value)} />
  ),
}));

jest.mock('@/components/ui/RestaurantDetails/steps/ParticipantsStep', () => ({
  __esModule: true,
  default: () => <div />,
}));

jest.mock('@/components/ui/RestaurantDetails/steps/ConfirmStep', () => ({
  __esModule: true,
  default: () => <div />,
}));

let uuid = 0;

function jsonResponse(ok: boolean, body: Record<string, unknown>) {
  return {
    ok,
    text: () => Promise.resolve(JSON.stringify(body)),
  };
}

function sentBodies(fetchMock: jest.Mock): any[] {
  return fetchMock.mock.calls
    .filter(([, init]: any[]) => init?.method === 'POST')
    .map(([, init]: any[]) => JSON.parse(init.body));
}

async function advanceToConfirm() {
  fireEvent.change(screen.getByTestId('date'), { target: { value: '2026-12-27' } });
  fireEvent.click(screen.getByText('Próximo'));
  fireEvent.click(screen.getByText('Próximo'));
  fireEvent.click(screen.getByText('Agendar'));
}

describe('ScheduleMealModal client id', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    uuid = 0;
    Object.defineProperty(global.crypto, 'randomUUID', {
      value: jest.fn(() => `uuid-${++uuid}`),
      configurable: true,
      writable: true,
    });
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
  });

  it('reuses the same client id when the first attempt fails and is retried', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(false, { error: 'Sem resposta' }))
      .mockResolvedValueOnce(jsonResponse(true, { data: { id: 'meal-1' } }));

    render(
      <ScheduleMealModal isOpen onClose={jest.fn()} restaurantName="Tarasca" restaurantId="r1" />
    );

    await advanceToConfirm();
    await waitFor(() => expect(sentBodies(fetchMock)).toHaveLength(1));
    await waitFor(() => expect(screen.getByText('Agendar')));

    fireEvent.click(screen.getByText('Agendar'));

    await waitFor(() => expect(sentBodies(fetchMock)).toHaveLength(2));
    const bodies = sentBodies(fetchMock);
    expect(bodies[0].id).toBe('uuid-1');
    expect(bodies[1].id).toBe('uuid-1');
  });

  it('issues a new client id when the content changes after going back', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(false, { error: 'Sem resposta' }))
      .mockResolvedValueOnce(jsonResponse(true, { data: { id: 'meal-1' } }));

    render(
      <ScheduleMealModal isOpen onClose={jest.fn()} restaurantName="Tarasca" restaurantId="r1" />
    );

    await advanceToConfirm();
    await waitFor(() => expect(sentBodies(fetchMock)).toHaveLength(1));

    fireEvent.click(screen.getByText('Voltar'));
    fireEvent.click(screen.getByText('Voltar'));
    fireEvent.change(screen.getByTestId('date'), { target: { value: '2026-12-28' } });
    fireEvent.click(screen.getByText('Próximo'));
    fireEvent.click(screen.getByText('Próximo'));
    fireEvent.click(screen.getByText('Agendar'));

    await waitFor(() => expect(sentBodies(fetchMock)).toHaveLength(2));
    const bodies = sentBodies(fetchMock);
    expect(bodies[0].id).toBe('uuid-1');
    expect(bodies[1].id).toBe('uuid-2');
  });

  it('sends a client id on the first attempt', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(true, { data: { id: 'meal-1' } }));

    render(
      <ScheduleMealModal isOpen onClose={jest.fn()} restaurantName="Tarasca" restaurantId="r1" />
    );

    await advanceToConfirm();

    await waitFor(() => expect(sentBodies(fetchMock)).toHaveLength(1));
    expect(sentBodies(fetchMock)[0].id).toBe('uuid-1');
  });
});