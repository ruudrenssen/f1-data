import { describe, it, expect } from 'vitest';
import { loadTable, num } from '../../src/lib/csv';

describe('loadTable', () => {
  it('loads a CSV from the csv folder', () => {
    expect(loadTable('status')).toContainEqual({ statusId: '1', status: 'Finished' });
  });
  it('turns \\N into null', () => {
    expect(loadTable('nulls', 'tests/fixtures')).toEqual([{ a: '1', b: null }, { a: 'x', b: '2' }]);
  });
});

describe('num', () => {
  it('parses numbers and keeps null', () => {
    expect(num('42')).toBe(42);
    expect(num(null)).toBeNull();
    expect(num('')).toBeNull();
  });
});
