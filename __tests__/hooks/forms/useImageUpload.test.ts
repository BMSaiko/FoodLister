import { renderHook, act } from '@testing-library/react';
import { toast } from 'react-toastify';
import { useImageUpload } from '@/hooks/forms/useImageUpload';
import { uploadToCloudinary } from '@/utils/cloudinaryConverter';

jest.mock('@/utils/cloudinaryConverter', () => ({
  uploadToCloudinary: jest.fn(),
  convertCloudinaryUrl: (url: string) => url,
}));

jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

const existing = { url: 'https://res.cloudinary.com/demo/existing.jpg' };

function makeFile(name: string, sizeMB = 1): File {
  const file = new File(['x'], name, { type: 'image/jpeg' });
  Object.defineProperty(file, 'size', { value: sizeMB * 1024 * 1024 });
  return file;
}

describe('useImageUpload', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('keeps the existing images when every upload fails', async () => {
    (uploadToCloudinary as jest.Mock).mockRejectedValue(new Error('Erro no upload da imagem'));
    const { result } = renderHook(() => useImageUpload());

    act(() => {
      result.current.setImagesDirect([existing]);
    });
    await act(async () => {
      await result.current.uploadFiles([makeFile('a.jpg')]);
    });

    expect(result.current.images).toEqual([existing]);
    expect(toast.error).toHaveBeenCalledWith('Erro ao fazer upload de "a.jpg"', expect.anything());
    expect(toast.success).not.toHaveBeenCalled();
    expect(result.current.isUploading).toBe(false);
    expect(result.current.uploadProgress).toBe(0);
  });

  it('keeps the successful image and warns about the failed one', async () => {
    (uploadToCloudinary as jest.Mock)
      .mockResolvedValueOnce('https://res.cloudinary.com/demo/a.jpg')
      .mockRejectedValueOnce(new Error('down'));
    const { result } = renderHook(() => useImageUpload());

    act(() => {
      result.current.setImagesDirect([existing]);
    });
    await act(async () => {
      await result.current.uploadFiles([makeFile('a.jpg'), makeFile('b.jpg')]);
    });

    expect(result.current.images).toEqual([
      existing,
      { url: 'https://res.cloudinary.com/demo/a.jpg', publicId: undefined },
    ]);
    expect(toast.error).toHaveBeenCalledWith('Erro ao fazer upload de "b.jpg"', expect.anything());
    expect(toast.success).toHaveBeenCalledWith(
      '1 imagem(ns) uploadada(s) com sucesso',
      expect.anything(),
    );
  });

  it('keeps the existing images when there is no network', async () => {
    (uploadToCloudinary as jest.Mock).mockRejectedValue(new TypeError('Network request failed'));
    const { result } = renderHook(() => useImageUpload());

    act(() => {
      result.current.setImagesDirect([existing]);
    });
    await act(async () => {
      await result.current.uploadFiles([makeFile('a.jpg')]);
    });

    expect(result.current.images).toEqual([existing]);
    expect(toast.error).toHaveBeenCalledWith('Erro ao fazer upload de "a.jpg"', expect.anything());
    expect(result.current.isUploading).toBe(false);
  });

  it('skips a file over the size limit without uploading', async () => {
    const { result } = renderHook(() => useImageUpload());

    await act(async () => {
      await result.current.uploadFiles([makeFile('big.jpg', 6)]);
    });

    expect(uploadToCloudinary).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      'Imagem "big.jpg" excede o tamanho máximo de 5MB',
      expect.anything(),
    );
    expect(result.current.images).toEqual([]);
  });
});