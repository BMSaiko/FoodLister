import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ErrorState from '@/components/ui/ErrorState';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

describe('ErrorState', () => {
  it('anuncia-se como alert e mostra título e descrição', () => {
    render(<ErrorState title="Não conseguimos carregar" description="Verifica a ligação." />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Não conseguimos carregar' })).toBeInTheDocument();
    expect(screen.getByText('Verifica a ligação.')).toBeInTheDocument();
  });

  it('usa a Tovi triste por omissão', () => {
    const { container } = render(<ErrorState title="Erro" />);
    expect(container.querySelector('img')).toHaveAttribute('src', '/mascot/tovi-triste.svg');
  });

  it('sem onRetry nem backHref não renderiza ação', () => {
    render(<ErrorState title="Erro" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('renderiza «Tentar de novo» e chama onRetry ao clicar', () => {
    const onRetry = jest.fn();
    render(<ErrorState title="Erro" onRetry={onRetry} />);
    const retry = screen.getByRole('button', { name: 'Tentar de novo' });
    expect(retry).toBeInTheDocument();
    fireEvent.click(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renderiza a saída para o ecrã pai quando há backHref', () => {
    render(<ErrorState title="Erro" backHref="/restaurants" />);
    const back = screen.getByRole('link', { name: 'Voltar' });
    expect(back).toHaveAttribute('href', '/restaurants');
  });

  it('mostra retry e saída em conjunto', () => {
    const onRetry = jest.fn();
    render(<ErrorState title="Erro" onRetry={onRetry} backHref="/" backLabel="Início" />);
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Início' })).toHaveAttribute('href', '/');
  });
});