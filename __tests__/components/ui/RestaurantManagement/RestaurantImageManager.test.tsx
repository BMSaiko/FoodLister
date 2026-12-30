import React from 'react';
import { render, screen } from '@testing-library/react';
import RestaurantImageManager from '@/components/ui/RestaurantManagement/RestaurantImageManager';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

jest.mock('@/components/ui/RestaurantManagement/ImageUploader', () => ({
  __esModule: true,
  default: () => <div data-testid="image-uploader" />,
}));

const onImagesChange = jest.fn();
const onDisplayImageIndexChange = jest.fn();

describe('RestaurantImageManager', () => {
  it('na avaliação não oferece escolha de imagem principal', () => {
    render(
      <RestaurantImageManager
        images={['/a.jpg']}
        displayImageIndex={0}
        max={5}
        label="Fotos da experiência"
        variant="review"
        onImagesChange={onImagesChange}
        onDisplayImageIndexChange={onDisplayImageIndexChange}
      />,
    );
    expect(screen.queryByText('Imagem principal: 1')).not.toBeInTheDocument();
    expect(screen.queryByText('Principal')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Definir como imagem principal')).not.toBeInTheDocument();
    expect(screen.queryByText(/imagem principal aparece/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Dica/)).not.toBeInTheDocument();
    expect(screen.getByAltText('Foto 1')).toBeInTheDocument();
  });

  it('na avaliação sem fotos o estado vazio fala da experiência', () => {
    render(
      <RestaurantImageManager
        images={[]}
        max={5}
        label="Fotos da experiência"
        variant="review"
        onImagesChange={onImagesChange}
        onDisplayImageIndexChange={onDisplayImageIndexChange}
      />,
    );
    expect(screen.getByText('Adiciona fotos da tua experiência')).toBeInTheDocument();
    expect(screen.queryByText('Adiciona imagens do restaurante para criar um carrossel atrativo')).not.toBeInTheDocument();
    expect(screen.queryByText('A primeira imagem adicionada será automaticamente definida como principal')).not.toBeInTheDocument();
  });

  it('no restaurante fica igual: escolha de imagem principal e textos de restaurante', () => {
    render(
      <RestaurantImageManager
        images={['/a.jpg']}
        displayImageIndex={0}
        max={10}
        label="Imagens do Restaurante"
        onImagesChange={onImagesChange}
        onDisplayImageIndexChange={onDisplayImageIndexChange}
      />,
    );
    expect(screen.getByText('Imagem principal: 1')).toBeInTheDocument();
    expect(screen.getAllByText('Principal').length).toBeGreaterThan(0);
    expect(screen.getByAltText('Restaurante 1')).toBeInTheDocument();
    expect(screen.getByText('• A imagem principal aparece nos cards e no início do carrossel')).toBeInTheDocument();
    expect(screen.getByText('💡 Dica: Usa a primeira imagem como foto de destaque do restaurante')).toBeInTheDocument();
  });

  it('no restaurante sem fotos o estado vazio fala do carrossel', () => {
    render(
      <RestaurantImageManager
        images={[]}
        max={10}
        label="Imagens do Restaurante"
        onImagesChange={onImagesChange}
        onDisplayImageIndexChange={onDisplayImageIndexChange}
      />,
    );
    expect(screen.getByText('Adiciona imagens do restaurante para criar um carrossel atrativo')).toBeInTheDocument();
    expect(screen.getByText('A primeira imagem adicionada será automaticamente definida como principal')).toBeInTheDocument();
  });
});