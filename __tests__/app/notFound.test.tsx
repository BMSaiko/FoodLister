import React from 'react';
import { render, screen } from '@testing-library/react';
import NotFound from '@/app/not-found';

jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text }) }));

describe('NotFound', () => {
  it('URL inexistente: página em português com a marca e ligações para a home e os restaurantes', () => {
    const { container } = render(<NotFound />);
    expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument();
    expect(container.querySelector('img[src="/mascot/tovi-surpreendida.svg"]')).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Voltar à home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Explorar restaurantes' })).toHaveAttribute('href', '/restaurants');
  });
});