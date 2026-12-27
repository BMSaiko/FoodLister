import { renderHook } from '@testing-library/react';
import { useStableClientId } from '@/hooks/forms/useStableClientId';

let uuid = 0;

beforeEach(() => {
  uuid = 0;
  Object.defineProperty(global.crypto, 'randomUUID', {
    value: jest.fn(() => `uuid-${++uuid}`),
    configurable: true,
    writable: true,
  });
});

describe('useStableClientId', () => {
  it('reuses the same id while the content key is unchanged', () => {
    const { result } = renderHook(() => useStableClientId());
    expect(result.current.getClientId('key-a')).toBe('uuid-1');
    expect(result.current.getClientId('key-a')).toBe('uuid-1');
  });

  it('issues a new id when the content key changes', () => {
    const { result } = renderHook(() => useStableClientId());
    expect(result.current.getClientId('key-a')).toBe('uuid-1');
    expect(result.current.getClientId('key-b')).toBe('uuid-2');
    expect(result.current.getClientId('key-b')).toBe('uuid-2');
  });

  it('issues a fresh id after clear even with the same key', () => {
    const { result } = renderHook(() => useStableClientId());
    expect(result.current.getClientId('key-a')).toBe('uuid-1');
    result.current.clearClientId();
    expect(result.current.getClientId('key-a')).toBe('uuid-2');
  });
});