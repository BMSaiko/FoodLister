import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import manifest from '@/public/manifest.json';

const pngSize = (src: string) => {
  const file = path.join(process.cwd(), 'public', src);
  expect(existsSync(file)).toBe(true);
  const header = readFileSync(file);
  return `${header.readUInt32BE(16)}x${header.readUInt32BE(20)}`;
};

describe('web app manifest', () => {
  it('declares a stable identity in European Portuguese', () => {
    expect(manifest).toMatchObject({ id: '/', scope: '/', start_url: '/', display: 'standalone', lang: 'pt-PT' });
    expect(`${manifest.name} ${manifest.description}`).not.toMatch(/Organize seus|Aplicativo|compartilhar/);
    expect(manifest).not.toHaveProperty('orientation');
  });

  it('matches the theme colour of the viewport', () => {
    const layout = readFileSync(path.join(process.cwd(), 'app/layout.js'), 'utf8');
    expect(layout).toContain(`themeColor: '${manifest.theme_color}'`);
  });

  it('ships every icon and screenshot at the declared size', () => {
    for (const image of [...manifest.icons, ...manifest.screenshots]) expect(pngSize(image.src)).toBe(image.sizes);
    expect(manifest.screenshots.map(shot => shot.form_factor).sort()).toEqual(['narrow', 'wide']);
  });

  it('offers shortcuts inside the scope', () => {
    expect(manifest.shortcuts.map(shortcut => shortcut.url)).toEqual(['/restaurants', '/lists', '/meals']);
  });
});
