import { defaultMealTypes } from '@/hooks/forms/useMealScheduling';

describe('defaultMealTypes', () => {
  const types = defaultMealTypes((k) => k);

  it('has 6 meal types', () => {
    expect(types).toHaveLength(6);
  });

  it('includes jantar', () => {
    const jantar = types.find(m => m.value === 'jantar');
    expect(jantar).toBeDefined();
    expect(jantar!.label).toBe('Jantar');
    expect(jantar!.defaultTime).toBe('19:00');
    expect(jantar!.defaultDuration).toBe(2);
  });

  it('includes almoco', () => {
    const almoco = types.find(m => m.value === 'almoco');
    expect(almoco).toBeDefined();
    expect(almoco!.defaultTime).toBe('12:30');
  });

  it('includes pequeno-almoco', () => {
    const pa = types.find(m => m.value === 'pequeno-almoco');
    expect(pa).toBeDefined();
  });

  it('each type has required fields', () => {
    types.forEach(type => {
      expect(type.value).toBeTruthy();
      expect(type.label).toBeTruthy();
      expect(type.icon).toBeTruthy();
      expect(type.defaultTime).toMatch(/^\d{2}:\d{2}$/);
      expect(type.defaultDuration).toBeGreaterThan(0);
    });
  });
});