import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

describe('seo routes', () => {
  it('blocks private areas and points to the sitemap', () => {
    const result = robots();
    expect(result.rules).toMatchObject({ disallow: ['/admin', '/api', '/auth'] });
    expect(result.sitemap).toMatch(/\/sitemap\.xml$/);
  });

  it('lists only public pages', () => {
    const paths = sitemap().map((entry) => new URL(entry.url).pathname);
    expect(paths).toEqual(['/', '/restaurants', '/lists', '/pricing']);
  });
});
