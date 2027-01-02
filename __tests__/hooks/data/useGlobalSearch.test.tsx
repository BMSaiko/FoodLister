import { act, renderHook } from '@testing-library/react';
import { useGlobalSearch } from '@/hooks/data/useGlobalSearch';
import { createTestClient, withClient } from '../../helpers/queryWrapper';

interface Pending {
  table: string;
  term: string;
  signal: AbortSignal;
  answer: (result: { data: unknown[] | null; error: { message: string } | null }) => void;
}

let pending: Pending[] = [];

jest.mock('@/hooks/auth/useViewerId', () => ({ useViewerId: () => 'u1' }));
jest.mock('@/libs/supabase/client', () => {
  const firstPattern = (filter: string) => {
    const match = filter.match(/ilike\.(.+?)(?=,|\)|$)/);
    return match ? match[1] : filter;
  };
  return {
    getClient: () => ({
      from: (table: string) => {
        let term = '';
        const query = {
          select: () => query,
          eq: () => query,
          limit: () => query,
          ilike: (_column: string, pattern: string) => { term = pattern; return query; },
          or: (filter: string) => { term = firstPattern(filter); return query; },
          and: (filter: string) => { term = firstPattern(filter); return query; },
          abortSignal: (signal: AbortSignal) =>
            new Promise(resolve => pending.push({ table, term, signal, answer: resolve })),
        };
        return query;
      },
    }),
  };
});

const requestsFor = (term: string) => pending.filter(request => request.term === `%${term}%`);

const answer = (term: string, name: string) => act(async () => {
  requestsFor(term).forEach(request => request.answer({
    data: request.table === 'restaurants' ? [{ id: name, slug: null, name, location: null }] : [],
    error: null,
  }));
  await jest.advanceTimersByTimeAsync(10);
});

const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(310); });

const start = () => renderHook(({ query }) => useGlobalSearch(query), {
  wrapper: withClient(createTestClient()),
  initialProps: { query: '' },
});

beforeEach(() => {
  pending = [];
  jest.useFakeTimers();
});
afterEach(() => jest.useRealTimers());

describe('useGlobalSearch', () => {
  it('asks once, after the reader stops typing', async () => {
    const { result, rerender } = start();
    expect(result.current).toEqual({ results: [], loading: false });
    rerender({ query: 't' });
    rerender({ query: 'ta' });
    rerender({ query: 'tasca ' });
    expect(result.current.loading).toBe(true);
    await settle();
    expect(pending.map(request => request.term)).toEqual(['%tasca%', '%tasca%', '%tasca%', '%tasca%']);
    await answer('tasca', 'Tasca');
    expect(result.current.results.map(({ title }) => title)).toEqual(['Tasca']);
    expect(result.current.loading).toBe(false);
  });

  it('ignores an old answer that arrives after the new one', async () => {
    const { result, rerender } = start();
    rerender({ query: 'old' });
    await settle();
    rerender({ query: 'new' });
    await settle();
    expect(requestsFor('old').every(request => request.signal.aborted)).toBe(true);
    await answer('new', 'New');
    await answer('old', 'Old');
    expect(result.current.results.map(({ title }) => title)).toEqual(['New']);
  });

  it('shows a repeated search without asking again', async () => {
    const { result, rerender } = start();
    rerender({ query: 'a' });
    await settle();
    await answer('a', 'A');
    rerender({ query: 'b' });
    await settle();
    await answer('b', 'B');
    const asked = pending.length;
    rerender({ query: 'a' });
    await settle();
    expect(result.current.results.map(({ title }) => title)).toEqual(['A']);
    expect(pending).toHaveLength(asked);
  });

  it('keeps the answers that worked when one of the lookups fails', async () => {
    const { result, rerender } = start();
    rerender({ query: 'x' });
    await settle();
    await act(async () => {
      requestsFor('x').forEach(request => request.answer(request.table === 'lists'
        ? { data: [{ id: 'l1', slug: null, name: 'List', description: null }], error: null }
        : { data: null, error: { message: 'down' } }));
      await jest.advanceTimersByTimeAsync(10);
    });
    expect(result.current.results.map(({ title }) => title)).toEqual(['List']);
  });

  it('clears at once when the box is emptied', async () => {
    const { result, rerender } = start();
    rerender({ query: 'a' });
    await settle();
    await answer('a', 'A');
    rerender({ query: '' });
    expect(result.current).toEqual({ results: [], loading: false });
  });
});
