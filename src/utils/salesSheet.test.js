import { Buffer } from 'node:buffer';
import { crc32, deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { dailyChanges, guessPerson, keepForAccount, pipelineBlocks, readSalesWorkbook, sheetMonths } from './salesSheet';

/** A minimal zip, as Excel writes it: every part deflated, listed again at the end. */
function zip(files) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text);
    const packed = deflateRawSync(raw);
    const title = Buffer.from(name);
    const info = Buffer.alloc(26);
    info.writeUInt16LE(20, 0);
    info.writeUInt16LE(8, 4);
    info.writeUInt32LE(crc32(raw), 10);
    info.writeUInt32LE(packed.length, 14);
    info.writeUInt32LE(raw.length, 18);
    info.writeUInt16LE(title.length, 22);
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), info, title, packed);
    const entry = Buffer.alloc(14);
    entry.writeUInt32LE(offset, 10);
    directory.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), info, entry, title);
    offset += 30 + title.length + packed.length;
  }
  const list = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(list.length, 12);
  end.writeUInt32LE(offset, 16);
  const all = Buffer.concat([...parts, list, end]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}

const row = (n, cells) => `<row r="${n}">${Object.entries(cells).map(([column, value]) => {
  if (value === null) return `<c r="${column}${n}" s="5" />`;
  return typeof value === 'number' ? `<c r="${column}${n}"><f>X1</f><v>${value}</v></c>` : `<c r="${column}${n}" t="str"><f>"ยอด "&amp;X1</f><v>${value}</v></c>`;
}).join('')}</row>`;
const workbook = (rows, year = 2569) => zip({
  'xl/workbook.xml': '<workbook><sheets><sheet name="สรุป" sheetId="1" r:id="rId1" /><sheet name="Data" sheetId="2" r:id="rId2"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId2" Target="worksheets/sheet2.xml" /><Relationship Id="rId1" Target="/xl/worksheets/sheet1.xml" /></Relationships>',
  'xl/sharedStrings.xml': '<sst><si><t>เดือนที่</t></si><si><r><t>Last Year </t></r><r><t xml:space="preserve">Sales</t></r></si></sst>',
  'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${row(1, { A: 'เดือน', B: 'เอ &amp; บี' })}</sheetData></worksheet>`,
  'xl/worksheets/sheet2.xml': `<worksheet><cols><col min="1" /></cols><sheetData>${row(1, { A: 'ข้อมูล' })}<row r="4"><c r="A4" t="str"><v>ปี</v></c><c r="B4" t="s"><v>0</v></c><c r="E4" t="str"><v>ยอด เอ &amp; บี</v></c><c r="F4" t="str"><v>ยอด ซี</v></c><c r="G4" t="s"><v>1</v></c><c r="I4" t="str"><v>Target เอ &amp; บี</v></c><c r="J4" t="str"><v>Target ซี</v></c><c r="K4" t="str"><v>Team Target</v></c></row>${
    rows.map((cells, i) => row(5 + i, { A: year, B: i + 1, ...cells })).join('')}${row(5 + rows.length, { A: 'รวม', E: 999 })}</sheetData></worksheet>`,
});
const SAMPLE = [{ E: 100, F: null, G: 80, I: 90, J: 0 }, { E: 200.5, F: 50, G: 70, I: 90, J: 40 }, { E: null, F: null, I: 90, J: 40 }];
const linked = (figures, more) => keepForAccount(figures, { me: 0, everyone: true, useTargets: true, ...more });

describe('readSalesWorkbook', () => {
  it('finds the data sheet by its headings and reads saved formula results', async () => {
    const figures = await readSalesWorkbook(workbook(SAMPLE));
    expect(figures.year).toBe(2026);
    expect(figures.people.map((p) => p.name)).toEqual(['เอ & บี', 'ซี']);
    expect(figures.people[0].sales.slice(0, 4)).toEqual([100, 200.5, null, null]);
    expect(figures.people[1]).toMatchObject({ sales: expect.arrayContaining([50]), targets: expect.arrayContaining([0, 40]) });
    expect(figures.lastYear.slice(0, 3)).toEqual([80, 70, null]);
  });

  it('accepts a year already written as ค.ศ.', async () => {
    expect((await readSalesWorkbook(workbook(SAMPLE, 2027))).year).toBe(2027);
  });

  it('says why a file cannot be used', async () => {
    const encrypted = new Uint8Array(600);
    encrypted.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    await expect(readSalesWorkbook(encrypted.buffer)).rejects.toMatchObject({ code: 'protected' });
    await expect(readSalesWorkbook(new TextEncoder().encode('ไม่ใช่ไฟล์ Excel').buffer)).rejects.toMatchObject({ code: 'damaged' });
    await expect(readSalesWorkbook(workbook(SAMPLE).slice(0, 700))).rejects.toMatchObject({ code: 'damaged' });
    await expect(readSalesWorkbook(workbook([]))).rejects.toMatchObject({ code: 'layout' });
  });
});

