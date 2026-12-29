import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import GoogleMapsBatchImport from '@/components/restaurant/GoogleMapsBatchImport';
import { extractBatch } from '@/utils/googleMapsBatchExtractor';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

jest.mock('@/utils/googleMapsBatchExtractor', () => ({
  parseUrlInput: (input: string) =>
    input
      .split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean),
  extractBatch: jest.fn(),
}));

jest.mock('@/components/ui/Tooltip', () => ({
  TooltipFast: ({ children }: any) => <>{children}</>,
}));

jest.mock('@/components/ui/Modal', () => ({
  __esModule: true,
  default: ({ children }: any) => <div>{children}</div>,
}));

jest.mock('@/components/restaurant/BatchImportProgress', () => ({
  BatchImportProgress: () => <div data-testid="import-progress" />,
}));

jest.mock('@/components/restaurant/BatchExtractionProgress', () => ({
  BatchExtractionProgress: () => <div data-testid="extraction-progress" />,
}));

jest.mock('@/components/loading/ToviSpinner', () => ({
  __esModule: true,
  default: () => <div />,
}));

jest.mock('@/components/ui/icons/Icon', () => ({
  __esModule: true,
  default: () => <i />,
}));

jest.mock('@/hooks/data/useAfterWrite', () => ({
  useAfterWrite: () => jest.fn(),
}));

const readyResult = {
  status: 'ready' as const,
  data: {
    source_url: 'https://maps.google.com/x',
    name: 'Tarasca',
    address: 'Rua 1',
    latitude: 41.1,
    longitude: -8.6,
  },
};

async function extractOne() {
  (extractBatch as jest.Mock).mockResolvedValue([readyResult]);
  render(
    <GoogleMapsBatchImport isOpen onClose={jest.fn()} onImportComplete={jest.fn()} />,
  );
  fireEvent.change(screen.getByPlaceholderText(/Cole URLs do Google Maps/), {
    target: { value: 'https://maps.google.com/x' },
  });
  fireEvent.click(screen.getByRole('button', { name: /Extrair dados/ }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /Importar 1 restaurante/ })).toBeDefined(),
  );
}

describe('GoogleMapsBatchImport', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
  });

  it('keeps the preview for a retry when the batch import answers 500', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes('/api/restaurants/batch/check')) {
        return { ok: true, json: async () => ({ duplicateIndexes: [] }) };
      }
      return { ok: false, status: 500, json: async () => ({ error: 'down' }) };
    });
    await extractOne();
    fireEvent.click(screen.getByRole('button', { name: /Importar 1 restaurante/ }));

    await waitFor(() => expect(screen.getByText(/Erro ao importar/)).toBeDefined());
    expect(screen.getByRole('button', { name: /Importar 1 restaurante/ })).toBeDefined();
    expect(screen.queryByText(/Importação concluída/)).toBeNull();
  });

  it('keeps the preview for a retry when there is no network', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes('/api/restaurants/batch/check')) {
        return { ok: true, json: async () => ({ duplicateIndexes: [] }) };
      }
      throw new Error('Network request failed');
    });
    await extractOne();
    fireEvent.click(screen.getByRole('button', { name: /Importar 1 restaurante/ }));

    await waitFor(() =>
      expect(screen.getByText(/Erro ao importar: Network request failed/)).toBeDefined(),
    );
    expect(screen.getByRole('button', { name: /Importar 1 restaurante/ })).toBeDefined();
  });

  it('still shows the extraction when the duplicate check fails', async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes('/api/restaurants/batch/check')) {
        throw new Error('check down');
      }
      return { ok: true, json: async () => ({ duplicateIndexes: [] }) };
    });
    await extractOne();

    expect(screen.getByText(/1 pronto\(s\) para importar/)).toBeDefined();
    expect(screen.getByRole('button', { name: /Importar 1 restaurante/ })).toBeDefined();
  });
});