import { describe, expect, it } from 'vitest';
import standard from '../data/ictStandard-2569-10.json';
import { matchStandard, parseTor, requirementsOf } from './tor';

const GOVERNMENT = `ขอบเขตของงาน (Terms of Reference : TOR)
โครงการจัดซื้อครุภัณฑ์คอมพิวเตอร์ จำนวน ๓ รายการ
๒. วัตถุประสงค์
๒.๑ เพื่อจัดซื้อเครื่องคอมพิวเตอร์ทดแทนเครื่องเดิม
๓. คุณสมบัติของผู้ยื่นข้อเสนอ
๓.๑ มีความสามารถตามกฎหมาย
๔. รายละเอียดคุณลักษณะเฉพาะ
๔.๑ เครื่องคอมพิวเตอร์ All In One สำหรับงานประมวลผล จำนวน ๑๐ เครื่อง ราคาเครื่องละ ๒๙,๐๐๐ บาท
๔.๑.๑ มีหน่วยประมวลผลกลาง (CPU) ที่มีแกนหลักรวมกันไม่น้อยกว่า ๘ แกนหลัก (๘ core) โดยมีความเร็วสัญญาณนาฬิกาสูงสุด
ไม่น้อยกว่า ๔.๘ GHz จำนวน ๑ หน่วย
๔.๑.๒ มีหน่วยความจำหลัก (RAM) ชนิด DDR5 หรือดีกว่า มีขนาดไม่น้อยกว่า ๓๒ GB
๔.๑.๓ มีหน่วยจัดเก็บข้อมูลชนิด Solid State Drive ขนาดความจุไม่น้อยกว่า ๑ TB จำนวน ๑ หน่วย
๔.๑.๔ รับประกันไม่น้อยกว่า ๓ ปี แบบ On-site Service
๔.๒ เครื่องพิมพ์ Multifunction เลเซอร์ หรือ LED สี จำนวน ๒ เครื่อง
๔.๒.๑ มีความละเอียดในการพิมพ์ไม่น้อยกว่า ๖๐๐x๖๐๐ dpi
๔.๓ เครื่องสำรองไฟฟ้า ขนาด ๘๐๐ VA จำนวน ๑๐ เครื่อง
๔.๓.๑ มีกำลังไฟฟ้าขาออก (Output) ไม่น้อยกว่า ๘๐๐ VA (๔๘๐ Watts)
๔.๓.๒ สามารถสำรองไฟฟ้าได้ไม่น้อยกว่า ๑๕ นาที
๕. กำหนดส่งมอบพัสดุ
ส่งมอบภายใน ๖๐ วัน นับถัดจากวันลงนามในสัญญา
๖. วงเงินงบประมาณ
วงเงินงบประมาณ ๓๔๗,๐๐๐ บาท
๗. ผู้ขายต้องรับประกันความชำรุดบกพร่องเป็นเวลา ๓ ปี`;

const brief = (tor) => tor.items.map((i) => [i.kind, i.qty, i.price, i.specs.length]);

