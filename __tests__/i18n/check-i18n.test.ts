import { checkSource, inScope, collectTResolutions, type FileLoader } from '../../scripts/i18n/check-i18n';

const EN: Record<string, string> = {
  Guardar: 'Save',
  Cancelar: 'Cancel',
  Alpha: 'Alpha',
  Uno: 'One',
  'Nome A–Z': 'Name A–Z',
};

function rulesOf(source: string, file = 'app/page.tsx', en = EN, loader?: FileLoader): string[] {
  return checkSource(file, source, en, [], loader ? { loader } : {}).map((f) => f.rule);
}

describe('check-i18n bad cases', () => {
  it('flags JSX text without t()', () => {
    const rules = rulesOf(`const X = () => <div>Guardar alterações</div>;`);
    expect(rules).toContain('jsx-text');
  });

  it('flags literal text attributes', () => {
    const rules = rulesOf(
      `const X = () => <input placeholder="Pesquisar" aria-label="Procura" title="Procurar" alt="Ícone" />;`
    );
    expect(rules.filter((r) => r === 'attribute')).toHaveLength(4);
  });

  it('flags raw text attributes on components', () => {
    const rules = rulesOf(`const X = () => <ToviLoader text="A carregar..." />;`);
    expect(rules).toContain('attribute');
  });

  it('flags fallback literals in text attributes', () => {
    const rules = rulesOf(`const X = ({ label }) => <div aria-label={label ?? 'A carregar'} />;`);
    expect(rules).toContain('attribute');
  });

  it('flags conditional branches inside JSX', () => {
    const rules = rulesOf(`const X = ({ ok }) => <div>{ok ? 'A carregar' : 'Erro'}</div>;`);
    expect(rules.filter((r) => r === 'conditional')).toHaveLength(2);
  });

  it('flags logical-operator branches inside JSX', () => {
    const rules = rulesOf(`const X = ({ ok }) => <div>{ok && 'Mostrar mais'}</div>;`);
    expect(rules).toContain('conditional');
  });

  it('flags raw toast messages', () => {
    const rules = rulesOf(`function f() { toast.error('Erro ao guardar'); toast.success(t('Guardar')); }`);
    expect(rules.filter((r) => r === 'toast')).toHaveLength(1);
  });

  it('flags raw text in config objects', () => {
    const rules = rulesOf(`const S = [{ key: 'all', label: 'Tudo' }];`);
    expect(rules).toContain('config-object');
  });

  it('flags t() keys missing from EN', () => {
    const rules = rulesOf(`const X = () => <div>{t('Chave inexistente')}</div>;`);
    expect(rules).toContain('missing-en');
  });

  it('flags unresolvable dynamic t() calls', () => {
    const rules = rulesOf(`function f(key) { return t(key); }`);
    expect(rules).toContain('dynamic-t');
  });

  it('flags dynamic t() with raw fallback', () => {
    const rules = rulesOf(
      `const LABELS = { a: 'Alpha' }; function f(v) { return t(LABELS[v] || v); }`
    );
    expect(rules).toContain('dynamic-t');
  });

  it('flags dynamic t() over bare package imports', () => {
    const loader: FileLoader = (p) => (p === 'some-pkg.ts' ? `export const LABELS = { a: 'Alpha' };` : null);
    const source = `import { LABELS } from 'some-pkg'; function f(v) { return t(LABELS[v]); }`;
    const rules = rulesOf(source, 'app/page.tsx', EN, loader);
    expect(rules).toContain('dynamic-t');
  });
});

