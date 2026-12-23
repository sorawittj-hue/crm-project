import { describe, expect, it } from 'vitest';
import { csvToCustomers, parseCsv } from './csv';

describe('parseCsv', () => {
  it('keeps commas, quotes and line breaks inside quoted cells', () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi""\nthere"\r\n\r\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"\nthere']]);
  });
  it('reads semicolon files', () => {
    expect(parseCsv('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
  });
});

describe('csvToCustomers', () => {
  it('maps Thai headers, skips duplicates and unnamed rows, and clears bad emails', () => {
    const csv = '\uFEFFชื่อลูกค้า,บริษัท,อีเมล,ระดับ (Tier)\nคุณเอ,ABC,a@abc.co,gold\nคุณเอ,ABC,,\n,,x@y.z,\nคุณบี,XYZ,wrong,\nเก่า,OLD,,';
    const result = csvToCustomers(csv, [{ name: 'เก่า', company: 'old' }]);
    expect(result).toMatchObject({ duplicates: 2, unnamed: 1, badEmails: 1 });
    expect(result.customers).toEqual([
      { name: 'คุณเอ', company: 'ABC', email: 'a@abc.co', tier: 'Gold' },
      { name: 'คุณบี', company: 'XYZ', email: '', tier: 'Silver' },
    ]);
  });
  it('uses the company as the name when there is no name column', () => {
    expect(csvToCustomers('company\nABC').customers[0].name).toBe('ABC');
  });
  it('reports a file without usable columns', () => {
    expect(csvToCustomers('foo,bar\n1,2')).toEqual({ error: 'columns' });
  });
});
