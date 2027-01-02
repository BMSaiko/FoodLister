import { act, render } from '@testing-library/react';
import { RestaurantGrid } from '@/components/ui/RestaurantList/RestaurantGrid';
import type { RestaurantWithDetails } from '@/libs/types';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

jest.mock('@/components/ui/RestaurantCard', () => ({
  __esModule: true,
  default: ({ restaurant }: { restaurant: { id: string } }) => <article>{restaurant.id}</article>,
}));

interface Watcher {
  notify: (entries: { isIntersecting: boolean; height: number; target?: Element }[]) => void;
  targets: Element[];
  active: boolean;
}

const watchers: Watcher[] = [];
const visitEntry = (key: string) => Object.assign(window, { navigation: { currentEntry: { key } } });
const nativeObserver = window.IntersectionObserver;

beforeEach(() => {
  watchers.length = 0;
  visitEntry('grid');
  window.IntersectionObserver = class {
    private readonly watcher: Watcher;
    constructor(callback: IntersectionObserverCallback) {
      this.watcher = {
        active: true,
        targets: [],
        notify: (entries) =>
          callback(
            entries.map(({ isIntersecting, height, target }) => ({ isIntersecting, target, boundingClientRect: { height } })) as IntersectionObserverEntry[],
            this as unknown as IntersectionObserver,
          ),
      };
      watchers.push(this.watcher);
    }
    observe(target: Element) {
      this.watcher.targets.push(target);
    }
    unobserve() {}
    disconnect() {
      this.watcher.active = false;
    }
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  delete (window as { navigation?: unknown }).navigation;
  window.IntersectionObserver = nativeObserver;
});

const restaurants = (prefix: string, length: number) =>
  Array.from({ length }, (_, index) => ({ id: `${prefix}-${index}` })) as unknown as RestaurantWithDetails[];

const watcherOf = (target: Element) => {
  const found = watchers.find((watcher) => watcher.active && watcher.targets.includes(target));
  if (!found) throw new Error('element is not observed');
  return found;
};

const chunkOf = (container: HTMLElement) => container.querySelector('.space-y-4 > div') as HTMLElement;

describe('RestaurantGrid', () => {
  it('loads the next page when leaving and entering arrive in one batch', () => {
    const onLoadMore = jest.fn();
    const { container } = render(<RestaurantGrid restaurants={restaurants('batch', 3)} hasMore onLoadMore={onLoadMore} />);
    const sentinel = container.querySelector('.h-2') as Element;

    act(() => watcherOf(sentinel).notify([{ isIntersecting: false, height: 8 }, { isIntersecting: true, height: 8 }]));
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    act(() => watcherOf(sentinel).notify([{ isIntersecting: true, height: 8 }, { isIntersecting: false, height: 8 }]));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('measures a hidden chunk again when it grows', () => {
    const { container, rerender } = render(<RestaurantGrid restaurants={restaurants('grow', 9)} />);
    act(() => watcherOf(chunkOf(container)).notify([{ isIntersecting: false, height: 2965 }]));
    expect(container.querySelectorAll('article')).toHaveLength(0);
    expect(chunkOf(container).style.height).toBe('2965px');

    rerender(<RestaurantGrid restaurants={restaurants('grow', 12)} />);
    expect(container.querySelectorAll('article')).toHaveLength(12);
    expect(chunkOf(container).style.height).toBe('');

    act(() => watcherOf(chunkOf(container)).notify([{ isIntersecting: false, height: 3960 }]));
    expect(chunkOf(container).style.height).toBe('3960px');
  });

  it('restores hidden chunks with their height on a new visit', () => {
    const items = restaurants('visit', 12);
    const first = render(<RestaurantGrid restaurants={items} />);
    act(() => watcherOf(chunkOf(first.container)).notify([{ isIntersecting: false, height: 3960 }]));
    first.unmount();

    const second = render(<RestaurantGrid restaurants={items} />);
    expect(second.container.querySelectorAll('article')).toHaveLength(0);
    expect(chunkOf(second.container).style.height).toBe('3960px');
  });

  it('paints the cards that were on screen first and the others right after', () => {
    const frames: FrameRequestCallback[] = [];
    const request = jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => frames.push(callback));
    const items = restaurants('paint', 12);
    const first = render(<RestaurantGrid restaurants={items} />);
    const slots = [...chunkOf(first.container).children];
    act(() => {
      watcherOf(chunkOf(first.container)).notify([{ isIntersecting: true, height: 3960 }]);
      watcherOf(slots[0]).notify(slots.map((target, index) => ({ target, isIntersecting: index === 4 || index === 5, height: 330.5 })));
    });
    first.unmount();
    frames.length = 0;

    const second = render(<RestaurantGrid restaurants={items} />);
    const shown = () => [...second.container.querySelectorAll('article')].map((card) => card.textContent);
    expect(shown()).toEqual(['paint-4', 'paint-5']);
    const restored = [...chunkOf(second.container).children] as HTMLElement[];
    expect(restored).toHaveLength(12);
    expect(restored[0].style.height).toBe('330.5px');

    act(() => frames.forEach((frame) => frame(0)));
    expect(shown()).toHaveLength(12);
    expect(restored[0].style.height).toBe('');
    request.mockRestore();
  });

  it('paints every card at once when the page is opened from a link', () => {
    const items = restaurants('link', 12);
    const first = render(<RestaurantGrid restaurants={items} />);
    const slots = [...chunkOf(first.container).children];
    act(() => watcherOf(slots[0]).notify(slots.map((target, index) => ({ target, isIntersecting: index === 4, height: 330 }))));
    first.unmount();

    visitEntry('elsewhere');
    const second = render(<RestaurantGrid restaurants={items} />);
    expect(second.container.querySelectorAll('article')).toHaveLength(12);
  });
});
