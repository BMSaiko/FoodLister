import React from 'react';
import { render, screen } from '@testing-library/react';
import GlobalError from '@/app/global-error';

describe('app/global-error', () => {
  it('mostra mensagem amigável sem depender de providers', () => {
    render(<GlobalError error={new Error('boom')} reset={jest.fn()} />);
    expect(screen.getByRole('heading', { name: 'Algo correu mal' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeEnabled();
  });

  it('não mostra detalhes técnicos do erro no ecrã', () => {
    render(<GlobalError error={new Error('API 500 Failed at stack')} reset={jest.fn()} />);
    expect(screen.queryByText(/API 500/)).not.toBeInTheDocument();
    expect(screen.queryByText(/stack/)).not.toBeInTheDocument();
  });
});