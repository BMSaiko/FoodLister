import { act, render } from '@testing-library/react';
import CategoryChips from '@/components/ui/RestaurantDetails/CategoryChips';
import { useInfiniteScroll } from '@/hooks/ui/useInfiniteScroll';

jest.mock('@/contexts/LanguageContext', () => ({ useLanguage: () => ({ t: (key: string) => key }) }));

const nativeObserver = window.IntersectionObserver;
let notify: (batch: boolean[]) => void;

beforeEach(() => {
  window.IntersectionObserver = class {
    constructor(callback: IntersectionObserverCallback) {
      notify = (batch) =>
        callback(
          batch.map((isIntersecting) => ({ isIntersecting })) as IntersectionObserverEntry[],
          this as unknown as IntersectionObserver,
        );
    }
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  window.IntersectionObserver = nativeObserver;
});

function Feed({ onLoadMore }: { onLoadMore: () => void }) {
  const sentinelRef = useInfiniteScroll({ hasMore: true, loading: false, loadingMore: false, onLoadMore });
  return <div ref={sentinelRef} />;
}

describe('observer batches', () => {
  it('loads the next feed page when leaving and entering arrive in one batch', () => {
    const onLoadMore = jest.fn();
    render(<Feed onLoadMore={onLoadMore} />);
    act(() => notify([false, true]));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('does not load when the sentinel ends the batch out of view', () => {
    const onLoadMore = jest.fn();
    render(<Feed onLoadMore={onLoadMore} />);
    act(() => notify([true, false]));
    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('reveals the category chips when any entry of the batch is visible', () => {
    const { container } = render(<CategoryChips cuisineTypes={[{ name: 'Italian' }]} />);
    act(() => notify([false, true]));
    expect(container.querySelector('section > div')).toHaveClass('opacity-100');
  });
});
