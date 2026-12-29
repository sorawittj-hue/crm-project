import { describe, expect, it } from 'vitest';
import { mockProducts } from '../lib/mockData';
import { parseCsv } from './csv';
import { checkProduct, mergeProduct, rankProducts, readProductPage, rowsToProducts, searchProducts, withVat } from './products';
import { parseTor, requirementsOf } from './tor';

const need = (text) => requirementsOf(parseTor(text).items[0], null);

describe('rankProducts', () => {
  it('puts the products that pass within the budget first', () => {
    const wanted = need('โน้ตบุ๊ก จำนวน 5 เครื่อง ราคาเครื่องละ 28,000 บาท\n- RAM ไม่น้อยกว่า 16 GB\n- SSD ไม่น้อยกว่า 512 GB\n- มีน้ำหนักไม่เกิน 1.6 กิโลกรัม\n- รับประกัน 3 ปี');
    const [first, second, ...rest] = rankProducts(wanted, mockProducts);
    expect([first.product.id, first.status]).toEqual(['prod-01', 'pass']);
    expect(second.fail).toBe(2); // 8 GB and two years
    expect(rest).toEqual([]);
    expect(checkProduct(wanted, first.product, { price: 27000 }).overPrice).toBe(true); // 28,890 with VAT
  });

  it('compares CPU tiers when the TOR names one instead of figures', () => {
    const status = (spec) => rankProducts(need(`โน้ตบุ๊ก 1 เครื่อง\n- CPU Intel Core i7 หรือเทียบเท่า\n- RAM 8 GB`), [{ id: 1, kind: 'notebook', name: 'X', brand: '', spec }])[0].rows[0].status;
    expect([status('Intel Core i7-1355U'), status('Intel Core i5-1335U'), status('Core Ultra 7 155U'), status('AMD Ryzen 7 7730U')]).toEqual(['pass', 'fail', 'pass', 'ask']);
  });
});

describe('checkProduct', () => {
  const rows = (line, spec) => checkProduct(need(`โน้ตบุ๊ก 1 เครื่อง\n- ${line}\n- RAM 8 GB`), { id: 1, kind: 'notebook', name: 'X', brand: '', spec }).rows[0];

  it('does not pass a line when only half of it is known', () => {
    expect(rows('รับประกัน 3 ปี แบบ On-site Service', 'รับประกัน 3 ปี').status).toBe('ask');
    expect(rows('รับประกัน 3 ปี แบบ On-site Service', '3 Year On-site').status).toBe('pass');
    expect(rows('ได้มาตรฐาน Energy Star และ มอก.', 'ENERGY STAR 8.0').status).toBe('ask');
    expect(rows('จอ 14 นิ้ว FHD IPS 300 nits', '14" 1920x1080')).toMatchObject({ status: 'ask', note: 'ไม่พบความสว่างจอ' });
    expect(rows('จอ 14 นิ้ว FHD IPS 300 nits', '14" 1920x1080 IPS 300nits').status).toBe('pass');
    expect(rows('RAM 16GB DDR5 5600 MHz', '16GB DDR5')).toMatchObject({ status: 'ask', note: 'ยังไม่ได้เช็ก 5600 MHz' });
    expect(rows('RAM 16GB DDR5 5600 MHz', '16GB DDR5-5600').status).toBe('pass');
    expect(rows('SSD M.2 NVMe PCIe Gen4 512GB', '512GB SSD M.2 PCIe 4.0x4 NVMe').status).toBe('pass');
  });

  it('keeps what a person decided by hand', () => {
    const wanted = need('โน้ตบุ๊ก 1 เครื่อง\n- จอ 14 นิ้ว IPS\n- RAM 8 GB');
    const { rows: [row], status } = checkProduct(wanted, { id: 1, kind: 'notebook', name: 'X', brand: '', spec: '14"\n8GB DDR5' }, { edits: { 0: { status: 'pass', offer: '14 นิ้ว IPS' } } });
    expect([row.status, row.offer, status]).toEqual(['pass', '14 นิ้ว IPS', 'pass']);
  });

  it('reads a weight written without a space', () => {
    expect(rows('น้ำหนักไม่เกิน 1.6 กิโลกรัม', '1.55kg').offer).toBe('1.55 กก.');
  });
});

