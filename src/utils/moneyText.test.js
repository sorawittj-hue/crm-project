import { describe, expect, it } from 'vitest';
import { countDigits, groupDigits, plainNumber } from './moneyText';

describe('money text', () => {
  it('reads what people type and paste', () => {
    expect(plainNumber('2,100,000')).toBe('2100000');
    expect(plainNumber('฿1,234.50 บาท')).toBe('1234.50');
    expect(plainNumber('๑๒,๕๐๐')).toBe('12500');
    expect(plainNumber('0500')).toBe('500');
    expect(plainNumber('.5')).toBe('.5');
    expect(plainNumber('1.2.3')).toBe('1.23');
    expect(plainNumber(520000)).toBe('520000');
    expect(plainNumber(null)).toBe('');
    expect(plainNumber('0')).toBe('0');
  });

  it('groups thousands and leaves unfinished numbers alone', () => {
    expect(groupDigits('2100000')).toBe('2,100,000');
    expect(groupDigits('999')).toBe('999');
    expect(groupDigits('1234.')).toBe('1,234.');
    expect(groupDigits('1234.5678')).toBe('1,234.5678');
    expect(groupDigits('')).toBe('');
  });

  it('counts the characters a cursor has passed', () => {
    expect(countDigits('฿1,23')).toBe(3);
  });
});
