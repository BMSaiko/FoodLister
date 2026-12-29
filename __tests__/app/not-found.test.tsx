import React from 'react';
import { render, screen } from '@testing-library/react';
import NotFound from '@/app/not-found';

describe('app/not-found', () => {
  it('mostra «Não encontrámos isto» com saídas para o ecrã pai', () => {
    render(<NotFound />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Não encontrámos isto' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver restaurantes' })).toHaveAttribute('href', '/restaurants');
    expect(screen.getByRole('link', { name: 'Ir para o início' })).toHaveAttribute('href', '/');
  });

  it('não oferece «Tentar de novo» (não é um erro recuperável)', () => {
    render(<NotFound />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});