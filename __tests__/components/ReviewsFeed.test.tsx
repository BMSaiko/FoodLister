import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import ReviewsFeed from '@/components/ui/RestaurantDetails/ReviewsFeed';

jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => key, lang: 'pt', setLang: jest.fn() }),
}));
jest.mock('@/components/ui/RestaurantDetails/ReviewForm', () => ({ __esModule: true, default: () => <div data-testid="review-form" /> }));
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));
jest.mock('@/components/ui/icons/Icon', () => ({ __esModule: true, default: () => <i /> }));
jest.mock('@/components/ui/common/SmartImage', () => ({ __esModule: true, default: () => <img /> }));
jest.mock('@/components/ui/common/TruncateText', () => ({ __esModule: true, default: ({ text }: any) => <span>{text}</span> }));
jest.mock('@/components/ui/common/ReportButton', () => ({ __esModule: true, default: () => <button type="button">Denunciar</button> }));

const base = {
  restaurantId: 'r1', reviews: [], reviewCount: 0, user: { id: 'u1' },
  onReviewSubmitted: jest.fn(), onEditReview: jest.fn(), onDeleteReview: jest.fn(),
};

const review = {
  id: 'rev-1',
  user_id: 'u1',
  user: { name: 'Ana', userIdCode: 'USR-001' },
  rating: 4,
  created_at: '2026-01-01T00:00:00Z',
};

beforeAll(() => { Element.prototype.scrollIntoView = jest.fn(); });

beforeEach(() => { jest.clearAllMocks(); });

describe('ReviewsFeed openFormSignal', () => {
  it('abre o formulário quando o sinal incrementa', () => {
    const { rerender } = render(<ReviewsFeed {...base} openFormSignal={0} />);
    expect(screen.queryByTestId('review-form')).toBeNull();
    rerender(<ReviewsFeed {...base} openFormSignal={1} />);
    expect(screen.getByTestId('review-form')).toBeTruthy();
  });
});

describe('ReviewsFeed eliminar avaliação', () => {
  const withReview = { ...base, reviews: [review], reviewCount: 1 };

  it('pede confirmação e elimina uma vez quando confirmado', () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    render(<ReviewsFeed {...withReview} />);
    fireEvent.click(screen.getByText('Eliminar'));
    expect(base.onDeleteReview).toHaveBeenCalledTimes(1);
    expect(base.onDeleteReview).toHaveBeenCalledWith('rev-1');
    confirmSpy.mockRestore();
  });

  it('não elimina quando a confirmação é recusada', () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(false);
    render(<ReviewsFeed {...withReview} />);
    fireEvent.click(screen.getByText('Eliminar'));
    expect(base.onDeleteReview).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });
});
