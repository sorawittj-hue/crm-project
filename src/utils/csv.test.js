import { describe, expect, it } from 'vitest';
import { csvToCustomers, csvToDeals, parseCsv, parseDate } from './csv';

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

describe('csvToDeals', () => {
  it('reads values, Thai years and stage names, and counts what it could not read', () => {
    const csv = 'ชื่อดีล,บริษัท,มูลค่า,ขั้นตอน,วันที่คาดว่าจะปิด\nServer,ABC,"฿300,000",เสนอราคา,31/12/2569\nServer,ABC,300000,,\nเก่า,OLD,5,ปิดได้,2026-11-02\n,XYZ,abc,อะไร,99/99/2026\n,,1,,';
    const result = csvToDeals(csv, [], { lead: 'ลูกค้าใหม่', proposal: 'เสนอราคา', won: 'ปิดได้' });
    expect(result).toMatchObject({ duplicates: 1, unnamed: 1, badDates: 1, badValues: 1, unknownStages: 1 });
    expect(result.deals.map((d) => [d.title, d.value, d.stage, d.expected_close_date, d.actual_close_date])).toEqual([
      ['Server', 300000, 'proposal', '2026-12-31', undefined],
      ['เก่า', 5, 'won', '2026-11-02', '2026-11-02'],
      ['XYZ', 0, 'lead', null, undefined],
    ]);
  });
  it('rejects dates that do not exist', () => {
    expect(parseDate('31/02/2026')).toBeNull();
    expect(parseDate('5/1/2026')).toBe('2026-01-05');
  });
});
