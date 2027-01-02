import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..', '..');
const DOC = join(ROOT, 'docs', 'reference', 'mutations.md');

const SCAN_DIRS = ['app', 'components', 'hooks', 'libs', 'contexts'];

const SKIP: RegExp[] = [
  /^app\/api\//,
  /(^|\/)admin\//,
  /(^|\/)marketing\//,
  /(^|\/)pricing\//,
  /(^|\/)subscription/,
  /^libs\/(stripe|ai|admin|marketing|auth|activity|restaurantRating)\.ts$/,
  /^libs\/notifications\//,
  /^libs\/(apiClient|cache|rate-limit)\.ts$/,
  /^libs\/supabase\//,
  /^hooks\/auth\/use(Public)?ApiClient\.ts$/,
  /^hooks\/data\/useApiMutation\.ts$/,
];

const WRITE_PATTERNS: RegExp[] = [
  /method:\s*['"](POST|PUT|PATCH|DELETE)['"]/,
  /(?<!toast)\.(insert|update|upsert)\(/,
  /\.delete\(\)/,
  /\b(post|put|patch|del|deleteRequest)\(\s*[`'"/]/,
];

function walk(dir: string, out: string[]) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry) && !entry.endsWith('.d.ts')) {
      out.push(full);
    }
  }
}

function isScanned(rel: string) {
  if (!SCAN_DIRS.some(dir => rel.startsWith(`${dir}/`))) return false;
  return !SKIP.some(re => re.test(rel));
}

function listedFiles() {
  const doc = readFileSync(DOC, 'utf8');
  const listed = new Set<string>();
  for (const match of doc.matchAll(/`([\w@./[\]-]+\.(?:ts|tsx))`/g)) {
    listed.add(match[1]);
  }
  return listed;
}

function writeSites() {
  const files: string[] = [];
  for (const dir of SCAN_DIRS) {
    const full = join(ROOT, dir);
    if (statSync(full).isDirectory()) walk(full, files);
  }
  const listed = listedFiles();
  const unlisted: string[] = [];
  for (const file of files) {
    const rel = file.slice(ROOT.length + 1).split(/[\\/]/).join('/');
    if (!isScanned(rel)) continue;
    const source = readFileSync(file, 'utf8');
    if (WRITE_PATTERNS.some(re => re.test(source)) && !listed.has(rel)) {
      unlisted.push(rel);
    }
  }
  return unlisted;
}

describe('mutations inventory guard', () => {
  it('lists every scanned file in docs/reference/mutations.md', () => {
    expect(listedFiles().size).toBeGreaterThan(0);
  });

  it('fails when a write site appears in a file the inventory does not list', () => {
    const unlisted = writeSites();
    if (unlisted.length > 0) {
      throw new Error(
        `Escritas fora do inventário: ${unlisted.join(', ')}. ` +
        'Adiciona cada ficheiro a docs/reference/mutations.md (classe, chaves, reversão e teste) ou marca-o fora de âmbito.'
      );
    }
    expect(unlisted).toEqual([]);
  });
});