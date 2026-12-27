import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'react-toastify';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ActionToast, actionToastId, dismissActionToast, showActionToast } from '@/components/ui/common/actionToast';

jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), {
    isActive: jest.fn(() => false),
    update: jest.fn(),
    dismiss: jest.fn(),
  }),
}));

const toastMock = toast as unknown as jest.Mock;

const renderToast = (ui: React.ReactElement) => render(<LanguageProvider>{ui}</LanguageProvider>);

beforeEach(() => {
  jest.clearAllMocks();
  toastMock.isActive.mockReturnValue(false);
  localStorage.clear();
});

describe('ActionToast', () => {
  it('shows the classified message and a working retry button', () => {
    const onRetry = jest.fn();
    renderToast(
      <ActionToast messageKey="Sem ligação. Verifica a tua rede e tenta de novo." retryable onRetry={onRetry} />,
    );
    expect(screen.getByText('Sem ligação. Verifica a tua rede e tenta de novo.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('hides the retry button when the action cannot be repeated', () => {
    renderToast(<ActionToast messageKey="Não tens permissão para esta ação." retryable={false} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('prefers an explicit message over the classified key', () => {
    renderToast(<ActionToast message="Não deu para gostar da lista." retryable={false} />);
    expect(screen.getByText('Não deu para gostar da lista.')).toBeInTheDocument();
  });

  it('translates the retry button in English', () => {
    localStorage.setItem('foodlister_lang', 'en');
    renderToast(<ActionToast messageKey="Tentar de novo" retryable onRetry={jest.fn()} />);
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('showActionToast', () => {
  it('keeps one toast per action and resource', () => {
    const id = actionToastId('like', 'list:1');
    showActionToast(id, {
      messageKey: 'Sem ligação. Verifica a tua rede e tenta de novo.',
      retryable: true,
      onRetry: jest.fn(),
    });
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1].toastId).toBe('action:like:list:1');
    expect(toastMock.mock.calls[0][1].autoClose).toBe(false);

    toastMock.isActive.mockReturnValue(true);
    showActionToast(id, {
      messageKey: 'O pedido demorou demasiado tempo. Tenta de novo.',
      retryable: true,
      onRetry: jest.fn(),
    });
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.update).toHaveBeenCalledTimes(1);
    expect(toastMock.update.mock.calls[0][0]).toBe(id);
  });

  it('closes the toast after a failure that cannot be repeated', () => {
    showActionToast(actionToastId('like', 'list:1'), {
      messageKey: 'Não tens permissão para esta ação.',
      retryable: false,
    });
    expect(toastMock.mock.calls[0][1].autoClose).toBe(8000);
  });

  it('dismisses by id', () => {
    dismissActionToast('action:like:list:1');
    expect(toastMock.dismiss).toHaveBeenCalledWith('action:like:list:1');
  });
});