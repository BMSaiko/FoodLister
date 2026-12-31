import { createEvent, fireEvent, render } from '@testing-library/react';
import RestaurantMap from '@/components/ui/RestaurantMap/RestaurantMap';

const mockNavigate = jest.fn();
const mockMap = {
  flyTo: jest.fn(), getCenter: jest.fn(() => ({ lat: 1, lng: 2 })), fitBounds: jest.fn(), invalidateSize: jest.fn(),
  getZoom: jest.fn(() => 12), on: jest.fn(), off: jest.fn(), closePopup: jest.fn(),
};
let mockContent: HTMLElement;

jest.mock('@/hooks/navigation/useAppNavigation', () => ({ __esModule: true, default: () => ({ navigate: mockNavigate }) }));
jest.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TileLayer: () => null,
  Marker: () => null,
  ZoomControl: () => null,
  useMap: () => mockMap,
}));
jest.mock('react-leaflet-cluster', () => ({ __esModule: true, default: () => null }));
jest.mock('react-leaflet-cluster/dist/assets/MarkerCluster.css', () => ({}), { virtual: true });
jest.mock('react-leaflet-cluster/dist/assets/MarkerCluster.Default.css', () => ({}), { virtual: true });
jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

import L from 'leaflet';

function clickPopup(init: MouseEventInit = {}) {
  jest.spyOn(L.Popup.prototype, 'setContent').mockImplementation(function (this: L.Popup, content) {
    mockContent = content as HTMLElement;
    return this;
  });
  jest.spyOn(L.Popup.prototype, 'openOn').mockReturnThis();
  const restaurant = { id: 'r1', name: 'Tasca', latitude: 41.1, longitude: -8.6 } as never;
  render(<RestaurantMap restaurants={[restaurant]} selectedId="r1" />);
  const link = mockContent.querySelector('a.popup-cta') as HTMLAnchorElement;
  const event = createEvent.click(link, { button: 0, ...init });
  fireEvent(link, event);
  return event;
}

describe('RestaurantMap popup link', () => {
  beforeEach(() => mockNavigate.mockClear());

  it('navigates through the router', () => {
    expect(clickPopup().defaultPrevented).toBe(true);
    expect(mockNavigate).toHaveBeenCalledWith('/restaurants/r1');
  });

  it('leaves modified clicks to the browser', () => {
    expect(clickPopup({ ctrlKey: true }).defaultPrevented).toBe(false);
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe('RestaurantMap popup nota', () => {
  function popupContentFor(restaurant: Record<string, unknown>): HTMLElement {
    jest.restoreAllMocks();
    jest.spyOn(L.Popup.prototype, 'setContent').mockImplementation(function (this: L.Popup, content) {
      mockContent = content as HTMLElement;
      return this;
    });
    jest.spyOn(L.Popup.prototype, 'openOn').mockReturnThis();
    render(<RestaurantMap restaurants={[restaurant as never]} selectedId={restaurant.id as string} />);
    return mockContent;
  }

  it('mostra «Sem avaliações» e nunca «0.0» quando rating é 0', () => {
    const content = popupContentFor({ id: 'r0', name: 'Zero', latitude: 41.1, longitude: -8.6, rating: 0 });
    expect(content.textContent).toContain('Sem avaliações');
    expect(content.textContent).not.toContain('0.0');
  });

  it('mostra «Sem avaliações» quando rating é null', () => {
    const content = popupContentFor({ id: 'rn', name: 'Null', latitude: 41.1, longitude: -8.6, rating: null });
    expect(content.textContent).toContain('Sem avaliações');
    expect(content.textContent).not.toContain('0.0');
  });

  it('mostra a nota quando há avaliações', () => {
    const content = popupContentFor({ id: 'r45', name: 'Quatro', latitude: 41.1, longitude: -8.6, rating: 4.5 });
    expect(content.textContent).toContain('4.5');
    expect(content.textContent).not.toContain('Sem avaliações');
  });
});
