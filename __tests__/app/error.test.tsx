import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ErrorPage from '@/app/error';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

jest.mock('@/utils/logger', () => ({ logError: jest.fn() }));

describe('app/error', () => {
  it('mostra ErrorState com retry e saída para o início', () => {
    const reset = jest.fn();
    render(<ErrorPage error={new Error('boom')} reset={reset} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Algo correu mal' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(reset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Ir para o início' })).toHaveAttribute('href', '/');
  });

  it('não mostra detalhes técnicos do erro no ecrã', () => {
    render(<ErrorPage error={new Error('API 500 Failed at stack')} reset={jest.fn()} />);
    expect(screen.queryByText(/API 500/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Failed/)).not.toBeInTheDocument();
    expect(screen.queryByText(/stack/)).not.toBeInTheDocument();
  });
});