import { useSyncExternalStore } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ListRestaurantView from '@/components/ui/lists/ListRestaurantView';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});
jest.mock('next/navigation', () => ({
  useSearchParams: () => {
    const search = useSyncExternalStore(
      (notify) => {
        window.addEventListener('test:url', notify);
        return () => window.removeEventListener('test:url', notify);
      },
      () => window.location.search,
    );
    return new URLSearchParams(search);
  },
}));

const restaurants = [
  { id: 'a', name: 'Zeca', location: 'Porto', price_per_person: 10, rating: 3, cuisine_types: [{ name: 'Sushi' }] },
  { id: 'b', name: 'Alma', location: 'Lisboa', price_per_person: 30, rating: 5, cuisine_types: [{ name: 'Pizza' }] },
  { id: 'c', name: 'Mesa', location: 'Porto', price_per_person: 20, rating: 4, cuisine_types: [{ name: 'Pizza' }] },
];

const realReplaceState = window.history.replaceState.bind(window.history);

function open(url: string) {
  realReplaceState(null, '', url);
  return render(<ListRestaurantView restaurants={restaurants} totalCount={3} />);
}

const names = () =>
  screen.getAllByRole('link').map((link) => restaurants.find((r) => link.textContent?.includes(r.name))?.name);
const searchBox = () => screen.getByLabelText('Pesquisar restaurantes') as HTMLInputElement;
const url = () => `${window.location.pathname}${window.location.search}`;

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(window.history, 'replaceState').mockImplementation((...args) => {
    realReplaceState(...args);
    window.dispatchEvent(new Event('test:url'));
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('ListRestaurantView', () => {
  it('restores search, cuisine, order and layout from the URL', () => {
    open('/lists/l1?search=porto&sort=nome&view=tiles');
    expect(searchBox().value).toBe('porto');
    expect(names()).toEqual(['Mesa', 'Zeca']);
    expect((screen.getByLabelText('Ordenar') as HTMLSelectElement).value).toBe('nome');
    expect(screen.getByLabelText('Mosaico').getAttribute('aria-pressed')).toBe('true');
  });

  it('writes the search after the pause and keeps it after a remount', () => {
    const { unmount } = open('/lists/l1?cuisines=Pizza');
    fireEvent.change(searchBox(), { target: { value: 'Alma' } });
    expect(searchBox().value).toBe('Alma');
    act(() => jest.advanceTimersByTime(300));
    expect(url()).toBe('/lists/l1?cuisines=Pizza&search=Alma');
    expect(names()).toEqual(['Alma']);
    unmount();
    render(<ListRestaurantView restaurants={restaurants} totalCount={3} />);
    expect(searchBox().value).toBe('Alma');
    expect(names()).toEqual(['Alma']);
  });

  it('leaves the defaults out of the URL', () => {
    open('/lists/l1');
    fireEvent.change(screen.getByLabelText('Ordenar'), { target: { value: 'preco' } });
    fireEvent.click(screen.getByLabelText('Mosaico'));
    fireEvent.click(screen.getByRole('button', { name: /Pizza/ }));
    expect(url()).toBe('/lists/l1?sort=preco&view=tiles&cuisine=Pizza');
    expect(names()).toEqual(['Mesa', 'Alma']);
    fireEvent.change(screen.getByLabelText('Ordenar'), { target: { value: 'ord' } });
    fireEvent.click(screen.getByLabelText('Lista'));
    fireEvent.click(screen.getByRole('button', { name: 'Todas' }));
    expect(url()).toBe('/lists/l1');
    expect(names()).toEqual(['Zeca', 'Alma', 'Mesa']);
  });

  it('clears an unmatched search, including text still being typed', () => {
    open('/lists/l1?search=nada');
    fireEvent.change(searchBox(), { target: { value: 'nada mesmo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Limpar pesquisa' }));
    act(() => jest.advanceTimersByTime(1000));
    expect(searchBox().value).toBe('');
    expect(url()).toBe('/lists/l1');
    expect(names()).toHaveLength(3);
  });
});
