import React from 'react';
import { render, screen } from '@testing-library/react';
import AuthTemplate from '@/app/auth/template';

jest.mock('@/contexts', () => ({ useLanguage: () => ({ t: (text: string) => text }) }));

describe('AuthTemplate', () => {
  it('tem uma ligação visível para sair, primeiro na tabulação', () => {
    const { container } = render(
      <AuthTemplate>
        <div>entrada</div>
      </AuthTemplate>,
    );
    const link = screen.getByRole('link', { name: 'Voltar' });
    expect(link).toHaveAttribute('href', '/');
    expect(link.parentElement?.firstChild).toBe(link);
    expect(container.querySelector('.auth-enter')).toContainElement(link);
  });
});