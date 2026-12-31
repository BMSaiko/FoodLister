import React from 'react';
import { render, screen } from '@testing-library/react';
import NotFound from '@/app/not-found';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

describe('app/not-found', () => {
  it('shows the app 404 page with ways out', () => {
    render(<NotFound />);
    expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explorar restaurantes' })).toHaveAttribute('href', '/restaurants');
    expect(screen.getByRole('link', { name: 'Voltar à home' })).toHaveAttribute('href', '/');
  });

  it('offers no retry', () => {
    render(<NotFound />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
