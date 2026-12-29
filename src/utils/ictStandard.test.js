import { describe, expect, it } from 'vitest';
import standard from '../data/ictStandard-2569-10.json';
import { compareStandards, hasLostMarks, pageLines, parseIctStandard, standardProblems, tidyThai } from './ictStandard';

const page = (...lines) => lines.map((text) => ({ text, gapAfter: false }));

const document = (price = '25,000') => [
  page('เกณฑ์ราคากลางและคุณลักษณะพื้นฐานการจัดหาอุปกรณ์และระบบคอมพิวเตอร์', 'ฉบับเดือนมีนาคม 2571', 'ประกาศ ณ วันที่ 5 มีนาคม 2571'),
  page('แนวทางการพิจารณาเบื้องต้น', '1. ผ่านการใช้งานมาแล้วไม่น้อยกว่า 7 ปี', '2. ราคารวมภาษีมูลค่าเพิ่มแล้ว'),
  page(
    `1. เครื่องคอมพิวเตอร์โน้ตบุ๊ก สำหรับงานสำนักงาน ราคา ${price} บาท`, 'คุณลักษณะพื้นฐาน',
    '- มีหน่วยความจำหลัก (RAM) ชนิด DDR5 หรือดีกว่า', 'ขนาดไม่น้อยกว่า 16 GB', '- มีกล้องความละเอียดไม่น้อยกว่า 720p',
    '2. จอแสดงภาพ ราคา 4,000 บาท', 'คุณลักษณะพื้นฐาน', '- มีขนาดไม่น้อยกว่า 21.5 นิ้ว',
  ),
];

describe('tidyThai', () => {
  it('closes gaps after Thai marks and keeps the ones between words', () => {
    expect(tidyThai('ไม่ น้ อยกว่ า 8 แกนหลั ก')).toBe('ไม่น้อยกว่า 8 แกนหลัก');
    expect(tidyThai('เครื่องพิมพ์ หรือ LED')).toBe('เครื่องพิมพ์ หรือ LED');
    expect(tidyThai('มิ ตรต่ อสิ่ งแวดล้ อม')).toBe('มิตรต่อสิ่งแวดล้อม');
  });
});

describe('pageLines', () => {
  it('puts words back in reading order', () => {
    const words = [{ text: 'สอง', x: 10, y: 80 }, { text: ' ท้าย', x: 60, y: 100.4 }, { text: 'หนึ่ง', x: 10, y: 100 }];
    expect(pageLines(words).map((l) => l.text)).toEqual(['หนึ่ง ท้าย', 'สอง']);
  });
});

describe('parseIctStandard', () => {
  it('reads the edition, the items with their specs, and the advice', () => {
    const parsed = parseIctStandard(document());
    expect(parsed).toMatchObject({ key: '2571-03', label: 'มีนาคม 2571', announced: '5 มีนาคม 2571' });
    expect(parsed.items.map((i) => [i.no, i.name, i.price])).toEqual([[1, 'เครื่องคอมพิวเตอร์โน้ตบุ๊ก สำหรับงานสำนักงาน', 25000], [2, 'จอแสดงภาพ', 4000]]);
    expect(parsed.items[0].specs).toEqual(['มีหน่วยความจำหลัก (RAM) ชนิด DDR5 หรือดีกว่าขนาดไม่น้อยกว่า 16 GB', 'มีกล้องความละเอียดไม่น้อยกว่า 720p']);
    expect(parsed.notes[0].points).toHaveLength(2);
    expect(standardProblems(parsed)).toEqual([]);
  });

  it('is null for any other document', () => {
    expect(parseIctStandard([page('ใบเสนอราคา', '1. Notebook ราคา 25,000 บาท')])).toBeNull();
    expect(parseIctStandard([])).toBeNull();
  });
});

describe('compareStandards', () => {
  it('lists price and spec changes, new items and dropped ones', () => {
    const before = parseIctStandard(document());
    const after = structuredClone(parseIctStandard(document('27,000')));
    after.items[1] = { ...after.items[1], name: 'จอแสดงภาพ แบบใหม่' };
    const { added, removed, changed } = compareStandards(before, after);
    expect(changed.map((c) => [c.item.no, c.was.price, c.item.price])).toEqual([[1, 25000, 27000]]);
    expect(added.map((i) => i.name)).toEqual(['จอแสดงภาพ แบบใหม่']);
    expect(removed.map((i) => i.name)).toEqual(['จอแสดงภาพ']);
  });
});

describe('hasLostMarks', () => {
  it('spots a file whose tone marks are gone', () => {
    const strip = (text) => text.replace(/[่้๊๋์็]/g, '');
    expect(hasLostMarks(standard)).toBe(false);
    expect(hasLostMarks({ items: standard.items.map((i) => ({ ...i, specs: i.specs.map(strip) })) })).toBe(true);
  });
});

describe('the edition shipped with the app', () => {
  it('is complete', () => {
    expect(standard).toMatchObject({ key: '2569-10', label: 'ตุลาคม 2569' });
    expect(standard.items.map((i) => i.no)).toEqual(Array.from({ length: 70 }, (_, i) => i + 1));
    expect(standard.items.every((i) => i.price > 0)).toBe(true);
    expect(standard.notes.map((n) => n.points.length)).toEqual([5, 14, 3]);
    expect(standardProblems(standard)).toEqual([]);
  });
});
