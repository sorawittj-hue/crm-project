import { describe, expect, it } from 'vitest';
import { mockProducts } from '../lib/mockData';
import { parseCsv } from './csv';
import { checkProduct, rankProducts, rowsToProducts, searchProducts, withVat } from './products';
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
    expect(rows('จอ 14 นิ้ว FHD IPS 300 nits', '14" 1920x1080')).toMatchObject({ status: 'ask', note: 'ยังไม่ได้เช็ก IPS, 300 nits' });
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
