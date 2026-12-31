import { hasReviews } from '@/libs/restaurantRating';

describe('hasReviews', () => {
  it('falso para rating ausente ou zero', () => {
    expect(hasReviews()).toBe(false);
    expect(hasReviews(null)).toBe(false);
    expect(hasReviews(undefined)).toBe(false);
    expect(hasReviews(0)).toBe(false);
  });

  it('verdadeiro para qualquer nota positiva', () => {
    expect(hasReviews(0.5)).toBe(true);
    expect(hasReviews(3.8)).toBe(true);
    expect(hasReviews(4.5)).toBe(true);
    expect(hasReviews(5)).toBe(true);
  });
});