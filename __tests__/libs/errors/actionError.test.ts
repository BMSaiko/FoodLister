import { ACTION_ERROR_MESSAGES, ActionTimeoutError, classifyActionError } from '@/libs/errors/actionError';
import { HttpError } from '@/libs/query/fetcher';

describe('classifyActionError', () => {
  it.each([
    [401, 'unauthorized', false, true],
    [403, 'forbidden', false, false],
    [404, 'notFound', false, false],
    [409, 'conflict', false, false],
    [429, 'rateLimited', true, false],
    [500, 'server', true, false],
    [503, 'server', true, false],
  ])('maps HTTP %i to %s', (status, kind, retryable, signIn) => {
    const info = classifyActionError(new HttpError(status));
    expect(info.kind).toBe(kind);
    expect(info.retryable).toBe(retryable);
    expect(info.signIn).toBe(signIn);
    expect(info.status).toBe(status);
    expect(ACTION_ERROR_MESSAGES[info.kind].length).toBeGreaterThan(0);
  });

  it('classifies the action limit and the fetcher timeout the same way', () => {
    const fromAction = classifyActionError(new ActionTimeoutError());
    const fromFetcher = classifyActionError(new Error('Request timeout'));
    expect(fromAction.kind).toBe('timeout');
    expect(fromFetcher.kind).toBe('timeout');
    expect(fromAction.retryable).toBe(true);
    expect(ACTION_ERROR_MESSAGES[fromAction.kind]).toBe(ACTION_ERROR_MESSAGES[fromFetcher.kind]);
  });

  it('classifies network failures as retryable', () => {
    const info = classifyActionError(new TypeError('Failed to fetch'));
    expect(info.kind).toBe('network');
    expect(info.retryable).toBe(true);
  });

  it('falls back to a retryable unknown', () => {
    const info = classifyActionError('boom');
    expect(info.kind).toBe('unknown');
    expect(info.retryable).toBe(true);
  });

  it('gives every kind its own message', () => {
    const messages = Object.values(ACTION_ERROR_MESSAGES);
    expect(new Set(messages).size).toBe(messages.length);
    expect(messages.length).toBe(Object.keys(ACTION_ERROR_MESSAGES).length);
  });
});