describe('check-i18n good cases', () => {
  it('accepts t()-wrapped text everywhere', () => {
    const rules = rulesOf(
      `const X = ({ ok }) => (
        <div>
          {t('Guardar')}
          <input placeholder={t('Cancelar')} aria-label={t('Guardar')} title={t('Guardar')} alt={t('Guardar')} />
          {ok ? t('Guardar') : t('Cancelar')}
        </div>
      );`
    );
    expect(rules).toHaveLength(0);
  });

  it('accepts toast and config objects wrapped in t()', () => {
    const rules = rulesOf(
      `function f() { toast.error(t('Cancelar')); } const S = [{ key: 'all', label: t('Guardar') }];`
    );
    expect(rules).toHaveLength(0);
  });

  it('accepts dynamic t() resolvable through a local const map', () => {
    const rules = rulesOf(`const LABELS = { a: 'Alpha' }; function f(v) { return t(LABELS[v]); }`);
    expect(rules).toHaveLength(0);
  });

  it('flags missing EN for resolvable dynamic values', () => {
    const rules = rulesOf(`const LABELS = { a: 'Sem traduçao' }; function f(v) { return t(LABELS[v]); }`);
    expect(rules).toContain('missing-en');
  });

  it('resolves map callback bindings and skips consumed config labels', () => {
    const source = `const ITEMS = [{ label: 'Uno' }]; const X = () => ITEMS.map((item) => <span>{t(item.label)}</span>);`;
    expect(rulesOf(source)).toHaveLength(0);
  });

  it('flags config labels rendered raw', () => {
    const source = `const ITEMS = [{ label: 'Uno' }]; const X = () => ITEMS.map((item) => <span>{item.label}</span>);`;
    expect(rulesOf(source)).toContain('config-object');
  });

  it('resolves destructured map parameters over Object.entries', () => {
    const source = `const SORTS = { recent: { label: 'Nome A–Z' } }; const X = () => Object.entries(SORTS).map(([k, s]) => <option key={k}>{t(s.label)}</option>);`;
    expect(rulesOf(source)).toHaveLength(0);
  });

  it('resolves imported consts across files', () => {
    const loader: FileLoader = (p) => {
      if (p === 'components/feed.ts') return `export const CATEGORIES = [{ key: 'novo', label: 'Uno' }];`;
      return null;
    };
    const source = `import { CATEGORIES } from '../components/feed'; const FILTERS = [{ key: null, label: 'Tudo' }, ...CATEGORIES]; const X = () => FILTERS.map(({ label }) => <button>{t(label)}</button>);`;
    const rules = rulesOf(source, 'app/feed.tsx', EN, loader);
    expect(rules).toContain('missing-en');
    expect(rules.filter((r) => r === 'config-object')).toHaveLength(0);
  });

  it('resolves @/ alias imports across files', () => {
    const loader: FileLoader = (p) => {
      if (p === 'libs/messages.ts') return `export const LABELS = { a: 'Alpha' };`;
      return null;
    };
    const source = `import { LABELS } from '@/libs/messages'; function f(v) { return t(LABELS[v]); }`;
    const rules = rulesOf(source, 'app/page.tsx', EN, loader);
    expect(rules).toHaveLength(0);
  });

  it('applies exceptions with reasons', () => {
    const rules = checkSource(
      'app/page.tsx',
      `const X = () => <button aria-label="Tovi" />;`,
      EN,
      [{ text: 'Tovi', reason: 'brand name' }]
    ).map((f) => f.rule);
    expect(rules).toHaveLength(0);
  });

  it('ignores metadata objects', () => {
    const rules = rulesOf(`export const metadata = { title: 'FoodLister', description: 'App' };`);
    expect(rules).toHaveLength(0);
  });

  it('ignores symbols and numbers only', () => {
    const rules = rulesOf(`const X = () => <div>{' '}{42}{' · '}</div>;`);
    expect(rules).toHaveLength(0);
  });

  it('parses tsx type syntax without false positives', () => {
    const source = `const X = React.forwardRef<React.ComponentRef<typeof P.Content>, React.ComponentPropsWithoutRef<typeof P.Content>>((props, ref) => <div title="Guarda">Guardar alterações</div>);`;
    const failures = checkSource('components/x.tsx', source, EN, []);
    expect(failures.map((f) => `${f.rule}:${f.text}`)).toEqual(['attribute:Guarda', 'jsx-text:Guardar alterações']);
  });
});

describe('scope', () => {
  it('excludes admin, marketing, api, debug and the dictionary', () => {
    expect(inScope('app/admin/page.tsx')).toBe(false);
    expect(inScope('app/marketing/page.tsx')).toBe(false);
    expect(inScope('components/admin/x.tsx')).toBe(false);
    expect(inScope('components/marketing/x.tsx')).toBe(false);
    expect(inScope('app/auth/debug/page.tsx')).toBe(false);
    expect(inScope('app/api/restaurants/route.ts')).toBe(false);
    expect(inScope('libs/languages.ts')).toBe(false);
  });

  it('includes visitor pages, [id] pages and shared code', () => {
    expect(inScope('app/page.js')).toBe(true);
    expect(inScope('app/meals/[id]/page.tsx')).toBe(true);
    expect(inScope('app/lists/[id]/edit/page.tsx')).toBe(true);
    expect(inScope('components/ui/common/FormActions.tsx')).toBe(true);
    expect(inScope('contexts/LanguageContext.tsx')).toBe(true);
    expect(inScope('hooks/useX.ts')).toBe(true);
    expect(inScope('libs/subscription.ts')).toBe(true);
  });

  it('skips tests, stories and declarations', () => {
    expect(inScope('components/x.test.tsx')).toBe(false);
    expect(inScope('components/x.stories.tsx')).toBe(false);
    expect(inScope('components/x.d.ts')).toBe(false);
  });
});

describe('collectTResolutions', () => {
  it('records consumed literal positions for cross-file skip', () => {
    const res = collectTResolutions('app/page.tsx', `const ITEMS = [{ label: 'Uno' }]; const X = () => ITEMS.map((i) => <span>{t(i.label)}</span>);`, EN);
    expect(res.failures).toHaveLength(0);
    expect(res.consumed.some((c) => c.endsWith(':') === false && c.includes('app/page.tsx'))).toBe(true);
  });
});
