import { renderHook } from '@testing-library/react';
import { useFormDraft } from '@/hooks/forms/useFormDraft';
import { clearUserData, expireSession, purgeForeignUserData } from '@/utils/userDataStorage';

jest.mock('@/hooks/auth/useViewerId');

import { useViewerId } from '@/hooks/auth/useViewerId';

const mockViewerId = useViewerId as jest.MockedFunction<typeof useViewerId>;

interface Draft {
  text: string;
}

const KEY = (formKey: string, viewer: string) => `user_drafts_${formKey}@${viewer}`;

const draftKeys = () => Object.keys(localStorage).filter(key => key.startsWith('user_drafts_'));

beforeEach(() => {
  localStorage.clear();
  mockViewerId.mockReturnValue('A');
});

describe('useFormDraft', () => {
  it('saves on change but not on the first run', () => {
    const { rerender } = renderHook(({ value }) => useFormDraft<Draft>('review', value), {
      initialProps: { value: { text: '' } },
    });
    expect(localStorage.getItem(KEY('review', 'A'))).toBeNull();
    rerender({ value: { text: 'hello' } });
    expect(JSON.parse(localStorage.getItem(KEY('review', 'A'))!)).toEqual({ v: 1, data: { text: 'hello' } });
  });

  it('does not save while the viewer is still loading', () => {
    mockViewerId.mockReturnValue(undefined);
    const { rerender } = renderHook(({ value }) => useFormDraft<Draft>('review', value), {
      initialProps: { value: { text: '' } },
    });
    rerender({ value: { text: 'hello' } });
    expect(draftKeys()).toEqual([]);
  });

  it('does not save the initial value when the viewer arrives after loading', () => {
    mockViewerId.mockReturnValue(undefined);
    const { rerender } = renderHook(({ value }) => useFormDraft<Draft>('review', value), {
      initialProps: { value: { text: '' } },
    });
    mockViewerId.mockReturnValue('A');
    rerender({ value: { text: '' } });
    expect(draftKeys()).toEqual([]);
    rerender({ value: { text: 'typed' } });
    expect(localStorage.getItem(KEY('review', 'A'))).not.toBeNull();
  });

  it('restores a saved draft', () => {
    localStorage.setItem(KEY('review', 'A'), JSON.stringify({ v: 1, data: { text: 'saved' } }));
    const { result } = renderHook(() => useFormDraft<Draft>('review', { text: '' }));
    expect(result.current.restore()).toEqual({ text: 'saved' });
  });

  it('drops a draft from another version', () => {
    localStorage.setItem(KEY('review', 'A'), JSON.stringify({ v: 2, data: { text: 'x' } }));
    const { result } = renderHook(() => useFormDraft<Draft>('review', { text: '' }));
    expect(result.current.restore()).toBeNull();
    expect(localStorage.getItem(KEY('review', 'A'))).toBeNull();
  });

  it('drops a corrupted draft', () => {
    localStorage.setItem(KEY('review', 'A'), '{not json');
    const { result } = renderHook(() => useFormDraft<Draft>('review', { text: '' }));
    expect(result.current.restore()).toBeNull();
    expect(localStorage.getItem(KEY('review', 'A'))).toBeNull();
  });

  it('discard removes the draft and the reset after it does not re-save', () => {
    const { result, rerender } = renderHook(({ value }) => useFormDraft<Draft>('review', value), {
      initialProps: { value: { text: '' } },
    });
    rerender({ value: { text: 'typed' } });
    expect(localStorage.getItem(KEY('review', 'A'))).not.toBeNull();
    result.current.discard();
    expect(localStorage.getItem(KEY('review', 'A'))).toBeNull();
    rerender({ value: { text: '' } });
    expect(localStorage.getItem(KEY('review', 'A'))).toBeNull();
    rerender({ value: { text: 'again' } });
    expect(JSON.parse(localStorage.getItem(KEY('review', 'A'))!)).toEqual({ v: 1, data: { text: 'again' } });
  });

  it('scopes the key to the viewer', () => {
    mockViewerId.mockReturnValue('B');
    const { rerender } = renderHook(({ value }) => useFormDraft<Draft>('review', value), {
      initialProps: { value: { text: '' } },
    });
    rerender({ value: { text: 'b draft' } });
    expect(localStorage.getItem(KEY('review', 'B'))).not.toBeNull();
    expect(localStorage.getItem(KEY('review', 'A'))).toBeNull();
  });
});

describe('session integration', () => {
  it('expireSession keeps drafts and clears the rest', () => {
    localStorage.setItem(KEY('review', 'A'), JSON.stringify({ v: 1, data: { text: 'mid-send' } }));
    localStorage.setItem('user_profile_A', JSON.stringify({ data: {} }));
    expireSession();
    expect(localStorage.getItem(KEY('review', 'A'))).not.toBeNull();
    expect(localStorage.getItem('user_profile_A')).toBeNull();
  });

  it('clearUserData removes drafts too', () => {
    localStorage.setItem(KEY('review', 'A'), JSON.stringify({ v: 1, data: { text: 'x' } }));
    clearUserData();
    expect(draftKeys()).toEqual([]);
  });

  it('purgeForeignUserData removes other viewers drafts and keeps its own', () => {
    localStorage.setItem(KEY('review', 'A'), JSON.stringify({ v: 1, data: { text: 'a' } }));
    localStorage.setItem(KEY('review', 'B'), JSON.stringify({ v: 1, data: { text: 'b' } }));
    purgeForeignUserData('B');
    expect(localStorage.getItem(KEY('review', 'B'))).not.toBeNull();
    expect(localStorage.getItem(KEY('review', 'A'))).toBeNull();
  });
});