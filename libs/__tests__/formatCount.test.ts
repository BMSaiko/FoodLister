import { formatCount } from '../formatCount';

describe('formatCount', () => {
  it('never rounds above the real number', () => {
    expect(formatCount(2168)).toBe('2100+');
    expect(formatCount(9999)).toBe('9900+');
    expect(formatCount(10950)).toBe('10.9K+');
    expect(formatCount(19999)).toBe('19.9K+');
  });

  it('keeps exact values below 100', () => {
    expect(formatCount(42)).toBe('42');
    expect(formatCount(99)).toBe('99');
  });

  it('floors to tens and hundreds', () => {
    expect(formatCount(100)).toBe('100+');
    expect(formatCount(999)).toBe('990+');
    expect(formatCount(1000)).toBe('1000+');
    expect(formatCount(10000)).toBe('10.0K+');
  });
});