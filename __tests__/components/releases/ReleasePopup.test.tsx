import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ReleasePopup, { isPopupRoute } from '@/components/releases/ReleasePopup';

let mockPath = '/';
const mockPush = jest.fn();
const mockMarkSeen = jest.fn();
let mockNotify: { version: string; title: string } | null = { version: '1.4.0', title: 'Listas mais rápidas' };

jest.mock('next/navigation', () => ({
  usePathname: () => mockPath,
  useRouter: () => ({ push: mockPush }),
}));
jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({ t: (k: string) => k }),
}));
jest.mock('@/hooks/releases/useUnseenRelease', () => ({
  __esModule: true,
  default: () => ({ notifyRelease: mockNotify, loading: false, markSeen: mockMarkSeen }),
}));

beforeEach(() => {
  mockPath = '/';
  mockNotify = { version: '1.4.0', title: 'Listas mais rápidas' };
  mockPush.mockClear();
  mockMarkSeen.mockClear();
});

it('mostra o cartão com versão e título, sem dialog nem overlay', () => {
  render(<ReleasePopup />);
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByText(/1\.4\.0/)).toBeInTheDocument();
  expect(screen.getByText('Listas mais rápidas')).toBeInTheDocument();
});

it('não mostra sem aviso de release', () => {
  mockNotify = null;
  render(<ReleasePopup />);
  expect(screen.queryByRole('status')).toBeNull();
});

it.each(['/auth/signin', '/auth/signup', '/subscribe/success', '/novidades', '/novidades/1.4.0'])(
  'não mostra em %s',
  (p) => {
    mockPath = p;
    expect(isPopupRoute(p)).toBe(false);
    render(<ReleasePopup />);
    expect(screen.queryByRole('status')).toBeNull();
  },
);

it('não rouba o foco', () => {
  render(<ReleasePopup />);
  expect(document.querySelector('[autofocus]')).toBeNull();
  expect(document.activeElement).toBe(document.body);
});

it('«Ver novidades» marca vista e navega para a release', () => {
  render(<ReleasePopup />);
  fireEvent.click(screen.getByRole('button', { name: 'Ver novidades' }));
  expect(mockMarkSeen).toHaveBeenCalledWith('1.4.0');
  expect(mockPush).toHaveBeenCalledWith('/novidades/1.4.0');
});

it('«Agora não» marca vista sem navegar', () => {
  render(<ReleasePopup />);
  fireEvent.click(screen.getByRole('button', { name: 'Agora não' }));
  expect(mockMarkSeen).toHaveBeenCalledWith('1.4.0');
  expect(mockPush).not.toHaveBeenCalled();
});