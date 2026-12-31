import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import SignInPage from '@/app/auth/signin/page';
import SignUpPage from '@/app/auth/signup/page';

const mockPush = jest.fn();
const mockSignIn = jest.fn();
const mockSignUp = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/contexts', () => ({
  useLanguage: () => ({ t: (text: string) => text }),
  useAuth: () => ({
    signIn: (...args: unknown[]) => mockSignIn(...args),
    signUp: (...args: unknown[]) => mockSignUp(...args),
  }),
}));
jest.mock('@/hooks/usePageTitle', () => ({ usePageTitle: () => undefined }));
jest.mock('@/hooks/useRandomToviMood', () => ({ useRandomToviMood: () => 'feliz' }));
jest.mock('@/components/loading/ToviLoader', () => ({ __esModule: true, default: () => <div /> }));
jest.mock('@/components/loading/ToviSpinner', () => ({ __esModule: true, default: () => <div /> }));

const submitSignIn = async () => {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.pt' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret12' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  });
};

describe('login com redirect e motivo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSignIn.mockResolvedValue({ error: null });
  });

  it('motivo=avaliar mostra uma frase que diz porquê', () => {
    window.history.replaceState(null, '', '/auth/signin?motivo=avaliar');
    render(<SignInPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Inicia sessão para avaliares este restaurante.');
  });

  it('motivo desconhecido não mostra frase', () => {
    window.history.replaceState(null, '', '/auth/signin?motivo=inventado');
    render(<SignInPage />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('depois de entrar volta ao restaurante do redirect', async () => {
    window.history.replaceState(null, '', '/auth/signin?redirect=%2Frestaurants%2Fr1&motivo=avaliar');
    render(<SignInPage />);
    await submitSignIn();
    expect(mockPush).toHaveBeenCalledWith('/restaurants/r1');
  });

  it('redirect perigoso cai em /restaurants', async () => {
    window.history.replaceState(null, '', '/auth/signin?redirect=https%3A%2F%2Fx.com');
    render(<SignInPage />);
    await submitSignIn();
    expect(mockPush).toHaveBeenCalledWith('/restaurants');
  });

  it('sem parâmetros vai para /restaurants', async () => {
    window.history.replaceState(null, '', '/auth/signin');
    render(<SignInPage />);
    await submitSignIn();
    expect(mockPush).toHaveBeenCalledWith('/restaurants');
  });
});

describe('registo mantém o regresso', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSignUp.mockResolvedValue({ error: null });
  });

  const submitSignUp = async () => {
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@b.pt' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret12' } });
    fireEvent.change(screen.getByLabelText('Confirmar password'), { target: { value: 'secret12' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Criar Conta' }));
    });
  };

  it('após registar vai para o login com redirect e motivo', async () => {
    window.history.replaceState(null, '', '/auth/signup?redirect=%2Frestaurants%2Fr1&motivo=avaliar');
    render(<SignUpPage />);
    await submitSignUp();
    expect(mockPush).toHaveBeenCalledWith('/auth/signin?message=check-email&redirect=%2Frestaurants%2Fr1&motivo=avaliar');
  });

  it('a ligação para o login mantém o redirect', () => {
    window.history.replaceState(null, '', '/auth/signup?redirect=%2Frestaurants%2Fr1');
    render(<SignUpPage />);
    expect(screen.getByRole('link', { name: 'Inicia sessão' })).toHaveAttribute('href', '/auth/signin?redirect=%2Frestaurants%2Fr1');
  });

  it('registo sem redirect liga ao login limpo', () => {
    window.history.replaceState(null, '', '/auth/signup');
    render(<SignUpPage />);
    expect(screen.getByRole('link', { name: 'Inicia sessão' })).toHaveAttribute('href', '/auth/signin');
  });
});