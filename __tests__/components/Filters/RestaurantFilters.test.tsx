import { useState } from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react';
import RestaurantFilters from '@/components/ui/Filters/RestaurantFilters';
import { DEFAULT_RESTAURANT_FILTERS as base } from '@/hooks/restaurants/restaurantFilterState';

jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => key, lang: 'pt', setLang: jest.fn() }),
}));

const onFilters = jest.fn();

function Controlled({ initial = base, cuisines = [] as string[] }) {
  const [filters, setFilters] = useState(initial);
  onFilters(filters);
  return (
    <>
      <RestaurantFilters variant="mock" cuisineOptions={cuisines} filters={filters} onFiltersChange={setFilters} />
      <button onClick={() => setFilters(base)}>reset</button>
    </>
  );
}

beforeEach(() => onFilters.mockClear());
afterEach(() => jest.useRealTimers());

describe('RestaurantFilters', () => {
  it('uses cuisineOptions and hands the new state to the parent', () => {
    render(<Controlled cuisines={['Italiana', 'Japonesa']} />);
    fireEvent.click(screen.getByRole('button', { name: 'Japonesa' }));
    expect(onFilters).toHaveBeenLastCalledWith({ ...base, cuisines: ['Japonesa'] });
    expect(screen.getByRole('button', { name: 'Japonesa' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('counts a location restored from the URL and lets it be cleared with the panel closed', () => {
    render(<Controlled initial={{ ...base, location: 'Porto' }} />);
    expect(screen.getByRole('button', { name: 'Filtros (1)' }).getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(onFilters).toHaveBeenLastCalledWith(base);
    expect(screen.queryByRole('button', { name: 'Limpar' })).toBeNull();
  });

  it('does not write on mount', () => {
    const onFiltersChange = jest.fn();
    render(<RestaurantFilters variant="mock" cuisineOptions={[]} filters={{ ...base, ratingMin: 4 }} onFiltersChange={onFiltersChange} />);
    expect(onFiltersChange).not.toHaveBeenCalled();
  });

  it('keeps every letter while typing and commits once after the pause', () => {
    jest.useFakeTimers();
    render(<Controlled />);
    fireEvent.click(screen.getByRole('button', { name: /Filtros/ }));
    const input = screen.getByPlaceholderText('Cidade, país...') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Por' } });
    act(() => { jest.advanceTimersByTime(300); });
    expect(onFilters).toHaveBeenLastCalledWith({ ...base, location: 'Por' });
    fireEvent.change(input, { target: { value: 'Port' } });
    fireEvent.change(input, { target: { value: 'Porto' } });
    expect(input.value).toBe('Porto');
    expect(onFilters).toHaveBeenLastCalledWith({ ...base, location: 'Por' });
    act(() => { jest.advanceTimersByTime(300); });
    expect(input.value).toBe('Porto');
    expect(onFilters).toHaveBeenLastCalledWith({ ...base, location: 'Porto' });
  });

  it('commits on blur and follows an outside reset', () => {
    render(<Controlled />);
    fireEvent.click(screen.getByRole('button', { name: /Filtros/ }));
    const input = screen.getByPlaceholderText('Min') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '1.0' } });
    fireEvent.blur(input);
    expect(onFilters).toHaveBeenLastCalledWith({ ...base, priceMin: 1 });
    expect(input.value).toBe('1.0');
    fireEvent.click(screen.getByText('reset'));
    expect(input.value).toBe('');
  });

  it('onActiveChange reflete filtros ativos', () => {
    const onActiveChange = jest.fn();
    render(<RestaurantFilters variant="mock" cuisineOptions={['Italiana']} onActiveChange={onActiveChange} />);
    expect(onActiveChange).toHaveBeenLastCalledWith(false);
    fireEvent.click(screen.getByRole('button', { name: 'Italiana' }));
    expect(onActiveChange).toHaveBeenLastCalledWith(true);
  });

  it('modo cliente (roulette/listas): onFiltered continua a filtrar localmente', () => {
    const onFiltered = jest.fn();
    const restaurants = [
      { id: '1', name: 'A', visited: false, cuisine_types: [{ cuisine_type: { name: 'Italiana' } }] },
      { id: '2', name: 'B', visited: false, cuisine_types: [{ cuisine_type: { name: 'Japonesa' } }] },
    ];
    render(<RestaurantFilters variant="mock" restaurants={restaurants} onFiltered={onFiltered} />);
    fireEvent.click(screen.getByRole('button', { name: /Japonesa/ }));
    expect(onFiltered).toHaveBeenLastCalledWith([restaurants[1]]);
  });

  it('settles when the parent passes a new onFiltered on every render', () => {
    const restaurants = [{ id: '1', name: 'A', visited: false, cuisine_types: [] }];
    const onFiltered = jest.fn();
    function Parent() {
      const [shown, setShown] = useState<unknown[]>([]);
      return (
        <>
          <output>{shown.length}</output>
          <RestaurantFilters
            variant="mock"
            restaurants={restaurants}
            onFiltered={(filtered) => {
              onFiltered(filtered);
              if (onFiltered.mock.calls.length < 20) setShown([...filtered]);
            }}
          />
        </>
      );
    }
    render(<Parent />);
    expect(screen.getByRole('status').textContent).toBe('1');
    expect(onFiltered).toHaveBeenCalledTimes(1);
  });
});
