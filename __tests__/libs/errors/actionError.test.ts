import { ActionTimeoutError, classifyActionError } from '@/libs/errors/actionError';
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
    expect(info.messageKey.length).toBeGreaterThan(0);
  });

  it('classifies the action limit and the fetcher timeout the same way', () => {
    const fromAction = classifyActionError(new ActionTimeoutError());
    const fromFetcher = classifyActionError(new Error('Request timeout'));
    expect(fromAction.kind).toBe('timeout');
    expect(fromFetcher.kind).toBe('timeout');
    expect(fromAction.retryable).toBe(true);
    expect(fromAction.messageKey).toBe(fromFetcher.messageKey);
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

  it('gives every kind its own message key', () => {
    const keys = [401, 403, 404, 409, 429, 500]
      .map(status => classifyActionError(new HttpError(status)).messageKey);
    keys.push(classifyActionError(new TypeError('x')).messageKey);
    keys.push(classifyActionError(new ActionTimeoutError()).messageKey);
    expect(new Set(keys).size).toBe(keys.length);
  });
});