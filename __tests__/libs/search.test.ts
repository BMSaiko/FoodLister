import {
  parseSearchTerms,
  escapePostgrestPattern,
  quotePostgrestValue,
  normalizeAccents,
  buildAccentInsensitivePatterns,
  buildTermConditions,
  applySearchFilter,
} from '@/libs/search';

describe('parseSearchTerms', () => {
  it('returns [] for empty or blank queries', () => {
    expect(parseSearchTerms('')).toEqual([]);
    expect(parseSearchTerms('   ')).toEqual([]);
  });

  it('splits on whitespace and trims', () => {
    expect(parseSearchTerms('pizza  porto   cafe')).toEqual(['pizza', 'porto', 'cafe']);
  });

  it('dedupes and caps at six terms', () => {
    const query = ['a', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].join(' ');
    expect(parseSearchTerms(query)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });
});

describe('escapePostgrestPattern', () => {
  it('escapes backslash, percent and underscore', () => {
    expect(escapePostgrestPattern('50%')).toBe('50\\%');
    expect(escapePostgrestPattern('a_b')).toBe('a\\_b');
    expect(escapePostgrestPattern('back\\slash')).toBe('back\\\\slash');
  });

  it('leaves plain text untouched', () => {
    expect(escapePostgrestPattern('pizza')).toBe('pizza');
  });
});

describe('quotePostgrestValue', () => {
  it('leaves simple values unquoted', () => {
    expect(quotePostgrestValue('%pizza%')).toBe('%pizza%');
  });

  it('quotes and escapes values containing comma, quote or paren', () => {
    expect(quotePostgrestValue('a,b')).toBe('"a,b"');
    expect(quotePostgrestValue('say "hi"')).toBe('"say \\"hi\\""');
    expect(quotePostgrestValue('x(y)')).toBe('"x(y)"');
  });
});

describe('normalizeAccents', () => {
  it('strips diacritics', () => {
    expect(normalizeAccents('café')).toBe('cafe');
    expect(normalizeAccents('portuguesa')).toBe('portuguesa');
  });
});

describe('buildAccentInsensitivePatterns', () => {
  it('returns a single pattern when the term has no accents', () => {
    expect(buildAccentInsensitivePatterns('pizza')).toEqual(['%pizza%']);
  });

  it('adds the normalized pattern when accents are present', () => {
    expect(buildAccentInsensitivePatterns('café')).toEqual(['%café%', '%cafe%']);
  });
});

describe('buildTermConditions', () => {
  it('builds name and location ilike conditions by default', () => {
    expect(buildTermConditions('pizza')).toEqual([
      'name.ilike.%pizza%',
      'location.ilike.%pizza%',
    ]);
  });

  it('honours a custom column list', () => {
    expect(buildTermConditions('pizza', ['name'])).toEqual(['name.ilike.%pizza%']);
  });

  it('expands accented terms into accent and normalized conditions', () => {
    expect(buildTermConditions('café')).toEqual([
      'name.ilike.%café%',
      'location.ilike.%café%',
      'name.ilike.%cafe%',
      'location.ilike.%cafe%',
    ]);
  });
});

describe('applySearchFilter', () => {
  function makeChain() {
    const calls: { method: string; arg: string }[] = [];
    const chain: Record<string, (filter: string) => unknown> = {
      or: (filter) => { calls.push({ method: 'or', arg: filter }); return chain; },
      and: (filter) => { calls.push({ method: 'and', arg: filter }); return chain; },
    };
    return { chain, calls };
  }

  it('returns the query untouched when there are no terms', () => {
    const { chain, calls } = makeChain();
    expect(applySearchFilter(chain, [])).toBe(chain);
    expect(calls).toHaveLength(0);
  });

  it('uses or() for a single term across name and location', () => {
    const { chain, calls } = makeChain();
    applySearchFilter(chain, ['pizza']);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual({ method: 'or', arg: 'name.ilike.%pizza%,location.ilike.%pizza%' });
  });

  it('emits one or() per term — PostgREST ANDs repeated or params', () => {
    const { chain, calls } = makeChain();
    applySearchFilter(chain, ['pizza', 'porto']);
    expect(calls).toHaveLength(2);
    expect(calls.every((c) => c.method === 'or')).toBe(true);
    expect(calls[0].arg).toBe('name.ilike.%pizza%,location.ilike.%pizza%');
    expect(calls[1].arg).toBe('name.ilike.%porto%,location.ilike.%porto%');
  });

  it('honours custom columns for a single term', () => {
    const { chain, calls } = makeChain();
    applySearchFilter(chain, ['pizza'], ['name']);
    expect(calls[0]).toEqual({ method: 'or', arg: 'name.ilike.%pizza%' });
  });
});