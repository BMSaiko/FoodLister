import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import ReportButton from '@/components/ui/common/ReportButton';

jest.mock('@/components/ui/icons/Icon', () => ({
  __esModule: true,
  default: () => <i />,
}));

jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }),
}));

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

async function openPopup() {
  render(<ReportButton targetType="restaurant" targetId="r1" />);
  fireEvent.click(screen.getByRole('button', { name: 'Reportar' }));
  await waitFor(() => expect(screen.getByText('Reportar conteúdo')).toBeDefined());
}

function chooseSpam() {
  fireEvent.click(screen.getByLabelText('Spam'));
}

function fillDetails() {
  fireEvent.change(screen.getByPlaceholderText('Detalhes (opcional)'), {
    target: { value: 'Fechou sem aviso' },
  });
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: /Enviar report/ }));
}

describe('ReportButton', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
  });

  it('closes the popup and clears the text on success', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) });
    await openPopup();
    chooseSpam();
    fillDetails();
    submit();

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Report enviado. Obrigado!'));
    expect(screen.queryByText('Reportar conteúdo')).toBeNull();
  });

  it('keeps the reason and the details when the server answers 500', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) });
    await openPopup();
    chooseSpam();
    fillDetails();
    submit();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Erro ao reportar.'));
    expect(screen.getByText('Reportar conteúdo')).toBeDefined();
    expect((screen.getByLabelText('Spam') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByPlaceholderText('Detalhes (opcional)') as HTMLTextAreaElement).value).toBe(
      'Fechou sem aviso',
    );
    expect(screen.getByRole('button', { name: /Enviar report/ })).toBeDefined();
  });

  it('keeps the reason and the details when there is no network', async () => {
    fetchMock.mockRejectedValue(new Error('Network request failed'));
    await openPopup();
    chooseSpam();
    fillDetails();
    submit();

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Erro de rede ao reportar.'));
    expect(screen.getByText('Reportar conteúdo')).toBeDefined();
    expect((screen.getByLabelText('Spam') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByPlaceholderText('Detalhes (opcional)') as HTMLTextAreaElement).value).toBe(
      'Fechou sem aviso',
    );
  });

  it('shows the server message when the report already exists', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: 'Já reportaste este item.' }),
    });
    await openPopup();
    chooseSpam();
    submit();

    await waitFor(() => expect(toast.info).toHaveBeenCalledWith('Já reportaste este item.'));
  });
});