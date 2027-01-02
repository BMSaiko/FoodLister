import React from 'react';
import { act, render, screen } from '@testing-library/react';
import Reveal from '@/components/ui/Reveal';

describe('Reveal', () => {
  const original = global.IntersectionObserver;
  afterEach(() => {
    global.IntersectionObserver = original;
  });

  it('reveals once when the element enters the viewport', () => {
    let notify: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
    const disconnect = jest.fn();
    global.IntersectionObserver = jest.fn((callback) => {
      notify = callback;
      return { observe: jest.fn(), disconnect };
    }) as unknown as typeof IntersectionObserver;
    render(<Reveal delay={0.12}>card</Reveal>);
    const element = screen.getByText('card');
    expect(element.style.animationDelay).toBe('0.12s');
    act(() => notify([{ isIntersecting: false }]));
    expect(element.hasAttribute('data-revealed')).toBe(false);
    act(() => notify([{ isIntersecting: true }]));
    expect(element.hasAttribute('data-revealed')).toBe(true);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('reveals at once without IntersectionObserver', () => {
    global.IntersectionObserver = undefined as unknown as typeof IntersectionObserver;
    render(<Reveal>card</Reveal>);
    expect(screen.getByText('card').hasAttribute('data-revealed')).toBe(true);
  });
});
