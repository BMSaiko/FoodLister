import { act, renderHook } from '@testing-library/react';
import {
  choiceField,
  flagField,
  listField,
  numberField,
  textField,
  useUrlState,
  type UrlSchema,
} from '@/hooks/navigation/useUrlState';

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

interface State {
  cuisines: string[];
  priceMin: number | null;
  radius: number;
  near: boolean;
  sort: 'recent' | 'name';
  location: string;
}

const schema: UrlSchema<State> = {
  cuisines: listField('cuisines'),
  priceMin: numberField('price_min', null, { min: 0 }),
  radius: numberField('radius', 10, { min: 1, max: 50 }),
  near: flagField('near'),
  sort: choiceField('sort', ['recent', 'name'] as const, 'recent'),
  location: textField('location'),
};

const defaults: State = {
  cuisines: [],
  priceMin: null,
  radius: 10,
  near: false,
  sort: 'recent',
  location: '',
};

function open(url: string) {
  window.history.replaceState(null, '', url);
  return renderHook(() => useUrlState(schema));
}

describe('useUrlState', () => {
  it('returns the defaults without parameters', () => {
    const { result } = open('/restaurants');
    expect(result.current[0]).toEqual(defaults);
  });

  it('reads every kind of field from the URL', () => {
    const { result } = open(
      '/restaurants?cuisines=Sushi,Pizza&price_min=0&radius=25&near=1&sort=name&location=Porto',
    );
    expect(result.current[0]).toEqual({
      cuisines: ['Sushi', 'Pizza'],
      priceMin: 0,
      radius: 25,
      near: true,
      sort: 'name',
      location: 'Porto',
    });
  });

  it('falls back on invalid values', () => {
    const { result } = open('/restaurants?price_min=abc&radius=900&near=yes&sort=constructor&cuisines=,,');
    expect(result.current[0]).toEqual(defaults);
  });

  it('keeps foreign parameters and the hash when writing', () => {
    const { result } = open('/restaurants?search=ramen&utm=x#top');
    act(() => result.current[1]({ location: 'Porto' }));
    expect(window.location.search).toBe('?search=ramen&utm=x&location=Porto');
    expect(window.location.hash).toBe('#top');
  });

  it('omits defaults and leaves a clean path', () => {
    const { result } = open('/restaurants?location=Porto&radius=25');
    act(() => result.current[1](defaults));
    expect(window.location.pathname + window.location.search).toBe('/restaurants');
  });

  it('does not lose two updates made before a render', () => {
    const { result } = open('/restaurants');
    act(() => {
      result.current[1]((current) => ({ cuisines: [...current.cuisines, 'Sushi'] }));
      result.current[1]((current) => ({ cuisines: [...current.cuisines, 'Pizza'] }));
    });
    expect(new URLSearchParams(window.location.search).get('cuisines')).toBe('Sushi,Pizza');
  });

  it('replaces the history entry and skips writes without changes', () => {
    const { result } = open('/restaurants?location=Porto');
    const length = window.history.length;
    const replace = jest.spyOn(window.history, 'replaceState');
    act(() => result.current[1]({ location: 'Porto' }));
    expect(replace).not.toHaveBeenCalled();
    act(() => result.current[1]({ location: 'Braga' }));
    expect(replace).toHaveBeenCalledTimes(1);
    expect(window.history.length).toBe(length);
    replace.mockRestore();
  });

  it('keeps the same state object when only foreign parameters change', () => {
    const { result, rerender } = open('/restaurants?location=Porto');
    const before = result.current[0];
    window.history.replaceState(null, '', '/restaurants?location=Porto&page=2');
    rerender();
    expect(result.current[0]).toBe(before);
  });
});