describe('parseTor', () => {
  it('takes a numbered government TOR with Thai digits apart', () => {
    const tor = parseTor(GOVERNMENT);
    expect(tor.title).toBe('โครงการจัดซื้อครุภัณฑ์คอมพิวเตอร์ จำนวน 3 รายการ');
    expect(tor.budget).toBe(347000);
    expect(brief(tor)).toEqual([['aio', 10, 29000, 4], ['mfpLaser', 2, null, 1], ['ups', 10, null, 2]]);
    expect(tor.items[0].name).toBe('เครื่องคอมพิวเตอร์ All In One สำหรับงานประมวลผล');
    expect(tor.items[0].specs[0]).toMatch(/สูงสุดไม่น้อยกว่า 4\.8 GHz/); // A wrapped line is one requirement
    expect(tor.conditions).toHaveLength(2);
  });

  it('starts a new item when each item counts its requirements from one', () => {
    const tor = parseTor(`รายการที่ 1 เครื่องคอมพิวเตอร์โน้ตบุ๊ก จำนวน 5 เครื่อง
คุณลักษณะเฉพาะ
1. มีหน่วยประมวลผลกลาง (CPU) ไม่น้อยกว่า Intel Core i7 หรือเทียบเท่า
2. มีหน่วยความจำ DDR5 ขนาดไม่น้อยกว่า 16 GB
3. จอแสดงภาพขนาดไม่น้อยกว่า 14 นิ้ว จำนวน 1 จอ
รายการที่ 2 จอภาพ ขนาด 27 นิ้ว จำนวน 3 จอ
1. ขนาดไม่น้อยกว่า 27 นิ้ว
รวมเป็นเงินทั้งสิ้น 250,000 บาท`);
    expect(brief(tor)).toEqual([['notebook', 5, null, 3], ['monitor', 3, null, 1]]);
    expect(tor.budget).toBe(250000);
  });

  it('joins a price table with the details that follow it', () => {
    const tor = parseTor(`ลำดับ รายการ จำนวน ราคาต่อหน่วย จำนวนเงิน
1 เครื่องคอมพิวเตอร์ สำหรับงานสำนักงาน 20 เครื่อง 28,000.00 560,000.00
2 อุปกรณ์กระจายสัญญาณ (L2 Switch) ขนาด 24 ช่อง 1 เครื่อง 13,000.00 13,000.00
3 เครื่องฉายภาพโปรเจคเตอร์ 2 เครื่อง 25,000 50,000
รายละเอียดคุณลักษณะ
1. เครื่องคอมพิวเตอร์ สำหรับงานสำนักงาน
- มีหน่วยความจำหลัก (RAM) ชนิด DDR5 หรือดีกว่า มีขนาดไม่น้อยกว่า 16 GB
- มีแป้นพิมพ์และเมาส์`);
    expect(brief(tor)).toEqual([['desktop', 20, 28000, 2], ['switch', 1, 13000, 0], ['other', 2, 25000, 0]]);
  });

  it('keeps accessories of a computer as its requirements', () => {
    const tor = parseTor(`5.1 เครื่องคอมพิวเตอร์ตั้งโต๊ะ จำนวน 30 ชุด
5.1.1 หน่วยความจำ DDR5 16 GB
5.1.2 จอภาพ LED ขนาด 23.8 นิ้ว จำนวน 1 จอ
5.1.3 เครื่องสำรองไฟฟ้า ขนาด 800 VA จำนวน 1 เครื่อง
5.2 เครื่องแม่ข่าย (Server) จำนวน 1 เครื่อง วงเงิน 270,000 บาท`);
    expect(brief(tor)).toEqual([['desktop', 30, null, 3], ['server', 1, 270000, 0]]);
  });

  it('reads chat messages and e-mails', () => {
    expect(brief(parseTor('1. Notebook สำหรับประมวลผล 5 เครื่อง งบ 28,000\n2. PC สำนักงาน พร้อมจอ 10 เครื่อง\n3. ปริ้นเตอร์เลเซอร์ขาวดำ 2 เครื่อง\n4. UPS 1.5kVA 3 ตัว')))
      .toEqual([['notebook', 5, 28000, 0], ['desktop', 10, null, 0], ['laser', 2, null, 0], ['ups', 3, null, 0]]);
    const [laptop, server] = parseTor('- 10 x Dell Latitude laptop, i7, 32GB, 1TB SSD\n- 2 x HPE server DL380').items;
    expect(laptop).toMatchObject({ name: 'Dell Latitude laptop', qty: 10, specs: ['CPU Core i7', 'RAM 32 GB', 'SSD 1 TB'] });
    expect(server).toMatchObject({ kind: 'server', qty: 2 });
    expect(parseTor('ขอราคา โน๊ตบุ๊ค 3 เครื่อง ram 16 ssd 512 งบไม่เกิน 25000 ครับ').items[0]).toMatchObject({ kind: 'notebook', qty: 3, price: 25000, specs: ['RAM 16 GB', 'SSD 512 GB'] });
  });

  it('spreads the budget over the only item, and finds nothing in other text', () => {
    expect(parseTor('จะจัดซื้อเครื่องคอมพิวเตอร์โน้ตบุ๊ก จำนวน 12 เครื่อง\nมีหน่วยความจำหลัก (RAM) ไม่น้อยกว่า 16 GB\nวงเงิน 336,000 บาท').items[0]).toMatchObject({ name: 'เครื่องคอมพิวเตอร์โน้ตบุ๊ก', price: 28000 });
    expect(parseTor('สวัสดีครับ สอบถามเรื่องการรับประกันสินค้าที่ซื้อไปครับ').items).toEqual([]);
    expect(parseTor('').items).toEqual([]);
  });
});

describe('requirementsOf', () => {
  it('says what to look for and where the TOR differs from the standard', () => {
    const [item] = parseTor(GOVERNMENT).items;
    const base = matchStandard(item, standard);
    expect(base.no).toBe(8);
    const { needs, borrowed, price } = requirementsOf(item, base);
    expect(borrowed).toBe(false);
    expect(price).toBe(29000);
    expect(needs.map((n) => [n.topic, n.short, n.against.status])).toEqual([
      ['CPU', '8 คอร์ · สูงสุด 4.8 GHz', 'changed'], ['RAM', '32 GB · DDR5', 'changed'], ['ดิสก์', 'SSD 1 TB', 'same'], ['ประกัน', '3 ปี · On-site', 'extra'],
    ]);
  });

  it('uses the standard when the TOR only names the product', () => {
    const [item] = parseTor('1. UPS 1.5kVA 3 ตัว').items;
    const base = matchStandard(item, standard);
    const need = requirementsOf(item, base);
    expect(need).toMatchObject({ borrowed: true, price: base.price, priceFrom: 'standard' });
    expect(need.needs[0].short).toBe('1,500 VA · 600 W');
  });
});
