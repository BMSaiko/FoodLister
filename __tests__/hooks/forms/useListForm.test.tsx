import { act, renderHook } from '@testing-library/react';
import { useListForm } from '@/hooks/forms/useListForm';
import { queryKeys } from '@/libs/query/keys';
import { createTestClient, withClient } from '../../helpers/queryWrapper';
import { toast } from 'react-toastify';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});
jest.mock('react-toastify', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

interface Outcome { data?: any; error?: any }

const chains: Array<{ table: string; log: Array<[string, any[]]> }> = [];
let resolver: (table: string, log: Array<[string, any[]]>) => Outcome;
let listsInsertOutcome: Outcome;
let existingListOutcome: Outcome;
let relationsOutcome: Outcome;

const mockFrom = (table: string) => {
  const entry = { table, log: [] as Array<[string, any[]]> };
  chains.push(entry);
  const chain: any = {};
  for (const method of ['select', 'eq', 'single', 'insert', 'order', 'in', 'update', 'delete', 'upsert', 'maybeSingle']) {
    chain[method] = (...args: any[]) => {
      entry.log.push([method, args]);
      return chain;
    };
  }
  chain.then = (resolve: any, reject: any) => Promise.resolve(resolver(table, entry.log)).then(resolve, reject);
  return chain;
};

jest.mock('@/libs/supabase/client', () => ({
  createClient: () => ({ from: (table: string) => mockFrom(table) }),
}));

function defaultResolver(table: string, log: Array<[string, any[]]>): Outcome {
  const methods = log.map(([m]) => m);
  if (table === 'restaurants') return { data: [], error: null };
  if (table === 'lists') {
    if (methods.includes('insert')) return listsInsertOutcome;
    if (methods.includes('single')) return existingListOutcome;
    return { data: null, error: null };
  }
  if (table === 'list_restaurants') return relationsOutcome;
  return { data: null, error: null };
}

const lists = queryKeys.viewer('u1', 'lists');

function setup() {
  const client = createTestClient();
  client.setQueryData(lists, {});
  const onSuccess = jest.fn();
  const { result } = renderHook(() => useListForm({ onSuccess }), { wrapper: withClient(client) });
  return { client, onSuccess, result };
}

async function fillAndSave(result: any, name = 'Jantares'): Promise<string | null> {
  await act(async () => {
    result.current.setFieldValue('name', name);
    result.current.addRestaurant({ id: 'r1', name: 'Tasca' });
  });
  let saved: string | null = null;
  await act(async () => {
    saved = await result.current.saveList('u1', 'Ana');
  });
  return saved;
}

const listInsertPayloads = () =>
  chains
    .filter(entry => entry.table === 'lists' && entry.log.some(([m]) => m === 'insert'))
    .map(entry => entry.log.find(([m]) => m === 'insert')![1][0][0]);

const relationsUpserts = () =>
  chains.filter(entry => entry.table === 'list_restaurants' && entry.log.some(([m]) => m === 'upsert'));

let uuid = 0;

describe('useListForm', () => {
  let errorLog: jest.SpyInstance;

  beforeEach(() => {
    errorLog = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.clearAllMocks();
    chains.length = 0;
    uuid = 0;
    Object.defineProperty(global.crypto, 'randomUUID', {
      value: jest.fn(() => `uuid-${++uuid}`),
      configurable: true,
      writable: true,
    });
    listsInsertOutcome = { data: [{ id: 'l1' }], error: null };
    existingListOutcome = { data: null, error: null };
    relationsOutcome = { error: null };
    resolver = defaultResolver;
  });

  afterEach(() => errorLog.mockRestore());

  it('refreshes the lists after a save', async () => {
    const { client, onSuccess, result } = setup();
    await fillAndSave(result);
    expect(onSuccess).toHaveBeenCalledWith('l1');
    expect(client.getQueryState(lists)?.isInvalidated).toBe(true);
  });

  it('refreshes the lists when the list was created but its restaurants were not', async () => {
    relationsOutcome = { error: { message: 'down' } };
    const { client, onSuccess, result } = setup();
    await fillAndSave(result);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(client.getQueryState(lists)?.isInvalidated).toBe(true);
  });

  it('leaves the lists alone when nothing was written', async () => {
    listsInsertOutcome = { error: { message: 'down' } };
    const { client, onSuccess, result } = setup();
    await fillAndSave(result);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(client.getQueryState(lists)?.isInvalidated).toBe(false);
  });

  it('returns the existing list when the first response was lost', async () => {
    listsInsertOutcome = { error: { code: '23505', message: 'duplicate key value' } };
    existingListOutcome = { data: { id: 'l-existing', creator_id: 'u1' }, error: null };
    const { client, onSuccess, result } = setup();
    const saved = await fillAndSave(result);
    expect(saved).toBe('l-existing');
    expect(onSuccess).toHaveBeenCalledWith('l-existing');
    expect(relationsUpserts()).toHaveLength(1);
    expect(toast.success).toHaveBeenCalled();
    expect(client.getQueryState(lists)?.isInvalidated).toBe(true);
  });

  it('errors when the client id belongs to another creator', async () => {
    listsInsertOutcome = { error: { code: '23505', message: 'duplicate key value' } };
    existingListOutcome = { data: { id: 'l-other', creator_id: 'u2' }, error: null };
    const { client, onSuccess, result } = setup();
    const saved = await fillAndSave(result);
    expect(saved).toBeNull();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
    expect(client.getQueryState(lists)?.isInvalidated).toBe(false);
  });

  it('reuses the client id after a failure with the same content', async () => {
    listsInsertOutcome = { error: { message: 'down' } };
    const { result } = setup();
    await fillAndSave(result);
    await fillAndSave(result);
    const payloads = listInsertPayloads();
    expect(payloads).toHaveLength(2);
    expect(payloads[0].id).toBe('uuid-1');
    expect(payloads[1].id).toBe('uuid-1');
  });

  it('issues a new client id when the content changes', async () => {
    listsInsertOutcome = { error: { message: 'down' } };
    const { result } = setup();
    await fillAndSave(result);
    await fillAndSave(result, 'Outras');
    const payloads = listInsertPayloads();
    expect(payloads).toHaveLength(2);
    expect(payloads[0].id).toBe('uuid-1');
    expect(payloads[1].id).toBe('uuid-2');
  });
});