describe('rowsToProducts', () => {
  it('reads a Thai price list, with columns it does not know as spec lines', () => {
    const { rows } = rowsToProducts([['ใบราคา'], [], ['รหัสสินค้า', 'ชื่อสินค้า', 'ยี่ห้อ', 'CPU', 'RAM', 'ราคา (รวม VAT)', 'คงเหลือ'], ['A1', 'Notebook 14', 'Acme', 'Core i5-1335U', '16GB DDR5', 26750, 3], [undefined, undefined, 'x']]);
    expect(rows).toEqual([{ code: 'A1', name: 'Notebook 14', brand: 'Acme', kind: 'notebook', spec: 'CPU: Core i5-1335U\nRAM: 16GB DDR5', price: 25000, url: '' }]);
    expect(withVat(25000)).toBe(26750);
  });

  it('reads a WooCommerce export', () => {
    const { rows, repeated } = rowsToProducts(parseCsv(`ID,Type,SKU,Name,Published,Short description,Description,In stock?,Regular price,Sale price,Categories,Images,Attribute 1 name,Attribute 1 value(s),Attribute 1 visible
7,simple,P81824-375,"P81824-375 - Server ""HPE"" ProLiant DL365 Gen 11",1,"<ul><li>AMD EPYC 9124</li><li>32GB DDR5 RDIMM</li></ul>","<p>2 x 480GB SSD&nbsp;SATA</p>",1,"150,000",145000,Server > HPE,https://x/y.jpg,Warranty,3 Years,1
8,simple,P81824-375,Same again,1,,,1,1,,Server,,,,`));
    expect(repeated).toBe(1);
    expect(rows).toHaveLength(1);
    const { rows: [server] } = rowsToProducts(parseCsv(`SKU,Name,Short description,Description,Regular price,Sale price,Categories,Attribute 1 name,Attribute 1 value(s)
P81824-375,"Server ""HPE"" ProLiant","<ul><li>AMD EPYC 9124</li><li>32GB DDR5 RDIMM</li></ul>","<p>2 x 480GB SSD&nbsp;SATA</p>","150,000",145000,Server > HPE,Warranty,3 Years`));
    expect(server).toMatchObject({ kind: 'server', price: 145000, spec: 'AMD EPYC 9124\n32GB DDR5 RDIMM\n2 x 480GB SSD SATA\nWarranty: 3 Years' });
  });

  it('refuses a table without a product column', () => {
    expect(rowsToProducts([['วันที่', 'ยอด'], ['1', '2']])).toEqual({ error: 'columns' });
  });
});

describe('searchProducts', () => {
  it('finds words in any order, within a kind', () => {
    expect(searchProducts(mockProducts, 'ultra 14').map((p) => p.id)).toEqual(['prod-01']);
    expect(searchProducts(mockProducts, '', 'ups')).toHaveLength(1);
  });
});

