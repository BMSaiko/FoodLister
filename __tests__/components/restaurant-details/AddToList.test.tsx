import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AddToList from '@/components/ui/RestaurantDetails/AddToList';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

jest.mock('@/libs/supabase/client', () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
    from: (table: string) => {
      const chain: any = {};
      chain.select = () => chain;
      chain.eq = () => chain;
      chain.order = () => chain;
      chain.then = (resolve: any, reject: any) =>
        Promise.resolve(
          table === 'lists'
            ? { data: [{ id: 'l1', name: 'Jantares' }], error: null }
            : { data: [], error: null }
        ).then(resolve, reject);
      return chain;
    },
  }),
}));

jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => key, lang: 'pt', setLang: jest.fn() }),
}));

jest.mock('@/components/ui/icons/Icon', () => ({
  __esModule: true,
  default: () => <i />,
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

async function openMenu() {
  render(<AddToList restaurantId="r1" />, { wrapper: withClient(createTestClient()) });
  fireEvent.click(screen.getByRole('button', { name: /Listas/i }));
  await waitFor(() => expect(screen.getByRole('menuitem')).toBeDefined());
}

describe('AddToList', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
  });

  it('marks the list after a successful add', async () => {
    fetchMock.mockResolvedValue({ status: 201, ok: true, json: async () => ({}) });
    await openMenu();
    fireEvent.click(screen.getByRole('menuitem'));
    await waitFor(() => expect(screen.getByText('Na lista')).toBeDefined());
    expect(mockShowActionToast).not.toHaveBeenCalled();
  });

  it('unmarks the list when the server answers 500', async () => {
    fetchMock.mockResolvedValue({ status: 500, ok: false, json: async () => ({ error: 'down' }) });
    await openMenu();
    fireEvent.click(screen.getByRole('menuitem'));
    await waitFor(() => expect(mockShowActionToast).toHaveBeenCalled());
    expect(screen.queryByText('Na lista')).toBeNull();
  });

  it('unmarks the list when there is no network', async () => {
    fetchMock.mockRejectedValue(new Error('Network request failed'));
    await openMenu();
    fireEvent.click(screen.getByRole('menuitem'));
    await waitFor(() => expect(mockShowActionToast).toHaveBeenCalled());
    expect(screen.queryByText('Na lista')).toBeNull();
  });
});