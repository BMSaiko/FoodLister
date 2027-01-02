import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

const map = { flyTo: jest.fn(), getCenter: jest.fn(() => ({ lat: 1, lng: 2 })), fitBounds: jest.fn(), invalidateSize: jest.fn(), getZoom: jest.fn(() => 12), on: jest.fn(), off: jest.fn(), closePopup: jest.fn(), hasLayer: jest.fn(() => false), addLayer: jest.fn() };

jest.mock('react-leaflet', () => ({
  MapContainer: ({ children }: any) => <div>{children}</div>,
  TileLayer: () => null,
  Marker: () => null,
  Popup: () => null,
  ZoomControl: ({ position }: any) => <div data-testid="zoom" data-position={position} />,
  useMap: () => map,
}));
jest.mock('react-leaflet-cluster', () => ({ __esModule: true, default: ({ children }: any) => <div>{children}</div> }));
jest.mock('react-leaflet-cluster/dist/assets/MarkerCluster.css', () => ({}), { virtual: true });
jest.mock('react-leaflet-cluster/dist/assets/MarkerCluster.Default.css', () => ({}), { virtual: true });
jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

import RestaurantMap from '@/components/ui/RestaurantMap/RestaurantMap';

const r = (id: string, latitude: number, longitude: number) => ({ id, name: id, latitude, longitude }) as any;

describe('RestaurantMap controlos', () => {
  beforeEach(() => jest.clearAllMocks());

  it('zoom fica à direita (topright)', () => {
    render(<RestaurantMap restaurants={[r('a', 41.1, -8.6)]} />);
    expect(screen.getByTestId('zoom')).toHaveAttribute('data-position', 'topright');
  });

  it('botão de reset tem rótulo acessível, alvo 44 px e faz flyTo ao zoom 10', () => {
    render(<RestaurantMap restaurants={[r('a', 41.1, -8.6)]} />);
    const btn = screen.getByRole('button', { name: 'Reset map zoom' });
    expect(btn).toHaveClass('w-11', 'h-11');
    fireEvent.click(btn);
    expect(map.flyTo).toHaveBeenCalledWith({ lat: 1, lng: 2 }, 10, { duration: 1.5 });
  });

  it('enquadra os restaurantes com padding e maxZoom 15', () => {
    render(<RestaurantMap restaurants={[r('a', 41.1, -8.6), r('b', 41.2, -8.5)]} />);
    expect(map.fitBounds).toHaveBeenCalledTimes(1);
    expect(map.fitBounds.mock.calls[0][1]).toEqual({ padding: [48, 48], maxZoom: 15 });
  });

  it('sem restaurantes válidos não enquadra', () => {
    render(<RestaurantMap restaurants={[r('x', 999, 0)]} />);
    expect(map.fitBounds).not.toHaveBeenCalled();
  });
});

describe('RestaurantMap enquadramento da pesquisa', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reenquadra quando o conjunto de marcadores muda', () => {
    const { rerender } = render(<RestaurantMap restaurants={[r('a', 41.1, -8.6), r('b', 41.2, -8.5)]} />);
    expect(map.fitBounds).toHaveBeenCalledTimes(1);
    rerender(<RestaurantMap restaurants={[r('c', 38.7, -9.1)]} />);
    expect(map.fitBounds).toHaveBeenCalledTimes(2);
  });

  it('limpar a pesquisa volta a enquadrar o conjunto inicial', () => {
    const all = [r('a', 41.1, -8.6), r('b', 41.2, -8.5)];
    const { rerender } = render(<RestaurantMap restaurants={all} />);
    rerender(<RestaurantMap restaurants={[r('c', 38.7, -9.1)]} />);
    rerender(<RestaurantMap restaurants={all} />);
    expect(map.fitBounds).toHaveBeenCalledTimes(3);
  });

  it('sem resultados o mapa não se mexe', () => {
    const { rerender } = render(<RestaurantMap restaurants={[r('a', 41.1, -8.6)]} />);
    expect(map.fitBounds).toHaveBeenCalledTimes(1);
    rerender(<RestaurantMap restaurants={[r('x', 999, 0)]} />);
    expect(map.fitBounds).toHaveBeenCalledTimes(1);
  });

  it('não enquadra enquanto há focusCenter (perto de mim)', () => {
    render(<RestaurantMap restaurants={[r('a', 41.1, -8.6)]} focusCenter={[41.1, -8.6]} />);
    expect(map.fitBounds).not.toHaveBeenCalled();
  });

  it('volta a enquadrar quando o focusCenter é libertado', () => {
    const { rerender } = render(<RestaurantMap restaurants={[r('a', 41.1, -8.6)]} focusCenter={[41.1, -8.6]} />);
    expect(map.fitBounds).not.toHaveBeenCalled();
    rerender(<RestaurantMap restaurants={[r('a', 41.1, -8.6)]} focusCenter={null} />);
    expect(map.fitBounds).toHaveBeenCalledTimes(1);
  });

  it('a seleção não reenquadra o mapa', () => {
    const restaurants = [r('a', 41.1, -8.6), r('b', 41.2, -8.5)];
    const { rerender } = render(<RestaurantMap restaurants={restaurants} selectedId={null} />);
    expect(map.fitBounds).toHaveBeenCalledTimes(1);
    rerender(<RestaurantMap restaurants={restaurants} selectedId="b" />);
    expect(map.fitBounds).toHaveBeenCalledTimes(1);
  });
});