describe("Lenovo's spec list", () => {
  const titles = ['Model', 'Announce Date', 'Processor', 'Memory', 'Max Memory', 'Storage', 'Display', 'Touchscreen', 'Fingerprint Reader', 'Standard Ports', 'Base Warranty', 'Included Upgrade', 'Product', 'Region', 'Country/Region', 'Machine Type'];
  const model = (code, country) => [code, '2026-07-07', 'Intel Core Ultra 5 225U, 12C / 14T', '16GB SODIMM DDR5-5600', 'Up to 64GB', '512GB SSD M.2 2242 PCIe 4.0x4 NVMe', '14" WUXGA (1920x1200) IPS 300nits', 'Non-touch', 'No fingerprint reader', '1x USB-A^|^1x HDMI 2.1', '1-year courier or carry-in service', '3Y Onsite upgrade from 1Y Courier/Carry-in', 'ThinkPad E14 Gen 7 (Intel)', 'ASEAN', country, '21SX'];

  it('keeps the models sold in Thailand, without what the family could have', () => {
    const { rows, elsewhere } = rowsToProducts([titles, model('21SX00TH', 'Thailand'), model('21SX00SG', 'Singapore')]);
    expect(elsewhere).toBe(1);
    expect(rows).toMatchObject([{ code: '21SX00TH', name: 'ThinkPad E14 Gen 7 (Intel) 21SX00TH', brand: 'Lenovo', kind: 'notebook', price: null, url: 'https://psref.lenovo.com/Detail/ThinkPad_E14_Gen_7_Intel?M=21SX00TH' }]);
    expect(rows[0].spec).not.toMatch(/64GB|Non-touch|1-year|upgrade/);
    expect(rows[0].spec).toContain('Warranty: 3Y Onsite');
    expect(rows[0].spec).toContain('Standard Ports: 1x USB-A, 1x HDMI 2.1');
    const wanted = need('โน้ตบุ๊ก 1 เครื่อง\n- RAM 32 GB\n- จอสัมผัส\n- มีระบบสแกนลายนิ้วมือ\n- จอ 14 นิ้ว IPS');
    expect(checkProduct(wanted, rows[0]).rows.map((r) => r.status)).toEqual(['fail', 'fail', 'fail', 'pass']);
  });
});

describe('a maker\'s spec sheet', () => {
  const statuses = (tor, spec) => checkProduct(need(tor), { spec }).rows.map((r) => r.status);

  it('does not take the size of the machine for the size of its screen', () => {
    expect(statuses('คอมพิวเตอร์ 1 เครื่อง\n- จอ 23 นิ้ว', 'Dimensions (WxDxH): 145 x 294 x 340 mm (5.71 x 11.57 x 13.39 inches)')).toEqual(['ask']);
  });

  it('keeps a hard disk apart from the SSD beside it', () => {
    expect(statuses('คอมพิวเตอร์ 1 เครื่อง\n- SSD 1 TB', 'Storage: 256GB SSD M.2 2280 PCIe 4.0x4 NVMe + 1TB HDD 7200rpm 3.5"')).toEqual(['fail']);
    expect(statuses('คอมพิวเตอร์ 1 เครื่อง\n- SSD 1 TB', 'HDD 1TB, SSD 256GB')).toEqual(['fail']);
  });

  it('counts ports, not the words that describe them', () => {
    const ports = 'Standard Ports: 1x USB-A (USB 5Gbps / USB 3.2 Gen 1), 1x USB-C (Thunderbolt 4 / USB4 40Gbps), with USB PD 15-65W and DisplayPort 2.1, 1x Ethernet (RJ-45)\nEthernet: 100/1000M (RJ-45)';
    expect(statuses('โน้ตบุ๊ก 1 เครื่อง\n- USB 3.0 จำนวน 3 ช่อง\n- LAN Gigabit\n- LAN 10GbE', ports).slice(0, 2)).toEqual(['fail', 'pass']);
    expect(checkProduct(need('โน้ตบุ๊ก 1 เครื่อง\n- LAN Gigabit'), { spec: ports }).rows[0].offer).toBe('Gigabit');
  });
});

