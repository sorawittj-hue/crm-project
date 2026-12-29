import { describe, expect, it } from 'vitest';
import { docxLines, readDocument, withoutRunningHeads } from './readDocument';

const p = (text, list, level = 0) => `<w:p>${list ? `<w:pPr><w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${list}"/></w:numPr></w:pPr>` : ''}<w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const numbering = '<w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl><w:lvl w:ilvl="1"><w:numFmt w:val="decimal"/></w:lvl></w:abstractNum><w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>';

describe('docxLines', () => {
  it('counts the numbers Word only shows', () => {
    expect(docxLines(p('โน้ตบุ๊ก', 1) + p('RAM 16 GB', 1, 1) + p('SSD &amp; HDD', 1, 1) + p('จอภาพ', 1) + p('HDMI', 2), numbering))
      .toEqual(['1. โน้ตบุ๊ก', '1.1. RAM 16 GB', '1.2. SSD & HDD', '2. จอภาพ', '- HDMI']);
  });

  it('puts the short cells of a table row on one line', () => {
    const row = `<w:tr><w:tc>${p('1')}</w:tc><w:tc>${p('โน้ตบุ๊ก')}</w:tc><w:tc>${p('5 เครื่อง')}</w:tc></w:tr>`;
    expect(docxLines(`<w:tbl>${row}</w:tbl>${p('จบ')}`)).toEqual(['1 โน้ตบุ๊ก 5 เครื่อง', 'จบ']);
  });
});

describe('withoutRunningHeads', () => {
  it('drops the lines every page repeats at its edges', () => {
    const page = (n) => ['เทศบาลตัวอย่าง', `หน้า ${n}`, `ข้อ ${n} ก`, 'RAM', 'SSD', 'ลงชื่อ', 'ประธาน'];
    expect(withoutRunningHeads([1, 2, 3].map(page))).toEqual(['ข้อ 1 ก', 'RAM', 'SSD', 'ข้อ 2 ก', 'RAM', 'SSD', 'ข้อ 3 ก', 'RAM', 'SSD']);
  });
});

describe('readDocument', () => {
  it('says why a file cannot be used', async () => {
    await expect(readDocument(new File(['x'], 'tor.doc'))).rejects.toThrow('บันทึกเป็น .docx');
    await expect(readDocument(new File(['x'], 'tor.zip'))).rejects.toThrow('ใช้ได้กับไฟล์');
    await expect(readDocument(new File(['x'], 'tor.docx'))).rejects.toThrow('เปิด tor.docx ไม่ได้');
    expect(await readDocument(new File(['ก\n\nข'], 'tor.txt'))).toEqual(['ก', 'ข']);
  });
});
