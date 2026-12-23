describe('restaurantsVersion', () => {
  beforeEach(() => {
    jest.resetModules();
    window.sessionStorage.clear();
  });

  const load = () => require('@/utils/restaurantsVersion') as typeof import('@/utils/restaurantsVersion');

  it('leaves urls untouched before any write', () => {
    expect(load().withRestaurantsVersion('/api/restaurants?page=1')).toBe('/api/restaurants?page=1');
  });

  it('adds the version after a write, with or without a query', () => {
    const { markRestaurantsChanged, withRestaurantsVersion } = load();
    markRestaurantsChanged();
    expect(withRestaurantsVersion('/api/restaurants?page=1')).toMatch(/^\/api\/restaurants\?page=1&v=\w+$/);
    expect(withRestaurantsVersion('/api/restaurants/no-coords')).toMatch(/^\/api\/restaurants\/no-coords\?v=\w+$/);
  });

  it('keeps the version after a full page load', () => {
    const first = load();
    first.markRestaurantsChanged();
    const url = first.withRestaurantsVersion('/api/restaurants');
    jest.resetModules();
    expect(load().withRestaurantsVersion('/api/restaurants')).toBe(url);
  });
});
