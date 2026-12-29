import { describe, expect, it } from 'vitest';
import standard from '../data/ictStandard-2569-10.json';
import { checkItem, detectKind, kindOfItem, passingCpus, rankItems, sheetRows } from './ictCheck';
import { readFacts } from './ictFacts';

const itemNo = (no) => standard.items[no - 1];
const NOTEBOOK = {
  cpu: 'Intel Core Ultra 7 155U', ram: '16GB DDR5', drive: '1TB NVMe SSD', screen: '14" 1920x1200', camera: '1080p camera',
  usb: '4 x USB 3.2', hdmi: '1 x HDMI', lan: 'RJ-45 Gigabit', wifi: 'Wi-Fi 6, Bluetooth 5.2',
};
const notebook = (changes = {}) => checkItem(itemNo(10), readFacts(['Notebook X', ...Object.values({ ...NOTEBOOK, ...changes })].join('\n'), { kind: 'notebook' }));
const notPassed = (result) => result.rows.filter((r) => r.status !== 'pass').map((r) => [r.status, r.offer]);

describe('checkItem', () => {
  it('passes a notebook that meets every line, using what is known about its processor', () => {
    const result = notebook();
    expect(result).toMatchObject({ status: 'pass', pass: 10, fail: 0, ask: 0 });
    expect(result.rows[0].offer).toContain('12 คอร์');
  });

  it.each([
    ['DDR4 memory', { ram: '16GB DDR4 3200' }],
    ['too little memory', { ram: '8GB DDR5' }],
    ['a small drive', { drive: '512GB SSD' }],
    ['a hard disk in place of an SSD', { drive: '1TB HDD 5400rpm' }],
    ['old Wi-Fi', { wifi: '802.11ac Wi-Fi 5, Bluetooth' }],
    ['a low resolution', { screen: '14" 1366x768' }],
    ['a small screen', { screen: '13.3" 1920x1080' }],
    ['too few USB ports', { usb: '2 x USB 3.2' }],
    ['a slow network port', { lan: '10/100 LAN' }],
  ])('fails exactly one line for %s', (_, changes) => {
    expect(notebook(changes)).toMatchObject({ status: 'fail', fail: 1 });
  });

  it('asks instead of guessing when something is not written', () => {
    expect(notPassed(notebook({ lan: '' }))).toEqual([['ask', '']]);
    expect(notebook({ cpu: 'Intel Core Ultra 5 999Z' })).toMatchObject({ status: 'ask', fail: 0, ask: 2 });
  });

  it('does not count the memory a machine could be upgraded to', () => {
    expect(notebook({ ram: 'DDR5, up to 64GB' })).toMatchObject({ status: 'ask', fail: 0 });
  });

  it('takes a correction by hand and knows when the price is over', () => {
    const facts = readFacts(Object.values({ ...NOTEBOOK, lan: '' }).join('\n'), { kind: 'notebook' });
    const result = checkItem(itemNo(10), facts, { price: 28001, edits: { 8: { offer: 'USB to LAN', status: 'pass' } } });
    expect(result).toMatchObject({ status: 'pass', overPrice: true });
    expect(sheetRows(result)[8].slice(2)).toEqual(['USB to LAN', 'ตรงตามข้อกำหนด']);
    expect(checkItem(itemNo(10), facts, { price: 28000 }).overPrice).toBe(false);
  });
});

describe('rankItems', () => {
  it('never fails an item on its own wording', () => {
    standard.items.filter((i) => i.specs.length).forEach((item) => {
      const kind = kindOfItem(item);
      const result = checkItem(item, readFacts(`${item.name}\n${item.specs.join('\n')}`, { kind }));
      expect([item.no, result.fail]).toEqual([item.no, 0]);
    });
  });

  it.each([
    ['server', 1, `Dell PowerEdge R760xs\n2 x Intel Xeon Silver 4516Y+ 2.2G, 24C/48T, 45M Cache\n4 x 32GB RDIMM ECC DDR5\nPERC H755 (RAID 0/1/5/6/10)\n4 x 960GB SSD SATA\nBroadcom 5720 Dual Port 1GbE\nDual, Hot-plug, Redundant Power Supply (1+1)`],
    ['desktop', 5, `Dell Pro Slim Desktop\nIntel Core i5-14500 (24 MB cache, 14 cores, 20 threads, up to 5.0 GHz)\n16 GB DDR5\n1 TB PCIe NVMe SSD\nIntel UHD Graphics 770\n4 USB 3.2, 4 USB 2.0, 1 HDMI, 1 RJ45 10/100/1000\nWi-Fi 6E, Bluetooth\nKeyboard and Mouse\nMonitor 23.8" FHD 1920x1080`],
    ['ups', 59, 'UPS ECO II 800VA/480W\nสำรองไฟได้ 15-25 นาที'],
  ])('finds the right item for a %s', (kind, no, text) => {
    expect(detectKind(text)).toBe(kind);
    const [best] = rankItems(standard, text, { kind }).results;
    expect([best.item.no, best.fail]).toEqual([no, 0]);
  });

  it('lets a person choose between the processors of a datasheet', () => {
    const text = 'Notebook E14\nProcessor: Core Ultra 5 125U, Core Ultra 7 155H\n16GB DDR5';
    expect(rankItems(standard, text, { kind: 'notebook' }).facts.cpus).toHaveLength(2);
    expect(rankItems(standard, text, { kind: 'notebook', cpuName: 'Core Ultra 7 155H' }).facts.cpu.name).toBe('Core Ultra 7 155H');
  });

  it('has no opinion on text that names no product', () => {
    expect(detectKind('')).toBeNull();
    expect(detectKind('ขายดินสอ 2 แท่ง')).toBeNull();
  });
});

describe('passingCpus', () => {
  it('lists only processors that meet the item', () => {
    const names = passingCpus(itemNo(10)).map((c) => c.name);
    expect(names).toContain('Core Ultra 7 155U');
    expect(names).not.toContain('Core i3-1215U');
    expect(passingCpus(itemNo(61))).toEqual([]);
  });
});
