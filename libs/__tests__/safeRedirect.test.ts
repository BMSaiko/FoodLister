import { safeRedirect } from '@/libs/safeRedirect';

describe('safeRedirect', () => {
  it('aceita caminhos internos', () => {
    expect(safeRedirect('/restaurants/abc', '/restaurants')).toBe('/restaurants/abc');
    expect(safeRedirect('/lists?tag=porto', '/restaurants')).toBe('/lists?tag=porto');
    expect(safeRedirect('  /restaurants/abc  ', '/restaurants')).toBe('/restaurants/abc');
  });

  it('rejeita destinos externos', () => {
    expect(safeRedirect('https://x.com', '/restaurants')).toBe('/restaurants');
    expect(safeRedirect('http://x.com', '/restaurants')).toBe('/restaurants');
    expect(safeRedirect('javascript:alert(1)', '/restaurants')).toBe('/restaurants');
  });

  it('rejeita relativos de protocolo e truques de barra', () => {
    expect(safeRedirect('//x.com', '/restaurants')).toBe('/restaurants');
    expect(safeRedirect('/\\x.com', '/restaurants')).toBe('/restaurants');
    expect(safeRedirect('/\nx.com', '/restaurants')).toBe('/restaurants');
    expect(safeRedirect('/foo\\bar', '/restaurants')).toBe('/restaurants');
  });

  it('rejeita vazio e não texto', () => {
    expect(safeRedirect('', '/restaurants')).toBe('/restaurants');
    expect(safeRedirect('   ', '/restaurants')).toBe('/restaurants');
    expect(safeRedirect(null, '/restaurants')).toBe('/restaurants');
    expect(safeRedirect(undefined, '/restaurants')).toBe('/restaurants');
    expect(safeRedirect(42, '/restaurants')).toBe('/restaurants');
  });

  it('usa /restaurants por defeito', () => {
    expect(safeRedirect('https://x.com')).toBe('/restaurants');
    expect(safeRedirect(null)).toBe('/restaurants');
  });
});