import React from 'react';
import { render, screen } from '@testing-library/react';
import ProfileNotFoundPage from '@/app/users/[id]/not-found';

jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text }) }));

jest.mock('@/hooks/navigation/useSmartBackNavigation', () => ({
  useSmartBackNavigation: () => ({ navigateBack: jest.fn() }),
}));

describe('ProfileNotFoundPage', () => {
  it('404 de perfil sem lista de motivos, em português europeu', () => {
    render(<ProfileNotFoundPage />);
    expect(screen.getByText('O perfil que procuras não está disponível.')).toBeInTheDocument();
    expect(screen.queryByText('Perfil privado:')).not.toBeInTheDocument();
    expect(screen.queryByText('Restrições de acesso:')).not.toBeInTheDocument();
    expect(screen.queryByText(/Se você acredita/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explorar Restaurantes' })).toHaveAttribute('href', '/restaurants');
    expect(screen.getByRole('link', { name: 'Fazer Login' })).toHaveAttribute('href', '/auth/signin');
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeInTheDocument();
  });
});