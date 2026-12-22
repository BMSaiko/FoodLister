import { isValidGoogleMapsUrl } from '@/utils/googleMapsExtractor';

describe('isValidGoogleMapsUrl', () => {
  it.each([
    'https://evil-google.com/maps',
    'https://google.com.evil.com/maps',
    'https://evilgoogle.com/maps?q=1',
    'ftp://google.com/maps',
    'https://evil.com/maps?q=google.com',
  ])('rejects %s', (url) => {
    expect(isValidGoogleMapsUrl(url)).toBe(false);
  });

  it.each([
    'https://google.com/maps/@38.7,-9.1,17z',
    'https://www.google.com/maps/place/Foo',
    'https://maps.google.com/?q=Lisboa',
    'https://maps.app.goo.gl/abc123',
    'https://goo.gl/maps/abc123',
  ])('accepts %s', (url) => {
    expect(isValidGoogleMapsUrl(url)).toBe(true);
  });
});
