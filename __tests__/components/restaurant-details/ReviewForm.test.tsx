import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import ReviewForm from '@/components/ui/RestaurantDetails/ReviewForm';

jest.mock('@/contexts/LanguageContext', () => ({
  useLanguage: () => ({
    t: (key: string, params?: Record<string, string | number>) =>
      params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key,
    lang: 'pt',
    setLang: jest.fn(),
  }),
}));

jest.mock('@/components/ui/icons/Icon', () => ({
  __esModule: true,
  default: () => <i />,
}));

jest.mock('@/components/loading/ToviSpinner', () => ({
  __esModule: true,
  default: () => <div />,
}));

jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }),
}));

jest.mock('@/components/ui/common/MentionInput', () => ({
  __esModule: true,
  default: ({ value, onChange, placeholder }: any) => (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
    />
  ),
}));

jest.mock('@/components/ui/RestaurantManagement/RestaurantImageManager', () => ({
  __esModule: true,
  default: () => <div data-testid="image-manager" />,
}));

const onReviewSubmitted = jest.fn();
const onCancel = jest.fn();

function renderForm(props: Record<string, unknown> = {}) {
  return render(
    <ReviewForm
      restaurantId="r1"
      onReviewSubmitted={onReviewSubmitted}
      onCancel={onCancel}
      {...(props as any)}
    />,
  );
}

function fillForm() {
  fireEvent.click(screen.getByTitle('Classificar 4 estrelas'));
  fireEvent.change(screen.getByPlaceholderText(/Compartilhe sua experiência/), {
    target: { value: 'Muito bom' },
  });
}

function commentValue() {
  return (screen.getByPlaceholderText(/Compartilhe sua experiência/) as HTMLTextAreaElement).value;
}

describe('ReviewForm', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(global.crypto, 'randomUUID', {
      value: jest.fn(() => 'uuid-1'),
      configurable: true,
      writable: true,
    });
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
  });

  it('submits the review on success', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ review: { id: 'rv1', rating: 4, comment: 'Muito bom' } }),
    });
    renderForm();
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: /Enviar Avaliação/ }));

    await waitFor(() => expect(onReviewSubmitted).toHaveBeenCalled());
    expect(onReviewSubmitted.mock.calls[0][0]).toMatchObject({ id: 'rv1', rating: 4 });
  });

  it('keeps the fields and shows one warning when the server answers 500', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: 'down' }) });
    renderForm();
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: /Enviar Avaliação/ }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.error).toHaveBeenCalledWith(
      'Erro ao enviar avaliação. Tente novamente.',
      expect.anything(),
    );
    expect(screen.getByText('4/5')).toBeDefined();
    expect(commentValue()).toBe('Muito bom');
    expect(onReviewSubmitted).not.toHaveBeenCalled();
  });

  it('keeps the fields when there is no network', async () => {
    fetchMock.mockRejectedValue(new Error('Network request failed'));
    renderForm();
    fillForm();
    fireEvent.click(screen.getByRole('button', { name: /Enviar Avaliação/ }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.error).toHaveBeenCalledWith(
      'Erro ao enviar avaliação. Tente novamente.',
      expect.anything(),
    );
    expect(screen.getByText('4/5')).toBeDefined();
    expect(commentValue()).toBe('Muito bom');
    expect(onReviewSubmitted).not.toHaveBeenCalled();
  });

  it('shows the edit warning when the update answers 500', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({ error: 'down' }) });
    renderForm({
      isEditing: true,
      initialReview: { id: 'rv1', rating: 3, comment: 'Antigo', images: [] },
    });

    fireEvent.click(screen.getByRole('button', { name: /Atualizar Avaliação/ }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.error).toHaveBeenCalledWith(
      'Erro ao atualizar avaliação. Tente novamente.',
      expect.anything(),
    );
    expect(screen.getByText('3/5')).toBeDefined();
    expect(commentValue()).toBe('Antigo');
    expect(onReviewSubmitted).not.toHaveBeenCalled();
  });
});