describe('a requirement in the customer\'s own words', () => {
  const spec = 'NVIDIA GeForce RTX 3050 6GB\nPorts: 2x USB-A (USB 5Gbps / USB 3.2 Gen 1), 1x USB-C, 1x HDMI 1.4, up to 4K/60Hz, 1x Ethernet (RJ-45)\nEthernet: 100/1000M\nWi-Fi 6, BT5.2\nDisplay: 14" FHD 300nits\nBattery 48Wh';
  it.each([
    ['USB 3.0 จำนวน 3 ช่อง', 'pass'], ['USB 3 ช่อง', 'pass'], ['USB 6 ช่อง', 'fail'], ['พอร์ต USB อย่างน้อย 4 พอร์ต', 'fail'], ['USB Type-A 2 ช่อง', 'pass'], ['USB-C 2 ช่อง', 'fail'],
    ['HDMI 1 ช่อง', 'pass'], ['HDMI 2 ช่อง', 'fail'], ['HDMI 2.1', 'fail'], ['Bluetooth 5.0', 'pass'], ['Bluetooth 5.3', 'fail'],
    ['LAN Gigabit', 'pass'], ['LAN 10GbE 2 พอร์ต', 'fail'], ['WiFi 6', 'pass'], ['Wi-Fi 6E', 'ask'], ['Wi-Fi 7', 'fail'],
    ['จอ 4K', 'fail'], ['จอสว่าง 250 nits', 'pass'], ['แบตเตอรี่ 60 Wh', 'fail'],
    ['การ์ดจอ RTX 3050 6GB', 'pass'], ['การ์ดจอ RTX 4060 8GB', 'fail'], ['การ์ดจอแยก RTX 4050', 'ask'],
  ])('%s → %s', (line, status) => {
    expect(checkProduct(need(`โน้ตบุ๊ก 1 เครื่อง\n- ${line}`), { spec }).rows[0].status).toBe(status);
  });

  it('reads "USB 6 ช่อง" as six ports, not as a version', () => {
    expect(need('โน้ตบุ๊ก 1 เครื่อง\n- USB 6 ช่อง').needs[0].short).toBe('USB 6 ช่อง');
    expect(checkProduct(need('โน้ตบุ๊ก 1 เครื่อง\n- USB 3.0 จำนวน 6 ช่อง'), { spec: 'USB 6 ช่อง' }).rows[0]).toMatchObject({ status: 'pass', offer: 'USB 6 ช่อง' });
  });

  it('does not take graphics built into the processor for a 4K screen or a graphics card', () => {
    const rows = checkProduct(need('คอมพิวเตอร์ 1 เครื่อง\n- จอ 4K\n- การ์ดจอแยก 4GB'), { spec: 'Integrated Intel UHD Graphics 730' }).rows;
    expect(rows.map((r) => r.status)).toEqual(['ask', 'fail']);
  });
});

describe('mergeProduct', () => {
  it('lets a price list update the price without losing the datasheet', () => {
    const sheet = { code: 'A1', name: 'ThinkPad E14', brand: 'Lenovo', kind: 'notebook', spec: 'Core Ultra 5 225U\n16GB DDR5\n512GB SSD', price: null, url: 'https://example.com' };
    const list = { code: 'A1', name: 'A1', brand: '', kind: 'other', spec: '', price: 25900, url: '' };
    expect(mergeProduct(sheet, list)).toEqual({ ...sheet, price: 25900 });
    expect(mergeProduct({ ...list, price: 25900 }, sheet)).toEqual({ ...sheet, price: 25900 });
  });
});

describe('readProductPage', () => {
  it('sorts a copied shop page into its fields', () => {
    const page = ['Home', 'Cart / ฿0.00', 'Home / Server / HPE / ProLiant DL365', 'P81824-375 - Server "HPE" ProLiant DL365 Gen 11', '฿189,000.00', 'ราคายังไม่รวมภาษีมูลค่าเพิ่ม 7%', 'หยิบใส่ตะกร้า', 'SKU: P81824-375', 'Processor\tAMD EPYC 9124 16C', 'Memory\t32GB DDR5', 'รับประกัน 3 ปี On-site', 'สินค้าที่เกี่ยวข้อง', 'Server อีกรุ่น 64GB', '฿99,000.00'].join('\n');
    const { spec, ...rest } = readProductPage(page);
    expect(rest).toEqual({ name: 'P81824-375 - Server "HPE" ProLiant DL365 Gen 11', code: 'P81824-375', price: 189000 });
    expect(spec).toBe('Processor: AMD EPYC 9124 16C\nMemory: 32GB DDR5\nรับประกัน 3 ปี On-site');
  });

  it('takes tax off a price that includes it, and copes without a price', () => {
    expect(readProductPage('Notebook X14 i5\n10,700 บาท\nราคารวม VAT แล้ว\nRAM 8GB').price).toBe(10000);
    expect(readProductPage('Dell Pro 14\nProcessor\nIntel Core Ultra 5 235U\nMemory\n16 GB DDR5')).toMatchObject({ name: 'Dell Pro 14', price: null });
  });
});
