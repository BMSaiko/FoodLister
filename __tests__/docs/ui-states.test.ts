import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..');
const DOC = join(ROOT, 'docs', 'reference', 'ui-states.md');
const APP = join(ROOT, 'app');

const PAGE_RE = /^page\.(tsx|ts|jsx|js)$/;

function walk(dir: string, out: string[]) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (PAGE_RE.test(entry)) out.push(full);
  }
}

function toRel(file: string) {
  return file.slice(ROOT.length + 1).split(/[\\/]/).join('/');
}

function toRoute(rel: string) {
  const dir = rel.replace(/^app\//, '').replace(/(^|\/)page\.(tsx|ts|jsx|js)$/, '');
  const route = dir.split('/').filter(seg => !/^\(.*\)$/.test(seg)).join('/');
  return route === '' ? '/' : `/${route}`;
}

function pageRoutes() {
  const files: string[] = [];
  walk(APP, files);
  return files
    .map(toRel)
    .filter(rel => !rel.startsWith('app/api/'))
    .map(toRoute);
}

function matrixRoutes() {
  const doc = readFileSync(DOC, 'utf8');
  const routes = new Set<string>();
  for (const match of doc.matchAll(/^\|\s*`([^`]+)`\s*\|/gm)) {
    routes.add(match[1]);
  }
  return routes;
}

describe('ui-states matrix guard', () => {
  it('lists every app page route in docs/reference/ui-states.md', () => {
    const routes = pageRoutes();
    expect(routes.length).toBeGreaterThan(0);
    const listed = matrixRoutes();
    const missing = routes.filter(r => !listed.has(r));
    if (missing.length > 0) {
      throw new Error(
        `Rotas fora da matriz: ${missing.join(', ')}. ` +
        'Adiciona cada rota a docs/reference/ui-states.md (loading, vazio, erro, não encontrado e alvo) ou apaga a página.'
      );
    }
    expect(missing).toEqual([]);
  });

  it('fails when the matrix lists a route without a page file', () => {
    const listed = matrixRoutes();
    const routes = new Set(pageRoutes());
    const stale = [...listed].filter(r => !routes.has(r));
    if (stale.length > 0) {
      throw new Error(
        `A matriz lista rotas sem página: ${stale.join(', ')}. ` +
        'Apaga as linhas obsoletas de docs/reference/ui-states.md.'
      );
    }
    expect(stale).toEqual([]);
  });
});