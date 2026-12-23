import { describe, expect, it } from 'vitest';
import { companyHue, companyInitials } from './companyMark';

describe('company mark', () => {
  it('takes two letters from Latin names and skips punctuation', () => {
    expect(companyInitials('PTTEP Digital Solutions')).toBe('PD');
    expect(companyInitials('Sino-Thai Engineering')).toBe('ST');
    expect(companyInitials('AIS')).toBe('A');
  });
  it('skips Thai legal prefixes and leading vowels', () => {
    expect(companyInitials('บริษัท เซ็นทรัล จำกัด')).toBe('ซ');
    expect(companyInitials('หจก. รุ่งเรือง')).toBe('ร');
  });
  it('never comes back empty and keeps one colour per company', () => {
    expect(companyInitials('')).toBe('?');
    expect(companyInitials(null)).toBe('?');
    expect(companyHue('Grab Thailand')).toBe(companyHue(' grab thailand '));
  });
});
