import { render } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import PageEntrance from '@/components/transitions/PageEntrance';

jest.mock('next/navigation', () => ({ usePathname: jest.fn(() => '/') }));

const mockUsePathname = usePathname as unknown as jest.Mock;

describe('PageEntrance', () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue('/');
  });

  it('does not animate the first route', () => {
    const { container } = render(
      <PageEntrance><div>home</div></PageEntrance>
    );
    expect(container.querySelector('.page-enter')).toBeNull();
  });

  it('keeps the first route without animation across re-renders', () => {
    const { container, rerender } = render(
      <PageEntrance><div>home</div></PageEntrance>
    );
    rerender(<PageEntrance><div>home again</div></PageEntrance>);
    expect(container.querySelector('.page-enter')).toBeNull();
  });

  it('animates when the pathname changes', () => {
    const { container, rerender } = render(
      <PageEntrance><div>home</div></PageEntrance>
    );
    mockUsePathname.mockReturnValue('/lists');
    rerender(<PageEntrance><div>lists</div></PageEntrance>);
    const wrapper = container.querySelector('.page-enter');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.textContent).toBe('lists');
  });

  it('animates when returning to the first route', () => {
    const { container, rerender } = render(
      <PageEntrance><div>home</div></PageEntrance>
    );
    mockUsePathname.mockReturnValue('/lists');
    rerender(<PageEntrance><div>lists</div></PageEntrance>);
    mockUsePathname.mockReturnValue('/');
    rerender(<PageEntrance><div>home</div></PageEntrance>);
    expect(container.querySelector('.page-enter')?.textContent).toBe('home');
  });
});
