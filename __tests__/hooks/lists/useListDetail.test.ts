import { act, renderHook, waitFor } from '@testing-library/react';
import { createTestClient, withClient } from '../../helpers/queryWrapper';
import { useListDetail } from '@/hooks/lists/useListDetail';

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: jest.fn(() => 'user-1') }));

const reply = (status: number, body: unknown) => ({ ok: status < 400, status, json: async () => body });
const fetchMock = jest.fn();

const listBody = { list: { id: 'list-1', name: 'Minha lista', restaurants: [] } };

function setup() {
  const client = createTestClient();
  return { client, ...renderHook(() => useListDetail('list-1'), { wrapper: withClient(client) }) };
}

describe('useListDetail', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('is ready when the list arrives', async () => {
    fetchMock.mockResolvedValue(reply(200, listBody));
    const { result } = setup();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.list?.name).toBe('Minha lista');
  });

  it('reports a missing list as not found', async () => {
    fetchMock.mockResolvedValue(reply(404, { error: 'not found' }));
    const { result } = setup();
    await waitFor(() => expect(result.current.status).toBe('notFound'));
    expect(result.current.list).toBeNull();
  });

  it('reports a server failure as error, not as not found', async () => {
    fetchMock.mockResolvedValue(reply(500, { error: 'boom' }));
    const { result } = setup();
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.list).toBeNull();
  });

  it('reports a network failure as error', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const { result } = setup();
    await waitFor(() => expect(result.current.status).toBe('error'));
  });

  it('recovers through retry after a server failure', async () => {
    fetchMock.mockResolvedValue(reply(500, { error: 'boom' }));
    const { result } = setup();
    await waitFor(() => expect(result.current.status).toBe('error'));
    fetchMock.mockResolvedValue(reply(200, listBody));
    await act(() => result.current.reload());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.list?.name).toBe('Minha lista');
  });
});