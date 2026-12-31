import React from 'react';
import { render, screen } from '@testing-library/react';
import ProfileNotFoundPage from '@/app/users/[id]/not-found';

jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text }) }));

describe('ProfileNotFoundPage', () => {
  it('404 de perfil em português europeu, com o mesmo aspeto do 404 global', () => {
    render(<ProfileNotFoundPage />);
    expect(screen.getByRole('heading', { name: 'Perfil não disponível' })).toBeInTheDocument();
    expect(screen.getByText('O perfil que procuras não está disponível.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Voltar à home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Explorar restaurantes' })).toHaveAttribute('href', '/restaurants');
    expect(screen.queryByText(/Fazer Login/)).not.toBeInTheDocument();
    expect(screen.queryByText(/você/i)).not.toBeInTheDocument();
  });
});