describe('sheetMonths', () => {
  it('keeps my figures, the team and each colleague apart', async () => {
    const data = linked(await readSalesWorkbook(workbook(SAMPLE)));
    expect(sheetMonths(data, 'mine')[1]).toEqual({ amount: 200.5, target: 90, lastYear: null });
    expect(sheetMonths(data, 'team')[1]).toEqual({ amount: 250.5, target: 130, lastYear: 70 });
    expect(sheetMonths(data, 1)[1]).toEqual({ amount: 50, target: 40, lastYear: null });
  });

  it('tells a month nobody filled in from a month without sales', async () => {
    const data = linked(await readSalesWorkbook(workbook(SAMPLE)));
    expect(sheetMonths(data, 'team')[2].amount).toBeNull();
    expect(sheetMonths(data, 'team')[0].amount).toBe(100);
  });

  it('leaves my own target alone when asked to', async () => {
    const data = linked(await readSalesWorkbook(workbook(SAMPLE)), { useTargets: false });
    expect(sheetMonths(data, 'mine')[0].target).toBeNull();
    expect(sheetMonths(data, 'team')[0].target).toBe(90);
  });

  it('never saves colleagues for someone who is not an admin', async () => {
    const data = keepForAccount(await readSalesWorkbook(workbook(SAMPLE)), { me: 1, everyone: false, useTargets: true });
    expect(data.people.map((p) => p.name)).toEqual(['ซี']);
    expect(data.lastYear).toBeUndefined();
    expect(sheetMonths(data, 'mine')[1].amount).toBe(50);
    expect(sheetMonths(data, 'team')).toBeNull();
  });
});

describe('guessPerson', () => {
  const people = [{ name: 'A', sales: [10, 20, null] }, { name: 'B', sales: [30, 40, null] }];
  it('goes by matching figures, then by name, then takes the first', () => {
    expect(guessPerson(people, [0, 40, 0], 'A')).toBe(1);
    expect(guessPerson(people, [0, 0, 0], ' b ')).toBe(1);
    expect(guessPerson(people, [0, 0, 0], 'someone')).toBe(0);
  });
});

describe('dailyChanges', () => {
  const reading = (day, ...sales) => ({ day, data: linked({ year: 2026, people: [{ name: 'A', sales, targets: [] }], lastYear: [] }) });
  it('lists what changed since the reading before, newest first', () => {
    const rows = [reading('2026-02-04', 90, 70), reading('2026-02-03', 100, 70), reading('2026-02-02', 100, 50), reading('2026-02-01', 100)];
    expect(dailyChanges(rows, 'mine')).toEqual([
      { day: '2026-02-04', changes: [{ month: 1, delta: -10 }] },
      { day: '2026-02-03', changes: [{ month: 2, delta: 20 }] },
      { day: '2026-02-02', changes: [{ month: 2, delta: 50 }] },
    ]);
  });
});

describe('pipelineBlocks', () => {
  it('gives open deals in the columns of the workbook, with Excel day numbers', () => {
    const deals = [
      { id: 'late', title: 'NAS', stage: 'lead', value: 5, created_at: '2026-01-02T05:00:00Z' },
      { id: 'd', title: '=Server\tใหม่', company: 'บริษัท ก', stage: 'proposal', value: '1500', created_at: '2026-01-01T05:00:00Z', expected_close_date: '2026-01-31' },
      { id: 'w', title: 'x', stage: 'won', value: 9, created_at: '2026-01-01' },
    ];
    const activities = [
      { deal_id: 'd', title: 'นัด demo', scheduled_at: '2026-01-20T05:00:00Z' },
      { deal_id: 'd', title: 'โทร', scheduled_at: '2026-01-10T05:00:00Z' },
      { deal_id: 'd', title: 'ทำแล้ว', scheduled_at: '2026-01-05T05:00:00Z', completed_at: '2026-01-05T06:00:00Z' },
    ];
    const blocks = pipelineBlocks(deals, activities, 'เอ');
    expect(blocks.count).toBe(2);
    expect(blocks.main.split('\r\n')).toEqual(['46023\tเอ\tบริษัท ก\t =Server ใหม่\t1500\t3-Proposal', '46024\tเอ\tNAS\tNAS\t5\t1-Lead']);
    expect(blocks.plan.split('\r\n')).toEqual(['46053\tโทร\t46032', '\t\t']);
  });
});
